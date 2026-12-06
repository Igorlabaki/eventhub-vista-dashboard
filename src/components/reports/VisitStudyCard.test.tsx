import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VisitStudyData } from "@/types/venue";
import { EMPTY_BLOCK_LABEL } from "./report-blocks";
import { VisitStudyView } from "./VisitStudyCard";

const data: VisitStudyData = {
  year: 2026,
  visits: { held: 4, upcoming: 2, unlinked: 1 },
  conversion: { considered: 4, approved: 2, rate: 0.5, closedBeforeVisit: 1 },
  comparison: {
    withVisit: { total: 6, approved: 3, rate: 0.5 },
    withoutVisit: { total: 4, approved: 1, rate: 0.25 },
  },
  medianDays: 3,
};

function view(value: VisitStudyData | undefined) {
  return renderToStaticMarkup(
    <VisitStudyView year={2026} data={value} isLoading={false} error={null} onRetry={() => undefined} />,
  );
}

describe("Estudo de visitas", () => {
  it("mostra taxa, volume, comparacao, fechados antes e mediana", () => {
    const html = view(data);
    expect(html).toContain("Estudo de visitas");
    expect(html).toContain("Visitas com data em 2026");
    expect(html).toContain("50%");
    expect(html).toContain("2 de 4 fecharam");
    expect(html).toContain("1 já fechado antes da visita");
    expect(html).toContain("realizadas");
    expect(html).toContain("futuras");
    expect(html).toContain("sem orçamento");
    expect(html).toContain("com visita · 3 de 6");
    expect(html).toContain("sem visita · 1 de 4");
    expect(html).toContain("25%");
    expect(html).toContain("3 dias");
    expect(html).not.toContain(EMPTY_BLOCK_LABEL);
  });

  it("mostra o volume quando a taxa ainda nao tem base", () => {
    const html = view({
      ...data,
      visits: { held: 0, upcoming: 2, unlinked: 0 },
      conversion: { considered: 0, approved: 0, rate: null, closedBeforeVisit: 0 },
      medianDays: null,
    });
    expect(html).toContain("indisponível");
    expect(html).toContain("futuras");
    expect(html).not.toContain(EMPTY_BLOCK_LABEL);
  });

  it("fica vazio so quando nao ha visita nem proposta na comparacao", () => {
    const html = view({
      year: 2026,
      visits: { held: 0, upcoming: 0, unlinked: 0 },
      conversion: { considered: 0, approved: 0, rate: null, closedBeforeVisit: 0 },
      comparison: {
        withVisit: { total: 0, approved: 0, rate: null },
        withoutVisit: { total: 0, approved: 0, rate: null },
      },
      medianDays: null,
    });
    expect(html).toContain(EMPTY_BLOCK_LABEL);
    expect(html).not.toContain("realizadas");
  });

  it("entra na aba EVENTO abaixo da origem e o hook usa visit-study", () => {
    const report = readFileSync(new URL("./EventsReport.tsx", import.meta.url), "utf8");
    const hook = readFileSync(new URL("../../hooks/venue/queries/venueReportBlocks.ts", import.meta.url), "utf8");
    const adherence = report.indexOf("<ServiceAdherenceCard");
    const visits = report.indexOf("<VisitStudyCard");
    const origin = report.indexOf("<EventOriginCard");
    expect(visits).toBeGreaterThan(adherence);
    expect(visits).toBeLessThan(origin);
    expect(hook).toContain("'visit-study'");
  });
});
