import { ErrorFeedback } from "@/components/ui/error-feedback";
import { DashboardLayout } from "@/components/DashboardLayout";
import { NotificationDateTag } from "@/components/notification/notification-date-tag";
import { PartnerOriginSeal } from "@/components/proposal/PartnerOriginSeal";
import { NotificationListSummaryCards } from "@/components/notification/notification-list-summary";
import { ProposalListPager } from "@/components/proposal/ProposalListPager";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetNotificationsList } from "@/hooks/notification/queries/list";
import { notificationService } from "@/services/notification.service";
import type { Notification, NotificationType } from "@/types/notification";
import { Permissions } from "@/types/permissions";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { notifyError } from "@/lib/user-feedback";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Bell, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useListFilterState } from "@/hooks/useListFilterState";
import { settleCommittedText } from "@/lib/list-filter-text";

const typeOptions: { value: "" | NotificationType; label: string }[] = [
  { value: "", label: "Todos" },
  { value: "VISIT", label: "Visita" },
  { value: "EVENT", label: "Evento" },
  { value: "OTHER", label: "Outro" },
  { value: "BARTER", label: "Permuta" },
  { value: "PROPOSAL", label: "Orçamento" },
  { value: "OVERNIGHT", label: "Pernoite" },
  { value: "PRODUCTION", label: "Produção" },
];

function listErrorMessage(error: unknown) {
  if (error instanceof AxiosError) {
    return error.response?.data?.message || "Não foi possível carregar as notificações.";
  }
  return "Não foi possível carregar as notificações.";
}

export default function VenueNotifications() {
  const queryClient = useQueryClient();
  const { id: venueId = "" } = useParams<{ id: string }>();
  const includeSellerApplications = useUserVenuePermissionStore(({ currentUserVenuePermission }) =>
    currentUserVenuePermission?.venueId === venueId &&
    currentUserVenuePermission.permissions.split(",").some((permission) => permission.trim() === Permissions.VIEW_VENUE_SELLERS),
  );
  const canSeeOrigin = useUserVenuePermissionStore(({ currentUserVenuePermission }) =>
    currentUserVenuePermission?.venueId === venueId &&
    currentUserVenuePermission.permissions.split(",").some((permission) => {
      const key = permission.trim();
      return key === Permissions.VIEW_SELLER_ORIGIN || key === Permissions.VIEW_PARTNER_ORIGIN;
    }),
  );
  const [filter, setFilter] = useListFilterState("notificacoes", {
    searchInput: "",
    searchTerm: "",
    type: "" as "" | NotificationType,
    readFilter: "" as "" | "true" | "false",
    sellerId: "",
    page: 1,
  });
  const { searchInput, searchTerm, type, readFilter, sellerId, page } = filter;
  const permittedType = !includeSellerApplications && type === "SELLER_APPLICATION" ? "" : type;
  const permittedTypes = includeSellerApplications
    ? [...typeOptions, { value: "SELLER_APPLICATION", label: "Solicitação de vendedor" }]
    : typeOptions;
  const [markError, setMarkError] = useState<string | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => {
      setFilter((current) => settleCommittedText(current, current.searchInput));
    }, 300);
    return () => clearTimeout(handle);
  }, [searchInput, setFilter]);

  const listQuery = useGetNotificationsList(venueId, {
    q: searchTerm || undefined,
    type: permittedType || undefined,
    isRead: readFilter === "" ? undefined : readFilter === "true",
    sellerId: canSeeOrigin && sellerId ? sellerId : undefined,
    sellers: canSeeOrigin || undefined,
    page,
    summary: true,
    includeSellerApplications,
  });

  const notifications = listQuery.data?.data.notificationList ?? [];
  const sellerOptions = listQuery.data?.data.sellerOptions ?? [];
  const summary = listQuery.data?.data.summary ?? null;
  const pagination = listQuery.data?.pagination;

  useEffect(() => {
    if (!pagination) return;
    if (pagination.totalPages > 0 && page > pagination.totalPages) {
      setFilter((current) => ({ ...current, page: pagination.totalPages }));
    }
  }, [pagination, page, setFilter]);

  const markAll = useMutation({
    mutationFn: () => notificationService.markAllRead(venueId, includeSellerApplications),
    onSuccess: async () => {
      setMarkError(null);
      await queryClient.invalidateQueries({ queryKey: ["notifications", venueId] });
    },
    onError: (error: unknown) => {
      setMarkError(listErrorMessage(error));
    },
  });

  const markSellerNotice = (notification: Notification) => {
    if (notification.isRead) return;
    void notificationService.markSellerApplicationRead(venueId, notification.id)
      .then(() => queryClient.invalidateQueries({ queryKey: ["notifications", venueId] }))
      .catch((error: unknown) => notifyError(error, { fallback: "Não foi possível marcar a notificação como lida." }));
  };

  return (
    <DashboardLayout title="Notificações" subtitle="Mantenha-se atualizado">
      <div className="space-y-4">
        <NotificationListSummaryCards summary={summary} />

        <div className="rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Buscar notificação"
                value={searchInput}
                onChange={(event) => setFilter((current) => ({ ...current, searchInput: event.target.value }))}
                placeholder="Buscar notificação..."
                className="h-10 rounded-full bg-white pl-9"
              />
            </div>
            <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
              Tipo
              <select
                aria-label="Tipo"
                className="bg-transparent pr-1 outline-none"
                value={permittedType}
                onChange={(event) => {
                  const type = event.target.value as "" | NotificationType;
                  setFilter((current) => ({ ...current, type, page: 1 }));
                }}
              >
                {permittedTypes.map((option) => (
                  <option key={option.label} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            {canSeeOrigin && (
              <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
                Vendedor
                <select
                  aria-label="Vendedor"
                  className="max-w-[12rem] bg-transparent pr-1 outline-none"
                  value={sellerId}
                  onChange={(event) => {
                    const sellerId = event.target.value;
                    setFilter((current) => ({ ...current, sellerId, page: 1 }));
                  }}
                >
                  <option value="">Todos</option>
                  {sellerId && !sellerOptions.some((option) => option.sellerId === sellerId) && (
                    <option value={sellerId}>Vendedor selecionado</option>
                  )}
                  {sellerOptions.map((option) => (
                    <option key={option.sellerId} value={option.sellerId}>{option.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
              Leitura
              <select
                aria-label="Leitura"
                className="bg-transparent pr-1 outline-none"
                value={readFilter}
                onChange={(event) => {
                  const readFilter = event.target.value as "" | "true" | "false";
                  setFilter((current) => ({ ...current, readFilter, page: 1 }));
                }}
              >
                <option value="">Todas</option>
                <option value="false">Não lidas</option>
                <option value="true">Lidas</option>
              </select>
            </label>
            <Button
              type="button"
              variant="outline"
              className="h-10 shrink-0 rounded-full"
              disabled={markAll.isPending || !venueId}
              onClick={() => markAll.mutate()}
            >
              Marcar todas como lidas
            </Button>
          </div>
        </div>

        <div className="text-sm text-muted-foreground">
          {pagination?.total ?? 0} notificações
        </div>

        {(listQuery.isError || markError) && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <ErrorFeedback fallback={markError || listErrorMessage(listQuery.error)} />
            <Button type="button" variant="outline" size="sm" disabled={markAll.isPending}
              onClick={() => markError ? markAll.mutate() : void listQuery.refetch()}>
              Tentar de novo
            </Button>
          </div>
        )}

        {listQuery.isLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full" />
          ))
        ) : notifications.length > 0 ? (
          notifications.map((notification) => {
            const commercial = notification.type === "SELLER_APPLICATION";
            const detail = commercial && notification.applicationId
              ? `/venue/${encodeURIComponent(venueId)}/sellers/solicitacoes/${encodeURIComponent(notification.applicationId)}`
              : null;
            const proposal = !commercial && notification.proposalId ? `/proposal/${encodeURIComponent(notification.proposalId)}` : null;
            const availability = notification.dateAvailability;
            const hasDateTag = availability === "available" || availability === "occupied";
            const origin = canSeeOrigin ? notification.referrer : null;
            return (
            <Card
              key={`${notification.type}-${notification.id}`}
              className={`relative border bg-white shadow-sm ${proposal ? "transition-colors hover:bg-gray-100" : ""}`}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="bg-eventhub-tertiary/30 p-2 rounded-full">
                    <Bell className="h-5 w-5 text-eventhub-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-800">{notification.content}</p>
                    <div className="mt-1 flex flex-col gap-2 text-sm text-gray-600 md:flex-row md:flex-wrap md:items-center">
                      <span>
                        Criada em {format(new Date(notification.createdAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                      </span>
                      {(!notification.isRead || hasDateTag || origin) && (
                        <div className="flex flex-wrap items-center gap-2 md:contents">
                          {!notification.isRead && (
                            <span className="bg-eventhub-primary text-white text-xs px-2 py-0.5 rounded-full">
                              Novo
                            </span>
                          )}
                          {hasDateTag && (
                            <span className="inline-flex md:hidden">
                              <NotificationDateTag availability={availability} />
                            </span>
                          )}
                          {origin && <PartnerOriginSeal origin={origin} />}
                        </div>
                      )}
                    </div>
                    {detail && (
                      <Link to={detail} onClick={() => markSellerNotice(notification)} className="mt-2 inline-block text-sm font-semibold text-indigo-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                        Ver solicitação
                      </Link>
                    )}
                    {proposal && <Link to={proposal} className="absolute inset-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                      aria-label={`Abrir orçamento: ${notification.content}`} />}
                  </div>
                  {hasDateTag && (
                    <div className="hidden shrink-0 md:block">
                      <NotificationDateTag availability={availability} />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
            );
          })
        ) : (
          !listQuery.isError && (
            <EmptyState
              hasEditPermission={false}
              title="Sem notificações"
              description="Você não possui notificações no momento."
              actionText="Atualizar"
              onAction={() => listQuery.refetch()}
            />
          )
        )}

        <ProposalListPager
          page={pagination?.page ?? page}
          totalPages={pagination?.totalPages ?? 0}
          onPageChange={(next) => setFilter((current) => ({ ...current, page: next }))}
        />
      </div>
    </DashboardLayout>
  );
}
