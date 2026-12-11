import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PartnerLedgerData } from "@/types/partner";
import { PartnerLedgerView } from "./PartnerLedger";
import {
    acceptLedger,
    failPayment,
    formatCivilDate,
    formatCommissionCents,
    idleLedger,
    requestCorrection,
    requestPayment,
    todayCivilDate,
} from "./partner-ledger";

const due: PartnerLedgerData = {
    summary: {
        asOf: "2026-12-09T15:00:00.000Z",
        generated: "150000",
        generatedValid: "150000",
        void: "0",
        paid: "0",
        pending: "150000",
        review: "0",
    },
    items: [{
        commissionId: "c1",
        version: 1,
        status: "DUE",
        amount: "150000",
        movements: [],
    }],
    nextCursor: null,
};

const paid: PartnerLedgerData = {
    summary: { ...due.summary, paid: "150000", pending: "0" },
    items: [{
        commissionId: "c1",
        version: 2,
        status: "PAID",
        amount: "150000",
        movements: [
            {
                movementId: "b1",
                kind: "PAY",
                amount: "150000",
                effectiveDate: "2026-12-09",
                actorId: "gestor-1",
                createdAt: "2026-12-09T15:00:00.000Z",
                reversesId: null,
                reason: null,
            },
            {
                movementId: "r1",
                kind: "REVERSE",
                amount: "150000",
                effectiveDate: "2026-12-09",
                actorId: "gestor-2",
                createdAt: "2026-12-09T16:00:00.000Z",
                reversesId: "b1",
                reason: "Registro duplicado no controle externo",
            },
        ],
    }],
    nextCursor: null,
};

const view = {
    loading: false,
    canPay: true,
    canCorrect: true,
    status: "",
    from: "",
    to: "",
    reason: "",
    onStatus: () => undefined,
    onFrom: () => undefined,
    onTo: () => undefined,
    onReason: () => undefined,
    onConfirm: () => undefined,
    onCorrect: () => undefined,
    onNext: () => undefined,
};

describe("extrato do parceiro", () => {
    it("C28: duplo clique não envia de novo e o erro não antecipa o saldo", () => {
        const loaded = acceptLedger(idleLedger, due);
        const first = requestPayment(loaded, "chave-1");
        const second = requestPayment(first.state, "chave-2");
        expect(first.send).toBe(true);
        expect(first.key).toBe("chave-1");
        expect(second.send).toBe(false);
        const failed = failPayment(first.state);
        expect(failed.ledger?.summary.pending).toBe("150000");
        expect(failed.ledger?.summary.paid).toBe("0");
        expect(failed.payKey).toBe("chave-1");
        const retry = requestPayment(failed, "chave-3");
        expect(retry.send).toBe(true);
        expect(retry.key).toBe("chave-1");
    });

    it("C28: correção sem motivo não grava e o histórico guarda data e correção", () => {
        const confirmed = acceptLedger(idleLedger, paid);
        expect(confirmed.ledger?.summary.pending).toBe("0");
        expect(confirmed.ledger?.summary.paid).toBe("150000");
        const blocked = requestCorrection(confirmed, "   ", "chave-correcao");
        expect(blocked.send).toBe(false);
        expect(blocked.state.ledger).toEqual(confirmed.ledger);
        expect(blocked.state.reasonError).toBe("Informe o motivo da correção.");
        const html = renderToStaticMarkup(
            <PartnerLedgerView {...view} ui={blocked.state} reason="" />,
        );
        expect(html).toContain("role=\"alert\"");
        expect(html).toContain("Informe o motivo da correção.");
        expect(html).toContain("09/12/2026");
        expect(html).toContain("Correção");
        expect(html).toContain("Registro duplicado no controle externo");
        expect(html).toContain("R$ 1.500,00");
        expect(html).toContain("grid-cols-2");
        expect(html).toContain("md:grid-cols-3");
        expect(html).not.toContain("email");
        expect(html).not.toContain("whatsapp");
    });

    it("revisão bloqueia a confirmação", () => {
        const review: PartnerLedgerData = {
            ...due,
            summary: { ...due.summary, review: "150000", pending: "0" },
            items: [{ ...due.items[0], status: "REVIEW" }],
        };
        const html = renderToStaticMarkup(
            <PartnerLedgerView {...view} ui={acceptLedger(idleLedger, review)} />,
        );
        expect(html).toContain("Baixa bloqueada em revisão.");
        expect(html).not.toContain("Confirmar repasse");
        expect(formatCommissionCents("150000")).toBe("R$ 1.500,00");
        expect(formatCivilDate("2026-12-09")).toBe("09/12/2026");
        expect(todayCivilDate(new Date("2026-12-10T01:30:00.000Z"))).toBe("2026-12-09");
    });
});
