export const GROWTH_SCENARIOS = {
  conservative: { proposals: 0, conversion: 0.05, ticket: 0 },
  moderate: { proposals: 0.1, conversion: 0.2, ticket: 0.05 },
  aggressive: { proposals: 0.25, conversion: 0.4, ticket: 0.1 },
} as const;

export type GrowthScenarioKey = keyof typeof GROWTH_SCENARIOS;

export interface GrowthInput {
  proposals: number | null;
  conversion: number | null;
  ticket: number | null;
  fixedExpenses?: number | null;
  variablePerEvent?: number | null;
  otherExpenses?: number | null;
  eventCapacity?: number | null;
  historicalRevenue?: number | null;
}

export interface GrowthProjection {
  potential: number | null;
  projectedEvents: number | null;
  revenue: number | null;
  expenses: number | null;
  result: number | null;
  resultLabel: "Resultado estimado";
  margin: number | null;
  growthPercent: number | null;
  growthAmount: number | null;
  utilization: number | null;
  capacityExceeded: boolean;
  missing: string[];
}

export interface GrowthGoalInput {
  goal: number | null;
  proposals: number | null;
  conversion: number | null;
  ticket: number | null;
  eventCapacity?: number | null;
}

export interface GrowthGoalResult {
  events: number | null;
  conversion: number | null;
  proposals: number | null;
  ticket: number | null;
  refused: string | null;
}

function finite(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function roundHalfUp(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.floor(value + 0.5);
}

function ceilPositive(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(value - Number.EPSILON);
}

function informed(value: number | null | undefined): boolean {
  return finite(value);
}

export function projectGrowth(input: GrowthInput): GrowthProjection {
  const missing: string[] = [];
  if (!informed(input.proposals)) missing.push("proposals");
  if (!informed(input.conversion)) missing.push("conversion");
  if (!informed(input.ticket)) missing.push("ticket");

  const potential = informed(input.proposals) && informed(input.conversion)
    ? input.proposals * input.conversion
    : null;
  const rounded = potential === null ? null : roundHalfUp(potential);
  const capacity = informed(input.eventCapacity) && input.eventCapacity > 0 ? input.eventCapacity : null;
  const projectedEvents = rounded === null
    ? null
    : capacity === null
      ? rounded
      : Math.min(rounded, capacity);
  const capacityExceeded = rounded !== null && capacity !== null && rounded > capacity;
  const revenue = projectedEvents !== null && informed(input.ticket)
    ? projectedEvents * input.ticket
    : null;

  const expensesInformed = informed(input.fixedExpenses)
    && informed(input.variablePerEvent)
    && informed(input.otherExpenses);
  if (!informed(input.fixedExpenses)) missing.push("fixedExpenses");
  if (!informed(input.variablePerEvent)) missing.push("variablePerEvent");
  if (!informed(input.otherExpenses)) missing.push("otherExpenses");

  const expenses = expensesInformed && projectedEvents !== null
    ? input.fixedExpenses! + input.variablePerEvent! * projectedEvents + input.otherExpenses!
    : null;
  const result = revenue !== null && expenses !== null ? revenue - expenses : null;
  const margin = revenue !== null && revenue > 0 && result !== null ? result / revenue : null;

  const historical = informed(input.historicalRevenue) ? input.historicalRevenue : null;
  const growthAmount = revenue !== null && historical !== null ? revenue - historical : null;
  const growthPercent = growthAmount !== null && historical !== null && historical > 0
    ? growthAmount / historical
    : null;
  const utilization = projectedEvents !== null && capacity !== null ? projectedEvents / capacity : null;

  return {
    potential,
    projectedEvents,
    revenue,
    expenses,
    result,
    resultLabel: "Resultado estimado",
    margin,
    growthPercent,
    growthAmount,
    utilization,
    capacityExceeded,
    missing,
  };
}

export function applyGrowthScenario(base: GrowthInput, scenario: GrowthScenarioKey): GrowthInput {
  const delta = GROWTH_SCENARIOS[scenario];
  const conversion = informed(base.conversion)
    ? Math.min(1, base.conversion * (1 + delta.conversion))
    : base.conversion;
  return {
    ...base,
    proposals: informed(base.proposals) ? base.proposals * (1 + delta.proposals) : base.proposals,
    conversion,
    ticket: informed(base.ticket) ? base.ticket * (1 + delta.ticket) : base.ticket,
  };
}

export function scaleGrowthHorizon(base: GrowthInput, horizonMonths: number, baseMonths: number): GrowthInput {
  if (!finite(horizonMonths) || !finite(baseMonths) || baseMonths <= 0) return base;
  const scale = horizonMonths / baseMonths;
  return {
    ...base,
    proposals: informed(base.proposals) ? base.proposals * scale : base.proposals,
    fixedExpenses: informed(base.fixedExpenses) ? base.fixedExpenses * scale : base.fixedExpenses,
    otherExpenses: informed(base.otherExpenses) ? base.otherExpenses * scale : base.otherExpenses,
    eventCapacity: informed(base.eventCapacity) ? base.eventCapacity * scale : base.eventCapacity,
  };
}

export function solveGrowthGoal(input: GrowthGoalInput): GrowthGoalResult {
  const empty: GrowthGoalResult = {
    events: null,
    conversion: null,
    proposals: null,
    ticket: null,
    refused: null,
  };

  if (!informed(input.goal) || input.goal <= 0) {
    return { ...empty, refused: "Informe a meta de receita." };
  }

  const events = informed(input.ticket) && input.ticket > 0
    ? ceilPositive(input.goal / input.ticket)
    : null;
  const conversion = events !== null && informed(input.proposals) && input.proposals > 0
    ? events / input.proposals
    : null;
  const proposals = events !== null && informed(input.conversion) && input.conversion > 0
    ? ceilPositive(events / input.conversion)
    : null;
  const ticket = events !== null && events > 0 ? input.goal / events : null;

  if (conversion !== null && conversion > 1) {
    return { events, conversion, proposals, ticket, refused: "A conversão necessária passa de 100%." };
  }
  if (events !== null && informed(input.eventCapacity) && input.eventCapacity > 0 && events > input.eventCapacity) {
    return { events, conversion, proposals, ticket, refused: "A meta exige mais eventos do que a capacidade informada." };
  }

  return { events, conversion, proposals, ticket, refused: null };
}
