import { describe, expect, it } from "vitest";
import {
  applyGrowthScenario,
  projectGrowth,
  scaleGrowthHorizon,
  solveGrowthGoal,
} from "./simulator-growth";

const filled = {
  proposals: 10,
  conversion: 0.35,
  ticket: 2000,
  fixedExpenses: 1000,
  variablePerEvent: 100,
  otherExpenses: 200,
  eventCapacity: 20,
  historicalRevenue: 8000,
};

describe("projectGrowth", () => {
  it("calcula o potencial e arredonda half-up", () => {
    expect(projectGrowth({ ...filled, conversion: 0.33 }).potential).toBeCloseTo(3.3);
    expect(projectGrowth({ ...filled, conversion: 0.33 }).projectedEvents).toBe(3);
    expect(projectGrowth({ ...filled, conversion: 0.35 }).projectedEvents).toBe(4);
  });

  it("limita a receita aos eventos realizáveis quando a capacidade estoura", () => {
    const data = projectGrowth({ ...filled, conversion: 0.9, eventCapacity: 5 });
    expect(data.projectedEvents).toBe(5);
    expect(data.revenue).toBe(10000);
    expect(data.capacityExceeded).toBe(true);
    expect(data.utilization).toBe(1);
  });

  it("não calcula crescimento percentual com receita histórica 0", () => {
    const data = projectGrowth({ ...filled, historicalRevenue: 0 });
    expect(data.growthPercent).toBeNull();
    expect(data.growthAmount).toBe(8000);
  });

  it("devolve margem n.a. quando a receita é 0", () => {
    const data = projectGrowth({ ...filled, proposals: 0, conversion: 0.5 });
    expect(data.revenue).toBe(0);
    expect(data.margin).toBeNull();
  });

  it("omite o resultado financeiro quando falta despesa e nunca devolve NaN", () => {
    const data = projectGrowth({
      proposals: 10,
      conversion: 0.4,
      ticket: 1500,
      historicalRevenue: 1000,
    });
    expect(data.result).toBeNull();
    expect(data.expenses).toBeNull();
    expect(JSON.stringify(data)).not.toMatch(/NaN|Infinity/);
    expect(data.resultLabel).toBe("Resultado estimado");
    expect(data.resultLabel).not.toMatch(/lucro líquido/i);
  });
});

describe("solveGrowthGoal", () => {
  it("recusa conversão acima de 100%", () => {
    const data = solveGrowthGoal({
      goal: 50000,
      proposals: 10,
      conversion: 0.4,
      ticket: 2000,
    });
    expect(data.events).toBe(25);
    expect(data.conversion).toBe(2.5);
    expect(data.refused).toMatch(/100%/);
  });

  it("recusa meta acima da capacidade", () => {
    const data = solveGrowthGoal({
      goal: 30000,
      proposals: 40,
      conversion: 0.5,
      ticket: 2000,
      eventCapacity: 10,
    });
    expect(data.events).toBe(15);
    expect(data.refused).toMatch(/capacidade/);
  });
});

describe("horizonte e cenários", () => {
  it("escala a base anual para o horizonte mensal", () => {
    const scaled = scaleGrowthHorizon({
      proposals: 120,
      conversion: 0.5,
      ticket: 2000,
      fixedExpenses: 12000,
      variablePerEvent: 100,
      otherExpenses: 2400,
      eventCapacity: 60,
    }, 1, 12);
    expect(scaled.proposals).toBe(10);
    expect(scaled.fixedExpenses).toBe(1000);
    expect(scaled.otherExpenses).toBe(200);
    expect(scaled.eventCapacity).toBe(5);
    expect(scaled.conversion).toBe(0.5);
    expect(scaled.ticket).toBe(2000);
  });

  it("aplica o cenário moderado de forma relativa à casa", () => {
    const next = applyGrowthScenario({
      proposals: 100,
      conversion: 0.4,
      ticket: 2000,
    }, "moderate");
    expect(next.proposals).toBeCloseTo(110);
    expect(next.conversion).toBeCloseTo(0.48);
    expect(next.ticket).toBeCloseTo(2100);
  });
});
