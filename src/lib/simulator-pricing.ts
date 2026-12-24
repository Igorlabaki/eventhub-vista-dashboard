export type PricingBase = "ticket" | "rental";

export interface PricingInput {
  base: PricingBase;
  currentPrice: number | null;
  currentEvents: number | null;
  projectedEvents: number | null;
  changePercent: number | null;
  variableCost?: number | null;
  fixedCosts?: number | null;
  targetMargin?: number | null;
  totalCost?: number | null;
}

export interface SensitivityCell {
  price: number;
  events: number;
  revenue: number;
  vsReference: "above" | "below" | "equal";
  label: string;
}

export interface PricingProjection {
  base: PricingBase;
  priceLabel: string;
  revenueLabel: string;
  newPrice: number | null;
  currentRevenue: number | null;
  projectedRevenue: number | null;
  eventsToKeepRevenue: number | null;
  contribution: number | null;
  breakEvenEvents: number | null;
  breakEvenViable: boolean | null;
  priceForMargin: number | null;
  priceForMarginRefused: string | null;
  sensitivity: SensitivityCell[];
  highlights: string[];
  missing: string[];
}

function finite(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function ceilPositive(value: number): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.ceil(value - Number.EPSILON);
}

export function pricingLabels(base: PricingBase): { priceLabel: string; revenueLabel: string } {
  if (base === "rental") {
    return { priceLabel: "Locação média", revenueLabel: "Receita de locação" };
  }
  return { priceLabel: "Ticket contratado", revenueLabel: "Receita contratada total" };
}

function compareRevenue(revenue: number, reference: number): SensitivityCell["vsReference"] {
  if (revenue > reference) return "above";
  if (revenue < reference) return "below";
  return "equal";
}

function sensitivityLabel(vs: SensitivityCell["vsReference"]): string {
  if (vs === "above") return "acima da receita de referência";
  if (vs === "below") return "abaixo da receita de referência";
  return "igual à receita de referência";
}

export function buildSensitivityGrid(
  currentPrice: number,
  currentEvents: number,
  referenceRevenue: number,
): SensitivityCell[] {
  const priceSteps = [-0.2, -0.1, 0, 0.1, 0.2];
  const eventSteps = [-0.2, -0.1, 0, 0.1, 0.2];
  const cells: SensitivityCell[] = [];
  for (const priceDelta of priceSteps) {
    for (const eventDelta of eventSteps) {
      const price = currentPrice * (1 + priceDelta);
      const events = Math.max(0, Math.round(currentEvents * (1 + eventDelta)));
      const revenue = price * events;
      const vsReference = compareRevenue(revenue, referenceRevenue);
      cells.push({
        price,
        events,
        revenue,
        vsReference,
        label: sensitivityLabel(vsReference),
      });
    }
  }
  return cells;
}

export function projectPricing(input: PricingInput): PricingProjection {
  const labels = pricingLabels(input.base);
  const missing: string[] = [];
  if (!finite(input.currentPrice)) missing.push("currentPrice");
  if (!finite(input.currentEvents)) missing.push("currentEvents");
  if (!finite(input.changePercent)) missing.push("changePercent");

  const projectedEvents = finite(input.projectedEvents)
    ? input.projectedEvents
    : finite(input.currentEvents)
      ? input.currentEvents
      : null;

  const newPrice = finite(input.currentPrice) && finite(input.changePercent)
    ? input.currentPrice * (1 + input.changePercent)
    : null;
  const currentRevenue = finite(input.currentPrice) && finite(input.currentEvents)
    ? input.currentPrice * input.currentEvents
    : null;
  const projectedRevenue = newPrice !== null && projectedEvents !== null
    ? newPrice * projectedEvents
    : null;

  const eventsToKeepRevenue = currentRevenue !== null && newPrice !== null && newPrice > 0
    ? ceilPositive(currentRevenue / newPrice)
    : null;

  const contribution = newPrice !== null && finite(input.variableCost)
    ? newPrice - input.variableCost
    : null;
  const breakEvenViable = contribution === null ? null : contribution > 0;
  const breakEvenEvents = contribution !== null && contribution > 0 && finite(input.fixedCosts)
    ? ceilPositive(input.fixedCosts / contribution)
    : null;

  let priceForMargin: number | null = null;
  let priceForMarginRefused: string | null = null;
  if (finite(input.targetMargin)) {
    if (input.targetMargin >= 1) {
      priceForMarginRefused = "A margem precisa ser menor que 100%.";
    } else if (finite(input.totalCost) && projectedEvents !== null && projectedEvents > 0) {
      priceForMargin = input.totalCost / projectedEvents / (1 - input.targetMargin);
    }
  }

  const sensitivity = finite(input.currentPrice) && finite(input.currentEvents) && currentRevenue !== null
    ? buildSensitivityGrid(input.currentPrice, input.currentEvents, currentRevenue)
    : [];

  const highlights: string[] = [];
  if (sensitivity.length > 0) {
    const best = [...sensitivity].sort((a, b) => b.revenue - a.revenue)[0];
    highlights.push(`Maior receita da grade: ${best.revenue}`);
    const equal = sensitivity.filter((cell) => cell.vsReference === "equal").length;
    highlights.push(`${equal} combinações iguais à receita de referência`);
  }

  return {
    base: input.base,
    ...labels,
    newPrice,
    currentRevenue,
    projectedRevenue,
    eventsToKeepRevenue,
    contribution,
    breakEvenEvents,
    breakEvenViable,
    priceForMargin,
    priceForMarginRefused,
    sensitivity,
    highlights,
    missing,
  };
}
