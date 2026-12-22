import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Gauge, Layers, ListChecks, Plus, Search } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { functionPackageSummary, permissionFunctionCopy } from "@/lib/permission-function-form";
import { permissionFunctionService } from "@/services/permission-function.service";
import type { PermissionFunctionOption } from "@/components/permissions/PermissionFunctionSelect";

const countFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function functionListSummary(items: { permissions: string[] }[]) {
  const count = items.length;
  const lengths = items.map((item) => item.permissions.length);
  const max = count ? Math.max(...lengths) : 0;
  const average = count ? countFormat.format(lengths.reduce((sum, length) => sum + length, 0) / count) : "0";
  return { count: String(count), max: String(max), average };
}

export function functionsMatchingName<T extends { name: string }>(items: T[], search: string) {
  const term = search.trim().toLocaleLowerCase("pt-BR");
  if (!term) return items;
  return items.filter((item) => item.name.toLocaleLowerCase("pt-BR").includes(term));
}

const summaryCards = [
  { key: "count" as const, label: "Funções", icon: Layers, iconClass: "bg-violet-100 text-violet-600" },
  { key: "max" as const, label: "Acessos no maior pacote", icon: ListChecks, iconClass: "bg-emerald-100 text-emerald-600" },
  { key: "average" as const, label: "Média de acessos", icon: Gauge, iconClass: "bg-sky-100 text-sky-600" },
];

export function PermissionFunctionPanel({
  organizationId,
  canCreate,
  onCreate,
}: {
  organizationId: string;
  canCreate: boolean;
  onCreate: () => void;
}) {
  const [search, setSearch] = useState("");
  const list = useQuery({
    queryKey: ["permission-function", organizationId],
    queryFn: () => permissionFunctionService.list(organizationId),
  });
  const items = list.data ?? [];
  const summary = functionListSummary(items);
  const visible = functionsMatchingName(items, search);
  return (
    <section aria-label="Funções" className="space-y-4">
      {list.isPending && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          <Skeleton className="h-[4.75rem] rounded-2xl" />
          <Skeleton className="h-[4.75rem] rounded-2xl" />
          <Skeleton className="h-[4.75rem] rounded-2xl" />
        </div>
      )}
      {list.isSuccess && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {summaryCards.map((card) => (
            <div key={card.key} className="flex items-center gap-3 rounded-2xl border bg-white px-5 py-4">
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconClass}`}>
                <card.icon aria-hidden="true" className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{card.label}</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{summary[card.key]}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-3 rounded-3xl border bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-10 rounded-full bg-white pl-9"
            aria-label="Buscar função"
            placeholder="Buscar por nome..."
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        {canCreate && (
          <Button
            type="button"
            className="h-10 shrink-0 rounded-full bg-eventhub-primary hover:bg-indigo-600"
            onClick={onCreate}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Nova função
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{permissionFunctionCopy.list}</p>
      {list.isError && <ErrorFeedback error={list.error} fallback="Não foi possível carregar os atalhos." onRetry={() => void list.refetch()} />}
      {list.isSuccess && items.length > 0 && visible.length === 0 && (
        <EmptyState
          title="Nenhuma função encontrada para essa busca."
          hasEditPermission
          actionText="Limpar busca"
          onAction={() => setSearch("")}
        />
      )}
      {list.isSuccess && items.length === 0 && (
        <p className="text-sm text-muted-foreground">{permissionFunctionCopy.empty}</p>
      )}
      {visible.length > 0 && (
        <ul aria-label="Funções cadastradas" className="space-y-2">
          {visible.map((item: PermissionFunctionOption) => {
            const detail = functionPackageSummary(item.permissions);
            return (
              <li key={item.id} className="rounded-md border bg-white px-4 py-3">
                <p className="text-sm font-medium">{item.name}</p>
                {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
