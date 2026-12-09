import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApprovedServiceSheet } from "./ApprovedServiceSheet";
import type { Proposal } from "@/types/proposal";

describe("ApprovedServiceSheet", () => {
  it("não quebra quando o orçamento salvo ainda não trouxe os serviços", () => {
    const proposal = {
      approved: true,
      proposalServices: undefined,
      completeClientName: "Ana",
      startDate: new Date("2026-12-12T18:00:00Z"),
    } as unknown as Proposal;

    expect(renderToStaticMarkup(<ApprovedServiceSheet proposal={proposal} />)).toBe("");
  });
});
