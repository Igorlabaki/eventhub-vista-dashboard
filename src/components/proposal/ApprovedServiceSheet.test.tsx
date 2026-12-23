import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApprovedServiceSheet } from "./ApprovedServiceSheet";
import type { Proposal } from "@/types/proposal";

function approved(proposalServices: Proposal["proposalServices"] | undefined): Proposal {
  return {
    approved: true,
    proposalServices,
    completeClientName: "Ana",
    startDate: new Date("2026-12-12T18:00:00Z"),
  } as unknown as Proposal;
}

describe("ApprovedServiceSheet", () => {
  it("não quebra quando o orçamento salvo ainda não trouxe os serviços", () => {
    expect(renderToStaticMarkup(<ApprovedServiceSheet proposal={approved(undefined)} />)).toBe("");
  });

  it("mostra o cardápio contratado da proposta comum, da opção e ignora o legado sem cópia", () => {
    const common = renderToStaticMarkup(<ApprovedServiceSheet proposal={approved([{
      id: "line-1", serviceId: "buffet", serviceName: "Buffet Essencial", pricingType: "PER_PERSON", quantity: 80,
      menu: [{ name: "Entradas", items: [{ name: "Mini quiche" }] }],
      service: { name: "Buffet atual", menu: [{ name: "Entradas", items: [{ name: "Croquete" }] }] },
    }] as Proposal["proposalServices"])} />);
    expect(common).toContain("Mini quiche");
    expect(common).not.toContain("Croquete");
    expect(common).toContain("Imprimir cardápios");

    const option = renderToStaticMarkup(<ApprovedServiceSheet proposal={approved([{
      id: "line-2", serviceId: "buffet", serviceName: "Buffet Essencial",
      menu: [{ name: "Entradas", items: [{ name: "Mini quiche de alho-poró" }] }],
    }] as Proposal["proposalServices"])} />);
    expect(option).toContain("Mini quiche de alho-poró");

    const legacy = renderToStaticMarkup(<ApprovedServiceSheet proposal={approved([{
      id: "line-3", serviceId: "buffet", serviceName: "Buffet Essencial", menu: null,
      service: { name: "Buffet atual", menu: [{ name: "Entradas", items: [{ name: "Croquete" }] }] },
    }] as Proposal["proposalServices"])} />);
    expect(legacy).toBe("");
  });
});
