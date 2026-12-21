import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect } from "react";
import { api } from "@/lib/axios";
import { eventPendencyKey, queryClient } from "@/lib/query-client";
import { useUserStore } from "@/store/userStore";
import { formatCurrency } from "@/lib/utils";

export type EventPendencySettings = {
  leadDays: number; warnGuests: boolean; warnWorkers: boolean; warnSchedule: boolean; warnContract: boolean; warnPayment: boolean;
};

export type EventPendency =
  | { kind: "GUEST_LIST_EMPTY" | "WORKERS_MISSING" | "SCHEDULE_MISSING" | "SIGNED_CONTRACT_MISSING" | "PAYMENT_MISSING" }
  | { kind: "PAYMENT_BALANCE_DUE"; remainingCents: number }
  | { kind: "GUEST_LIST_INCOMPLETE"; registered: number; expected: number; missing: number }
  | { kind: "SERVICE_TEAM_MISSING"; serviceId: string; name: string };

type PendingDate = { dateEventId: string; proposalId: string; startDate: string; items: EventPendency[] };
type EventPendencies = { asOfDay: string; checkedAt: string; recheckAt: string; dates: PendingDate[] };
type Scope = { month: string } | { proposalId: string; dateEventId?: string };

export const eventPendencySettingsPath = (venueId: string) => `/venue/${encodeURIComponent(venueId)}/event-pendency-settings`;

export function useEventPendencies(venueId: string | undefined, scope: Scope) {
  const user = useUserStore(state => state.user);
  const agenda = "month" in scope;
  const query = useQuery({
    queryKey: [eventPendencyKey, user?.id, venueId, agenda ? "month" : "proposal", scope],
    enabled: Boolean(user?.id && venueId && (agenda || scope.proposalId)),
    queryFn: async ({ signal }) => {
      const path = agenda ? `/venue/${encodeURIComponent(venueId!)}/event-pendencies` : `/proposal/${encodeURIComponent(scope.proposalId)}/event-pendencies`;
      try {
        return (await api.get<{ data: EventPendencies }>(path, {
          params: agenda ? { month: scope.month } : { dateEventId: scope.dateEventId }, signal,
        })).data.data;
      } catch (error) {
        // A data pode ter sido removida depois de a Agenda carregar seu link.
        if (!agenda && scope.dateEventId && isAxiosError(error) && error.response?.status === 404) {
          return (await api.get<{ data: EventPendencies }>(path, { signal })).data.data;
        }
        throw error;
      }
    },
    retry: (attempt, error) => !isPendencyAccessError(error) && attempt < 1,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
    refetchOnMount: "always",
  }, queryClient);
  const { data, dataUpdatedAt, refetch } = query;
  useEffect(() => {
    if (!data?.recheckAt || !user?.id || !venueId) return;
    const delay = Date.parse(data.recheckAt) - Date.parse(data.checkedAt) - (Date.now() - dataUpdatedAt);
    const timeout = window.setTimeout(() => void refetch(), Math.max(1_000, delay));
    return () => window.clearTimeout(timeout);
  }, [data?.checkedAt, data?.recheckAt, dataUpdatedAt, refetch, user?.id, venueId]);
  return query;
}

export function isPendencyAccessError(error: unknown) {
  return isAxiosError(error) && [401, 403, 404].includes(error.response?.status ?? 0);
}

export function pendencyCountLabel(count: number) {
  return `${count} ${count === 1 ? "pendência" : "pendências"}`;
}

export function eventPendencyCopy(item: EventPendency) {
  switch (item.kind) {
    case "GUEST_LIST_EMPTY": return { title: "Lista de convidados ainda não montada", short: "Sem lista de convidados" };
    case "GUEST_LIST_INCOMPLETE": {
      const title = item.missing === 1 ? "Falta 1 convidado na lista" : `Faltam ${item.missing} convidados na lista`;
      return { title, short: title.replace(" na lista", ""), detail: `${item.registered} de ${item.expected} convidados previstos` };
    }
    case "WORKERS_MISSING": return { title: "Nenhum colaborador adicionado", short: "Sem colaboradores" };
    case "SCHEDULE_MISSING": return { title: "Programação ainda não montada", short: "Sem programação" };
    case "SERVICE_TEAM_MISSING": return { title: `${item.name} está sem equipe`, short: `${item.name} sem equipe` };
    case "SIGNED_CONTRACT_MISSING": return { title: "Contrato assinado não registrado", short: "Sem contrato assinado" };
    case "PAYMENT_MISSING": return { title: "Nenhum pagamento registrado", short: "Sem pagamento registrado" };
    case "PAYMENT_BALANCE_DUE": {
      const amount = formatCurrency(item.remainingCents / 100);
      return { title: `Saldo a pagar de ${amount}`, short: `Saldo a pagar ${amount}` };
    }
  }
}

export function eventPendencyId(item: EventPendency) {
  if (item.kind === "PAYMENT_BALANCE_DUE") return "PAYMENT_MISSING";
  return item.kind === "SERVICE_TEAM_MISSING" ? `${item.kind}:${item.serviceId}` : item.kind;
}
