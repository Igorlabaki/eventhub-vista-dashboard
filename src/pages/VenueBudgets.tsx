import { useEffect, useState } from "react";
import { useSearchParams, useNavigate, useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Calendar, Phone, Plus, Search } from "lucide-react";
import { maskAmountInput } from "@/lib/budget-amount-range";
import {
  budgetListFilterDefaults,
  changeBudgetMonth,
  changeBudgetYear,
  commitBudgetAmounts,
  settleBudgetText,
  type BudgetSortKey,
  type CreatedWithinDays,
} from "@/lib/budget-list-filter";
import { useListFilterState } from "@/hooks/useListFilterState";
import { BudgetDetails } from "@/components/BudgetDetails";
import { BudgetSidebar } from "@/components/BudgetSidebar";
import { useProposalStore } from "@/store/proposalStore";
import { useVenueStore } from "@/store/venueStore";
import { RentalCategoryPicker } from "@/components/proposal/RentalCategoryPicker";
import { AnimatedFormSwitcher } from "@/components/ui/animated-form-switcher";
import { MonthYearNavigator } from "@/components/proposal/MonthYearNavigator";
import { ProposalTable } from "@/components/proposal/ProposalTable";
import { ProposalListPager } from "@/components/proposal/ProposalListPager";
import { ProposalListSummaryCards } from "@/components/proposal/ProposalListSummaryCards";
import { PerDayProposalForm } from "@/components/proposal/forms/PerDayProposalForm";
import { PerPersonProposalForm } from "@/components/proposal/forms/PerPersonProposalForm";
import { PageHeader } from "@/components/PageHeader";
import { useUserStore } from "@/store/userStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { BudgetFormShareActions } from "@/components/proposal/BudgetFormShareActions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { publicVenueBudgetFormShareUrl } from "@/lib/public-venue-presentation";
import { useVenueShareHost } from "@/lib/use-venue-share-host";
import { formatWhatsapp } from "@/lib/whatsapp-mask";
import { applyPartnerOrigin, clearPartnerOrigin, partnerContactQuery } from "@/lib/partner-origin";
import { PartnerOriginChip } from "@/components/proposal/PartnerOriginSeal";

const monthNames = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

function daysInMonth(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export default function VenueBudgets() {
  const [filter, setFilter] = useListFilterState("orcamentos", budgetListFilterDefaults());
  const {
    searchInput,
    searchTerm,
    whatsappInput,
    whatsappTerm,
    selectedYear,
    selectedMonth,
    selectedDay,
    statusFilter,
    createdWithinDays,
    minAmountInput,
    maxAmountInput,
    minAmount,
    maxAmount,
    page,
    sortBy,
    sortDir,
    partnerContactId,
    sellerId,
    partnerName,
  } = filter;
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { selectedVenue, fetchVenueById } = useVenueStore();
  const shareHost = useVenueShareHost(selectedVenue?.name);
  const [amountError, setAmountError] = useState<string | null>(null);
  const { id: venueIdParam } = useParams();
  const { user } = useUserStore();

  const {
    proposals,
    isLoadingProposals,
    proposalListPagination,
    proposalListSummary,
    proposalListError,
    fetchProposals,
    fetchProposalById,
  } = useProposalStore();

  const handleCloseProposalDetails = () => {
    setSelectedProposal(null);
    navigate("/venue/budgets");
  };

  const handleCreateNewProposal = () => {
    setShowForm(true);
  };

  const handleBackToList = () => {
    setShowForm(false);
  };

  const { currentUserVenuePermission } = useUserVenuePermissionStore();

  const hasEditPermission = () => {
    if (!currentUserVenuePermission?.permissions) return false;
    return currentUserVenuePermission.permissions.includes("EDIT_VENUE_PROPOSALS");
  };
  const canSeeOrigin = currentUserVenuePermission?.permissions?.split(",").some((permission) => permission.trim() === "VIEW_SELLER_ORIGIN" || permission.trim() === "VIEW_PARTNER_ORIGIN") ?? false;
  const originContactId = partnerContactQuery(canSeeOrigin, partnerContactId);

  useEffect(() => {
    const proposalId = searchParams.get("id");
    const action = searchParams.get("action");
    if (proposalId && action === "view") {
      fetchProposalById(proposalId);
    }
  }, [searchParams]);

  useEffect(() => {
    const handle = setTimeout(() => {
      setFilter((current) => settleBudgetText(current, "search", current.searchInput));
    }, 300);
    return () => clearTimeout(handle);
  }, [searchInput, setFilter]);

  useEffect(() => {
    const handle = setTimeout(() => {
      setFilter((current) => settleBudgetText(current, "whatsapp", current.whatsappInput));
    }, 300);
    return () => clearTimeout(handle);
  }, [whatsappInput, setFilter]);

  const approvedFilter = statusFilter === "" ? undefined : statusFilter === "closed";
  const createdWithinDaysFilter = createdWithinDays === "" ? undefined : Number(createdWithinDays) as 7 | 15 | 30 | 60;

  const proposalQuery = () => ({
    venueId: selectedVenue?.id ?? "",
    month: String(selectedMonth + 1),
    year: String(selectedYear),
    day: selectedDay === "" ? undefined : String(selectedDay),
    completeClientName: searchTerm || undefined,
    whatsapp: whatsappTerm || undefined,
    page: String(page),
    sortBy,
    sortDir,
    summary: true as const,
    approved: approvedFilter,
    minAmount: minAmount ?? undefined,
    maxAmount: maxAmount ?? undefined,
    createdWithinDays: createdWithinDaysFilter,
    partnerContactId: originContactId,
    sellerId: partnerContactQuery(canSeeOrigin, sellerId ?? ""),
  });

  useEffect(() => {
    if (!selectedVenue?.id) return;
    fetchProposals(proposalQuery());
  }, [selectedVenue?.id, selectedMonth, selectedYear, selectedDay, searchTerm, whatsappTerm, page, sortBy, sortDir, approvedFilter, minAmount, maxAmount, createdWithinDaysFilter, originContactId]);

  useEffect(() => {
    if (!selectedVenue && venueIdParam && user?.id) {
      fetchVenueById(venueIdParam, user.id);
    }
  }, [selectedVenue, venueIdParam, user?.id, fetchVenueById]);

  const commitAmounts = () => {
    const committed = commitBudgetAmounts(filter);
    setAmountError(committed.error);
    setFilter(committed.state);
  };

  useEffect(() => {
    const handle = setTimeout(() => {
      setFilter((current) => {
        const committed = commitBudgetAmounts(current);
        setAmountError(committed.error);
        return committed.state;
      });
    }, 300);
    return () => clearTimeout(handle);
  }, [minAmountInput, maxAmountInput, setFilter]);

  const changeMonth = (month: number) => {
    setAmountError(null);
    setFilter((current) => changeBudgetMonth(current, month));
  };

  const changeYear = (year: number) => {
    setAmountError(null);
    setFilter((current) => changeBudgetYear(current, year));
  };

  const changeSort = (next: BudgetSortKey) => {
    setFilter((current) => {
      if (next === current.sortBy) {
        return { ...current, page: 1, sortDir: current.sortDir === "asc" ? "desc" : "asc" };
      }
      return { ...current, page: 1, sortBy: next, sortDir: "asc" };
    });
  };

  const retry = () => {
    if (!selectedVenue?.id) return;
    fetchProposals(proposalQuery());
  };

  const renderProposalList = () => (
    <>
      {hasEditPermission() && (
        <PageHeader
          onCreateClick={handleCreateNewProposal}
          createButtonText="Novo Orçamento"
          isFormOpen={showForm}
          hideDesktopButton
        />
      )}
      <div className="mb-6 rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
        <MonthYearNavigator
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          monthNames={monthNames}
          onYearChange={changeYear}
          onMonthChange={changeMonth}
          className="mb-4"
        />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(event) => setFilter((current) => ({ ...current, searchInput: event.target.value }))}
              placeholder="Buscar por nome..."
              aria-label="Buscar por nome"
              className="h-10 rounded-full bg-white pl-9"
            />
          </div>
          <div className="relative min-w-0 lg:w-64 lg:shrink-0">
            <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={whatsappInput}
              onChange={(event) => setFilter((current) => ({ ...current, whatsappInput: formatWhatsapp(event.target.value) }))}
              placeholder="Buscar por WhatsApp..."
              aria-label="Buscar por WhatsApp"
              inputMode="tel"
              className="h-10 rounded-full bg-white pl-9"
            />
          </div>
          <BudgetFormShareActions url={publicVenueBudgetFormShareUrl(selectedVenue.name, shareHost)} />
          {hasEditPermission() && (
            <>
              <div className="hidden h-8 w-px shrink-0 bg-border lg:block" />
              <Button
                type="button"
                onClick={handleCreateNewProposal}
                className="hidden h-10 shrink-0 rounded-full bg-eventhub-primary shadow-lg hover:bg-indigo-600 md:inline-flex"
              >
                <Plus className="h-4 w-4" />
                Novo Orçamento
              </Button>
            </>
          )}
        </div>

        <div className="mt-4 flex w-full flex-col gap-3 border-t pt-4 md:flex-row md:items-center">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
            Status
            <select
              aria-label="Status"
              className="min-w-0 flex-1 bg-transparent outline-none"
              value={statusFilter}
              onChange={(event) => {
                const statusFilter = event.target.value as "" | "open" | "closed";
                setFilter((current) => ({ ...current, statusFilter, page: 1 }));
              }}
            >
              <option value="">Todos</option>
              <option value="open">Aberto</option>
              <option value="closed">Fechado</option>
            </select>
          </label>
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
            Criado há
            <select
              aria-label="Criado há"
              className="min-w-0 flex-1 bg-transparent outline-none"
              value={createdWithinDays}
              onChange={(event) => {
                const createdWithinDays = event.target.value as CreatedWithinDays;
                setFilter((current) => ({ ...current, createdWithinDays, page: 1 }));
              }}
            >
              <option value="">Todos</option>
              <option value="7">Últimos 7 dias</option>
              <option value="15">Últimos 15 dias</option>
              <option value="30">Últimos 30 dias</option>
              <option value="60">Últimos 60 dias</option>
            </select>
          </label>
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
            <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
            Dia
            <select
              aria-label="Dia"
              className="min-w-0 flex-1 bg-transparent outline-none"
              value={selectedDay}
              onChange={(event) => {
                const value = event.target.value;
                const selectedDay = value === "" ? "" : Number(value);
                setFilter((current) => ({ ...current, selectedDay, page: 1 }));
              }}
            >
              <option value="">Todos</option>
              {Array.from({ length: daysInMonth(selectedYear, selectedMonth) }, (_, index) => index + 1).map((day) => (
                <option key={day} value={day}>{day}</option>
              ))}
            </select>
          </label>
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
            Mínimo
            <input
              aria-label="Mínimo"
              inputMode="numeric"
              value={minAmountInput}
              onChange={(event) => setFilter((current) => ({ ...current, minAmountInput: maskAmountInput(event.target.value) }))}
              onBlur={commitAmounts}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitAmounts();
                }
              }}
              placeholder="R$"
              className="min-w-0 flex-1 bg-transparent outline-none"
            />
          </label>
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
            Máximo
            <input
              aria-label="Máximo"
              inputMode="numeric"
              value={maxAmountInput}
              onChange={(event) => setFilter((current) => ({ ...current, maxAmountInput: maskAmountInput(event.target.value) }))}
              onBlur={commitAmounts}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitAmounts();
                }
              }}
              placeholder="R$"
              className="min-w-0 flex-1 bg-transparent outline-none"
            />
          </label>
        </div>
        {amountError && <p className="mt-2 text-xs text-red-600">{amountError}</p>}
      </div>

      {canSeeOrigin && partnerName ? (
        <PartnerOriginChip name={partnerName} onClear={() => setFilter((current) => clearPartnerOrigin(current))} />
      ) : null}

      <div className="shrink-0">
        <ProposalListSummaryCards summary={proposalListSummary} />
      </div>

      <div className="mb-2 mt-4 text-sm text-muted-foreground">
        {proposalListPagination?.total ?? proposalListSummary?.total ?? 0} orçamentos
      </div>

      {proposalListError && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{proposalListError}</span>
          <Button type="button" variant="outline" size="sm" onClick={retry}>
            Tentar de novo
          </Button>
        </div>
      )}

      <ProposalTable
        proposals={proposals}
        isLoading={isLoadingProposals}
        monthNames={monthNames}
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        sortBy={sortBy}
        sortDir={sortDir}
        onSort={changeSort}
        showOrigin={canSeeOrigin}
        onFilterOrigin={(origin) => setFilter((current) => applyPartnerOrigin(current, origin))}
      />
      <ProposalListPager
        page={proposalListPagination?.page ?? page}
        totalPages={proposalListPagination?.totalPages ?? 0}
        onPageChange={(next) => setFilter((current) => ({ ...current, page: next }))}
      />
    </>
  );

  const renderProposalForm = () => {
    if (!showForm) return null;
    return <RentalCategoryPicker key={selectedVenue.id} venueId={selectedVenue.id}>
      {(category) => (category?.stay ?? selectedVenue.hasOvernightStay)
        ? <PerDayProposalForm category={category} venueId={selectedVenue.id} onBack={handleBackToList} />
        : <PerPersonProposalForm category={category} venueId={selectedVenue.id} onBack={handleBackToList} />}
    </RentalCategoryPicker>;
  };

  if (!selectedVenue) {
    return (
      <DashboardLayout title="Orçamentos" subtitle="Gerencie seus orçamentos">
        <div role="status" aria-busy="true">
          <span className="sr-only">Carregando informações do espaço...</span>
          <ProposalTable
            proposals={proposals}
            isLoading
            monthNames={monthNames}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={changeSort}
            showOrigin={canSeeOrigin}
            onFilterOrigin={(origin) => setFilter((current) => applyPartnerOrigin(current, origin))}
          />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Orçamentos" subtitle="Gerencie seus orçamentos">
      {!selectedProposal ? (
        <AnimatedFormSwitcher
          showForm={showForm}
          list={renderProposalList()}
          form={renderProposalForm()}
        />
      ) : (
        <div className="flex w-full">
          <BudgetSidebar
            onBack={handleCloseProposalDetails}
            proposal={selectedProposal}
          />
          <div className="flex-1 p-6">
            <BudgetDetails
              proposal={selectedProposal}
              onClose={handleCloseProposalDetails}
            />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
