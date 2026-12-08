import { RentalCategory, RentalRule, RentalUnit } from "@/services/rental-categories.service";

const PRICE_LABELS: Record<RentalUnit, string> = {
  PER_PERSON: "Preço por Pessoa",
  PER_HOUR: "Preço por Hora",
  PER_DAY: "Preço por Diária",
  PER_PERSON_DAY: "Preço por Pessoa por Dia",
  PER_PERSON_HOUR: "Preço por Pessoa por Hora",
  TIERED: "Preço por faixa",
};

export interface PanelRuleCard {
  id: string;
  title: string;
  startDay?: string;
  endDay?: string;
  affectedDays?: string;
  fee: number;
  index: number;
}

export interface PanelMinimumCard {
  id: string;
  title: string;
  startDay: string;
  endDay: string;
  price: number;
  index: number;
}

export function toPanelPricing(
  category: RentalCategory,
  current: { unit: RentalUnit; rateCents: number },
) {
  const unit = category.usesCurrentPricing ? current.unit : category.unit;
  const rateCents = category.usesCurrentPricing ? current.rateCents : category.rateCents;
  const surcharges: PanelRuleCard[] = [];
  const discounts: PanelRuleCard[] = [];
  const periods: PanelMinimumCard[] = [];
  category.rules.forEach((rule, index) => {
    if (rule.kind === "MINIMUM") {
      periods.push({
        id: `${category.id}-${index}`,
        title: rule.title,
        startDay: rule.startDay ?? "",
        endDay: rule.endDay ?? "",
        price: rule.amount / 100,
        index,
      });
      return;
    }
    const card: PanelRuleCard = {
      id: `${category.id}-${index}`,
      title: rule.title,
      fee: rule.amount,
      index,
      ...(rule.startDay && rule.endDay ? { startDay: rule.startDay, endDay: rule.endDay } : {}),
      ...(rule.affectedDays && rule.affectedDays !== "all" ? { affectedDays: rule.affectedDays } : {}),
    };
    (rule.kind === "SURCHARGE" ? surcharges : discounts).push(card);
  });
  return {
    price: rateCents > 0 ? { label: PRICE_LABELS[unit], value: rateCents / 100 } : null,
    minimumPrice: category.minimumCents && category.minimumCents > 0 ? category.minimumCents / 100 : null,
    surcharges,
    discounts,
    periods,
  };
}

export function rulesOf(category: RentalCategory, kind: RentalRule["kind"]) {
  return category.rules
    .map((rule, index) => ({ rule, index }))
    .filter((entry) => entry.rule.kind === kind);
}
