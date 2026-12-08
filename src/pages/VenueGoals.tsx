import { useState, useEffect, useRef } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { GoalsPanelSummary } from "@/components/goal/GoalsPanelSummary";
import { RentalCategoryActions, RentalCategoryStrip, ruleCondition } from "@/components/goal/rental-catalog-editor";
import { GoalsPanelSections } from "@/components/goal/GoalsPanelSections";
import { resolveCurrentPrice } from "@/components/goal/goals-panel-metrics";
import { toPanelPricing, rulesOf } from "@/components/goal/rental-panel-pricing";
import { rentalCatalogKey, RentalCategory, RentalRule, RentalUnit } from "@/services/rental-categories.service";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
} from "@/components/ui/form";
import { useForm } from "react-hook-form";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useVenueStore } from "@/store/venueStore";
import { useGoalStore } from "@/store/goalStore";
import { useParams } from "react-router-dom";
import { useSeasonalFeeStore } from "@/store/seasonalFeeStore";
import { GoalHeader } from "@/components/goal/goal-header";
import { GoalsTab } from "@/components/goal/GoalsTab";
import { FeesTab } from "@/components/goal/FeesTab";
import { DiscountsTab } from "@/components/goal/DiscountsTab";
import { MinimumPricesTab } from "@/components/goal/MinimumPricesTab";
import { useMinimumPricePeriodStore } from "@/store/minimumPricePeriodStore";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NumericFormat } from 'react-number-format';
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { CreateVenueDTO } from "@/types/venue";
import { useToast } from "@/hooks/use-toast";
import { handleBackendError, handleBackendSuccess } from "@/lib/error-handler";
import { showSuccessToast } from "@/components/ui/success-toast";
import { useUserStore } from "@/store/userStore";
import { useQueryClient } from "@tanstack/react-query";
import { VenueWeekdayPricing } from "@/components/venue/VenueWeekdayPricing";
import { weekdayPricingKey } from "@/hooks/venue/queries/weekdayPricing";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { Permissions } from "@/types/permissions";
import AccessDenied from "@/components/accessDenied";
type SeasonalFeeType = "SEASONAL" | "WEEKDAY" | "SURCHARGE" | "DISCOUNT";
type ViewModeType = "card" | "panel";
interface SeasonalFee {
  id: string;
  type: SeasonalFeeType;
  title: string;
  startDay?: string;
  endDay?: string;
  fee: number;
  venueId: string;
  affectedDays?: string;
}
interface Goal {
  id: string;
  minValue: number;
  maxValue?: number;
  increasePercent: number;
  months: string;
  venueId: string;
  createdAt: string;
  updatedAt: string;
}
// Função utilitária para traduzir dias da semana de inglês para português
const diasSemanaEnPt: Record<string, string> = {
  'monday': 'segunda-feira',
  'tuesday': 'terça-feira',
  'wednesday': 'quarta-feira',
  'thursday': 'quinta-feira',
  'friday': 'sexta-feira',
  'saturday': 'sábado',
  'sunday': 'domingo',
};
function traduzirDiasSemana(str: string) {
  return str
    .split(',')
    .map(dia => {
      const d = dia.trim().toLowerCase();
      return diasSemanaEnPt[d] || dia.trim();
    })
    .join(', ');
}

const pricingModels = [
  { value: "PER_PERSON", label: "Por pessoa" },
  { value: "PER_DAY", label: "Por dia" },
  { value: "PER_PERSON_DAY", label: "Por pessoa/dia" },
  { value: "PER_PERSON_HOUR", label: "Por pessoa/hora" },
] as const;

type PricingModel = "PER_PERSON" | "PER_DAY" | "PER_PERSON_DAY" | "PER_PERSON_HOUR";

const pricingFormSchema = z.object({
  pricingModel: z.enum(["PER_PERSON", "PER_DAY", "PER_PERSON_DAY", "PER_PERSON_HOUR"] as const),
  price: z.string().min(1, "O preço é obrigatório"),
});

type PricingFormValues = z.infer<typeof pricingFormSchema>;

interface PricingUpdateData extends Partial<CreateVenueDTO> {
  pricingModel: PricingModel;
  pricePerDay?: string;
  pricePerPerson?: string;
  pricePerPersonDay?: string;
  pricePerPersonHour?: string;
}

export default function VenueGoals() {
  // Define viewMode with the correct type
  const [viewMode, setViewMode] = useState<ViewModeType>("panel");
  const [activeTab, setActiveTab] = useState("metas");
  const categoryActions = useRef<RentalCategoryActions>(null);
  const [categoryState, setCategoryState] = useState<{
    category: RentalCategory | null;
    loading: boolean;
    error: string | null;
    current: { unit: RentalUnit; rateCents: number } | null;
  }>({ category: null, loading: true, error: null, current: null });

  // Auto-select the panel view on first load
  useEffect(() => {
    setViewMode("panel");
  }, []);
  const { id: venueId } = useParams<{ id: string }>();
  const { goals, fetchGoals, isLoading: isLoadingGoals, error: goalsError } = useGoalStore();
  const { user } = useUserStore();
  const queryClient = useQueryClient();
  const { surcharges, discounts, fetchSurcharges, fetchDiscounts, isLoading: isLoadingSeasonalFees, error: feesError } = useSeasonalFeeStore();
  const { periods, fetchPeriods, isLoading: isLoadingPeriods, error: periodsError } = useMinimumPricePeriodStore();
  const [feeDialogOpen, setFeeDialogOpen] = useState(false);
  const [discountDialogOpen, setDiscountDialogOpen] = useState(false);
  const [minimumDialogOpen, setMinimumDialogOpen] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<Goal | null>(null);
  const [isEditingPricing, setIsEditingPricing] = useState(false);
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const monthLabels = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

  const handleTabChange = (value: string) => {
    if (value === "panel") {
      setViewMode("panel");
      setActiveTab("panel");
    } else {
      setActiveTab(value);
      setViewMode("card");
    }
  };
  const { selectedVenue: venue, fetchVenueById, isLoading, error: venueError, updateVenuePaymentInfo } = useVenueStore();

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLInputElement>, onChange: (value: string) => void) => {
    const value = e.target.value.replace(/\D/g, '');
    const number = parseInt(value) / 100;
    onChange(number.toString());
  };

  const formatCurrency = (value: string) => {
    const number = parseFloat(value);
    if (isNaN(number)) return "R$ 0,00";
    return number.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  };

  const pricingForm = useForm<PricingFormValues>({
    resolver: zodResolver(pricingFormSchema),
    defaultValues: {
      pricingModel: (venue?.pricingModel || "PER_DAY") as PricingModel,
      price: (() => {
        switch (venue?.pricingModel) {
          case "PER_DAY":
            return venue?.pricePerDay?.toString() || "0";
          case "PER_PERSON":
            return venue?.pricePerPerson?.toString() || "0";
          case "PER_PERSON_DAY":
            return venue?.pricePerPersonDay?.toString() || "0";
          case "PER_PERSON_HOUR":
            return venue?.pricePerPersonHour?.toString() || "0";
          default:
            return "0";
        }
      })(),
    },
  });

  // Atualiza o preço quando o modelo de precificação mudar
  useEffect(() => {
    const subscription = pricingForm.watch((value, { name }) => {
      if (name === "pricingModel" && venue) {
        const newPrice = (() => {
          switch (value.pricingModel) {
            case "PER_DAY":
              return venue.pricePerDay?.toString() || "0";
            case "PER_PERSON":
              return venue.pricePerPerson?.toString() || "0";
            case "PER_PERSON_DAY":
              return venue.pricePerPersonDay?.toString() || "0";
            case "PER_PERSON_HOUR":
              return venue.pricePerPersonHour?.toString() || "0";
            default:
              return "0";
          }
        })();
        pricingForm.setValue("price", newPrice);
      }
    });
    return () => subscription.unsubscribe();
  }, [pricingForm, venue]);

  const handlePricingSubmit = async (values: PricingFormValues) => {
    setIsSubmitting(true);
    try {
      const updateData: PricingUpdateData = {
        pricingModel: values.pricingModel as PricingModel,
      };

      switch (values.pricingModel) {
        case "PER_DAY":
          updateData.pricePerDay = values.price;
          break;
        case "PER_PERSON":
          updateData.pricePerPerson = values.price;
          break;
        case "PER_PERSON_DAY":
          updateData.pricePerPersonDay = values.price;
          break;
        case "PER_PERSON_HOUR":
          updateData.pricePerPersonHour = values.price;
          break;
      }

      const response = await updateVenuePaymentInfo({
        venueId: venueId!,
        userId: user?.id,
        pricingModel: values.pricingModel as PricingModel,
        pricePerDay: values.price && values.price !== "0" ? values.price : undefined,
        pricePerPerson: values.price && values.price !== "0" ? values.price : undefined,
        pricePerPersonDay: values.price && values.price !== "0" ? values.price : undefined,
        pricePerPersonHour: values.price && values.price !== "0" ? values.price : undefined,
      });
      const { title, message } = handleBackendSuccess(response, "Preço atualizado com sucesso!");
      showSuccessToast({ title, description: message });
      setIsEditingPricing(false);
      if (venueId) {
        void queryClient.invalidateQueries({ queryKey: weekdayPricingKey(venueId) });
        void queryClient.invalidateQueries({ queryKey: rentalCatalogKey(venueId) });
      }
      
      // Atualiza o venue no store
      if (user?.id) {
        await fetchVenueById(venueId!, user.id);
      }
    } catch (error: unknown) {
      const { title, message } = handleBackendError(error, "Erro ao atualizar preço. Tente novamente mais tarde.");
      toast({ title, description: message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (venueId) {
      fetchGoals(venueId);
      fetchSurcharges(venueId);
      fetchDiscounts(venueId);
      fetchPeriods(venueId);
    }
  }, [venueId]);

  const handleCardClick = (tabId: string) => {
    setActiveTab(tabId);
    setViewMode("card");
  };

  const { currentUserVenuePermission } = useUserVenuePermissionStore();
   
  const hasEditPermission = () => {
    if (!currentUserVenuePermission?.permissions) return false;
    return currentUserVenuePermission.permissions.includes("EDIT_VENUE_PRICES");
  };

  const category = categoryState.category;
  const categoryPricing = category && categoryState.current ? toPanelPricing(category, categoryState.current) : null;
  const categoryRules = category ? {
    adicionais: rulesOf(category, "SURCHARGE"),
    descontos: rulesOf(category, "DISCOUNT"),
    minimos: rulesOf(category, "MINIMUM"),
  } : null;
  const openCategoryRule = (kind: RentalRule["kind"]) => {
    if (!category) return false;
    categoryActions.current?.addRule(kind);
    return true;
  };

  return (
    <DashboardLayout
      title="Metas e Preços"
      subtitle="Gerencie as metas e preços do espaço"
    >
      {venueId && (
        <RentalCategoryStrip
          ref={categoryActions}
          venueId={venueId}
          canEdit={hasEditPermission()}
          onSelected={(next, state) => setCategoryState({ category: next, ...state })}
        />
      )}
      <div className="w-full">
          <GoalHeader
            activeTab={viewMode === "panel" ? "panel" : activeTab}
            onTabChange={handleTabChange}
            onActionClick={() => {
              if (activeTab === "metas") {
                setSelectedGoal(null);
                setShowGoalForm(true);
              } else if (activeTab === "adicionais" && openCategoryRule("SURCHARGE")) {
                return;
              } else if (activeTab === "descontos" && openCategoryRule("DISCOUNT")) {
                return;
              } else if (activeTab === "minimos" && openCategoryRule("MINIMUM")) {
                return;
              } else if (activeTab === "adicionais") setFeeDialogOpen(true);
              else if (activeTab === "descontos") setDiscountDialogOpen(true);
              else if (activeTab === "minimos") setMinimumDialogOpen(true);
            }}
            isFormOpen={showGoalForm || feeDialogOpen || discountDialogOpen || minimumDialogOpen}
          />

          {/* Panel View */}
          {viewMode === "panel" && (
            <div className="space-y-6">
              <GoalsPanelSummary
                venueLoading={isLoading}
                venueError={venueError}
                venue={venue ?? null}
                goalsLoading={isLoadingGoals}
                goalsError={goalsError}
                goals={goals}
                feesLoading={categoryState.loading || (!categoryPricing && isLoadingSeasonalFees)}
                feesError={categoryState.error ?? (!categoryPricing ? feesError : null)}
                surchargeCount={categoryPricing ? categoryPricing.surcharges.length : surcharges.length}
                discountCount={categoryPricing ? categoryPricing.discounts.length : discounts.length}
                catalog={categoryPricing ? {
                  loading: false,
                  error: categoryState.error,
                  price: categoryPricing.price,
                  minimumPrice: categoryPricing.minimumPrice,
                } : categoryState.loading ? { loading: true, error: null, price: null, minimumPrice: null } : null}
              />
              <GoalsPanelSections
                canEdit={hasEditPermission()}
                price={categoryPricing ? (categoryPricing.price ? { label: categoryPricing.price.label, price: categoryPricing.price.value } : null) : resolveCurrentPrice(venue)}
                priceLoading={categoryState.loading || (!categoryPricing && isLoading)}
                priceError={categoryState.error ?? (!categoryPricing ? venueError : null)}
                isEditingPrice={isEditingPricing && (!category || Boolean(category.usesCurrentPricing))}
                onEditPrice={() => {
                  if (category && !category.usesCurrentPricing) categoryActions.current?.editSelected();
                  else setIsEditingPricing(true);
                }}
                priceEditor={
                  <Form {...pricingForm}>
                    <form onSubmit={pricingForm.handleSubmit(handlePricingSubmit)} className="space-y-4">
                      <FormField
                        control={pricingForm.control}
                        name="pricingModel"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Modelo de Precificação</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              defaultValue={field.value}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Selecione o modelo" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {pricingModels.map((model) => (
                                  <SelectItem key={model.value} value={model.value}>
                                    {model.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={pricingForm.control}
                        name="price"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Preço</FormLabel>
                            <FormControl>
                              <Input
                                value={formatCurrency(field.value)}
                                onChange={(e) => handleCurrencyChange(e, field.onChange)}
                                placeholder="R$ 0,00"
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />

                      <div className="flex justify-end space-x-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setIsEditingPricing(false)}
                          disabled={isSubmitting}
                        >
                          Cancelar
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                          {isSubmitting ? "Salvando..." : "Salvar"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                }
                goals={goals}
                goalsLoading={isLoadingGoals}
                goalsError={goalsError}
                surcharges={categoryPricing ? categoryPricing.surcharges : surcharges}
                discounts={categoryPricing ? categoryPricing.discounts : discounts}
                feesLoading={categoryState.loading || (!categoryPricing && isLoadingSeasonalFees)}
                feesError={categoryState.error ?? (!categoryPricing ? feesError : null)}
                minimumPrice={categoryPricing ? categoryPricing.minimumPrice : venue?.minimumPrice}
                venueLoading={categoryState.loading || (!categoryPricing && isLoading)}
                venueError={categoryState.error ?? (!categoryPricing ? venueError : null)}
                periods={categoryPricing ? categoryPricing.periods : periods}
                periodsLoading={categoryState.loading || (!categoryPricing && isLoadingPeriods)}
                periodsError={categoryState.error ?? (!categoryPricing ? periodsError : null)}
                monthLabels={monthLabels}
                translateDays={traduzirDiasSemana}
                onOpen={handleCardClick}
                onCreateGoal={() => {
                  setSelectedGoal(null);
                  setShowGoalForm(true);
                  handleCardClick("metas");
                }}
                onCreateSurcharge={() => {
                  if (openCategoryRule("SURCHARGE")) return;
                  setFeeDialogOpen(true);
                  handleCardClick("adicionais");
                }}
                onCreateDiscount={() => {
                  if (openCategoryRule("DISCOUNT")) return;
                  setDiscountDialogOpen(true);
                  handleCardClick("descontos");
                }}
                onCreatePeriod={() => {
                  if (openCategoryRule("MINIMUM")) return;
                  setMinimumDialogOpen(true);
                  handleCardClick("minimos");
                }}
              />
            </div>
          )}

          {/* Card View with Tabs */}
          {viewMode === "card" && (
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="w-full"
            >
              {/* METAS TAB */}
              <TabsContent value="metas" className="space-y-4">
                <GoalsTab
                  goals={goals}
                  isLoading={isLoadingGoals}
                  monthLabels={monthLabels}
                  showForm={showGoalForm}
                  setShowForm={setShowGoalForm}
                  selectedGoal={selectedGoal}
                  setSelectedGoal={setSelectedGoal}
                />
              </TabsContent>
              {/* ADICIONAIS TAB */}
              <TabsContent value="adicionais" className="space-y-4">
                {categoryRules ? <CategoryRuleList entries={categoryRules.adicionais} onEdit={(index) => categoryActions.current?.editRule(index)} /> : (
                  <FeesTab
                    fees={surcharges}
                    isLoading={isLoadingSeasonalFees}
                    traduzirDiasSemana={traduzirDiasSemana}
                    venueId={venueId || ""}
                    showForm={feeDialogOpen}
                    setShowForm={setFeeDialogOpen}
                  />
                )}
              </TabsContent>
              <TabsContent value="minimos" className="space-y-4">
                {categoryRules ? <CategoryRuleList entries={categoryRules.minimos} onEdit={(index) => categoryActions.current?.editRule(index)} /> : (
                  <MinimumPricesTab
                    periods={periods}
                    isLoading={isLoadingPeriods}
                    error={periodsError}
                    venue={venue}
                    userId={user?.id}
                    canEdit={hasEditPermission()}
                    showForm={minimumDialogOpen}
                    setShowForm={setMinimumDialogOpen}
                    onReload={() => venueId && fetchPeriods(venueId)}
                  />
                )}
              </TabsContent>
              {/* DESCONTOS TAB */}
              <TabsContent value="descontos" className="space-y-4">
                {categoryRules ? <CategoryRuleList entries={categoryRules.descontos} onEdit={(index) => categoryActions.current?.editRule(index)} /> : (
                  <DiscountsTab
                    traduzirDiasSemana={traduzirDiasSemana}
                    discounts={discounts}
                    isLoading={isLoadingSeasonalFees}
                    showForm={discountDialogOpen}
                    setShowForm={setDiscountDialogOpen}
                  />
                )}
              </TabsContent>
            </Tabs>
          )}

          {viewMode === "panel" && venueId && user?.id && currentUserVenuePermission?.venueId === venueId
            && currentUserVenuePermission.permissions.split(",").some(permission => permission.trim() === "VIEW_VENUE_INFO") && (
              <VenueWeekdayPricing venueId={venueId} userId={user.id} />
            )}

      </div>
    </DashboardLayout>
  );
}

function CategoryRuleList({ entries, onEdit }: {
  entries: { rule: RentalRule; index: number }[];
  onEdit: (index: number) => void;
}) {
  if (!entries.length) return <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nada configurado</p>;
  return <div className="space-y-3">{entries.map(({ rule, index }) => <button key={index} type="button" onClick={() => onEdit(index)}
    className="flex w-full items-center justify-between gap-3 rounded-2xl border bg-white p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500">
    <div>
      <p className="font-medium">{rule.title}</p>
      <p className="text-sm text-muted-foreground">{ruleCondition(rule)}</p>
    </div>
    <span className="font-semibold tabular-nums">{rule.kind === "MINIMUM"
      ? (rule.amount / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : `${rule.kind === "DISCOUNT" ? "−" : "+"}${rule.amount}%`}</span>
  </button>)}</div>;
}
