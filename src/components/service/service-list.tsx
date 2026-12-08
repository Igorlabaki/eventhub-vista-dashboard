import { useState } from "react";
import { ClipboardList, Ellipsis, Plus, Search, TrendingDown, TrendingUp } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { showSuccessToast } from "@/components/ui/success-toast";
import { useListFilterState } from "@/hooks/useListFilterState";
import { useToast } from "@/hooks/use-toast";
import { handleBackendError, handleBackendSuccess } from "@/lib/error-handler";
import { serviceUnitLabel } from "@/lib/service-price-label";
import { useServiceStore } from "@/store/serviceStore";
import type { Service } from "@/types/service";
import { catalogPhoto, catalogPricingType, contractCountLabel, defaultCatalogFilters, filterCatalog, pricingLabels, summarizeCatalog, type ContractedHighlight } from "./service-catalog";

interface ServiceListProps {
  services: Service[];
  status: "loading" | "ready" | "error";
  error?: string;
  canEdit: boolean;
  onRetry: () => void;
  onCreateClick: () => void;
  onEditClick: (service: Service) => void;
}

const cardGrid = "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";
const summaryGrid = "grid gap-4 md:grid-cols-3";

function HighlightValue({ highlight }: { highlight: ContractedHighlight }) {
  if (highlight.state === "name") {
    return (
      <>
        <dd className="line-clamp-2 break-words text-base font-semibold leading-snug">{highlight.name}</dd>
        <p className="text-sm text-muted-foreground tabular-nums">{contractCountLabel(highlight.count)}</p>
      </>
    );
  }
  return <dd className="text-2xl font-semibold tracking-tight">{highlight.state === "none" ? "Nenhum" : "—"}</dd>;
}

function ServiceCard({ service, canEdit, onEdit, onDelete }: {
  service: Service;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const photo = catalogPhoto(service);
  const pricing = catalogPricingType(service);

  return (
    <li className="flex min-w-0 flex-col rounded-2xl border bg-white p-4">
      <div className="flex min-h-14 flex-1 items-start gap-3">
        {photo && photo !== failedPhoto && (
          <img
            src={photo}
            alt=""
            loading="lazy"
            onError={() => setFailedPhoto(photo)}
            className="h-14 w-14 shrink-0 rounded-lg object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-base font-semibold">{service.name}</h2>
          <span className="mt-1 inline-block rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-medium text-violet-700">
            {pricingLabels[pricing]}
          </span>
        </div>
        {canEdit && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="-mr-1 -mt-1 h-8 w-8 shrink-0" aria-label={`Ações de ${service.name}`}>
                <Ellipsis className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onEdit}>Editar</DropdownMenuItem>
              <DropdownMenuItem onSelect={onDelete} className="text-destructive">Arquivar</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <p className="mt-4 break-words border-t pt-3 text-lg font-semibold tabular-nums">
        {serviceUnitLabel(service.price, pricing)}
      </p>
    </li>
  );
}

export function ServiceList({ services, status, error, canEdit, onRetry, onCreateClick, onEditClick }: ServiceListProps) {
  const [filters, setFilters] = useListFilterState("servicos", defaultCatalogFilters);
  const [serviceToDelete, setServiceToDelete] = useState<Service | null>(null);
  const deleteService = useServiceStore((state) => state.deleteService);
  const { toast } = useToast();

  async function confirmDelete() {
    if (!canEdit || !serviceToDelete) return;

    try {
      const response = await deleteService(serviceToDelete.id);
      const { title, message } = handleBackendSuccess(response, "Serviço excluído com sucesso!");
      showSuccessToast({ title, description: message });
    } catch (error: unknown) {
      const { title, message } = handleBackendError(error, "Erro ao excluir serviço. Tente novamente mais tarde.");
      toast({ title, description: message, variant: "destructive" });
    }
  }

  if (status === "loading") {
    return (
      <div role="status" className="space-y-4">
        <span className="sr-only">Carregando serviços</span>
        <Skeleton className="h-36 rounded-2xl" />
        <div className={summaryGrid}>
          {[1, 2, 3].map((item) => <Skeleton key={item} className="h-20 rounded-2xl" />)}
        </div>
        <div className={cardGrid}>
          {[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-36 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        <p>{error || "Não foi possível carregar os serviços."}</p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>Tentar de novo</Button>
      </div>
    );
  }

  const filtered = filterCatalog(services, filters);
  const summary = summarizeCatalog(services);
  const metrics = [
    { label: "Serviços cadastrados", icon: ClipboardList, color: "bg-violet-100 text-violet-600", value: String(summary.total), highlight: null },
    { label: "Mais contratado", icon: TrendingUp, color: "bg-emerald-100 text-emerald-600", value: null, highlight: summary.most },
    { label: "Menos contratado", icon: TrendingDown, color: "bg-violet-100 text-violet-600", value: null, highlight: summary.least },
  ];
  const hasFilters = Boolean(filters.q);
  const clearFilters = () => setFilters(defaultCatalogFilters);

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Filtros de serviços" className="rounded-2xl border bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 basis-48">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Buscar serviço"
              placeholder="Buscar serviço..."
              value={filters.q}
              onChange={(event) => setFilters({ ...filters, q: event.target.value })}
              className="h-10 rounded-full bg-white pl-9"
            />
          </div>
          {canEdit && (
            <Button type="button" onClick={onCreateClick} className="h-10 shrink-0 rounded-full bg-eventhub-primary shadow-lg hover:bg-indigo-600">
              <Plus className="h-4 w-4" /> Novo Serviço
            </Button>
          )}
        </div>
        {hasFilters && <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={clearFilters}>Limpar filtros</Button>}
      </div>

      <dl className={summaryGrid}>
        {metrics.map(({ label, value, highlight, icon: Icon, color }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl border bg-white px-5 py-4">
            <div aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              {highlight ? <HighlightValue highlight={highlight} /> : <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>}
            </div>
          </div>
        ))}
      </dl>

      <p role="status" className="text-sm text-muted-foreground">
        {filtered.length} {filtered.length === 1 ? "serviço" : "serviços"}
      </p>
      {services.length === 0 ? (
        <EmptyState hasEditPermission={canEdit} title="Nenhum serviço cadastrado" actionText="Novo Serviço" onAction={onCreateClick} />
      ) : filtered.length === 0 ? (
        <EmptyState hasEditPermission title="Nenhum serviço encontrado" actionText="Limpar filtros" onAction={clearFilters} />
      ) : (
        <ul aria-label="Serviços cadastrados" className={cardGrid}>
          {filtered.map((service) => (
            <ServiceCard key={service.id} service={service} canEdit={canEdit}
              onEdit={() => onEditClick(service)} onDelete={() => setServiceToDelete(service)} />
          ))}
        </ul>
      )}

      <ConfirmDeleteDialog
        open={canEdit && Boolean(serviceToDelete)}
        onOpenChange={(open) => { if (!open) setServiceToDelete(null); }}
        onConfirm={confirmDelete}
        entityName={serviceToDelete?.name ?? ""}
        entityType="serviço"
        archive
      />
    </div>
  );
}
