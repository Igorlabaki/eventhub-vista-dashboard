import {
    PartnerLedgerData,
    PartnerLedgerItem,
    PartnerLedgerMovement,
} from "@/types/partner";

export function formatCommissionCents(cents: string): string {
    const negative = cents.startsWith("-");
    const digits = (negative ? cents.slice(1) : cents).replace(/\D/g, "");
    if (!digits) return cents;
    const padded = digits.padStart(3, "0");
    const whole = padded.slice(0, -2).replace(/^0+(?=\d)/, "");
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `${negative ? "-" : ""}R$ ${grouped},${padded.slice(-2)}`;
}

export function formatCivilDate(value: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return value;
    return `${match[3]}/${match[2]}/${match[1]}`;
}

export function todayCivilDate(now = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(now);
}

export interface LedgerUi {
    ledger: PartnerLedgerData | null;
    inFlight: boolean;
    payKey: string | null;
    correctKey: string | null;
    error: string | null;
    reasonError: string | null;
}

export const idleLedger: LedgerUi = {
    ledger: null,
    inFlight: false,
    payKey: null,
    correctKey: null,
    error: null,
    reasonError: null,
};

export function requestPayment(state: LedgerUi, key: string): { state: LedgerUi; send: boolean; key: string } {
    if (state.inFlight) return { state, send: false, key: state.payKey ?? key };
    const payKey = state.payKey ?? key;
    return {
        state: { ...state, inFlight: true, payKey, error: null },
        send: true,
        key: payKey,
    };
}

export function failPayment(state: LedgerUi): LedgerUi {
    return {
        ...state,
        inFlight: false,
        error: "Não foi possível confirmar o repasse. O saldo não mudou.",
    };
}

export function requestCorrection(
    state: LedgerUi,
    reason: string,
    key: string,
): { state: LedgerUi; send: boolean; key: string } {
    if (!reason.trim()) {
        return {
            state: { ...state, reasonError: "Informe o motivo da correção." },
            send: false,
            key: "",
        };
    }
    if (state.inFlight) return { state, send: false, key: state.correctKey ?? key };
    const correctKey = state.correctKey ?? key;
    return {
        state: { ...state, inFlight: true, correctKey, reasonError: null, error: null },
        send: true,
        key: correctKey,
    };
}

export function failCorrection(state: LedgerUi): LedgerUi {
    return { ...state, inFlight: false, error: "Não foi possível registrar a correção. O saldo não mudou." };
}

export function acceptLedger(state: LedgerUi, ledger: PartnerLedgerData): LedgerUi {
    return {
        ...state,
        ledger,
        inFlight: false,
        payKey: null,
        correctKey: null,
        error: null,
        reasonError: null,
    };
}

export function openPayTarget(item: PartnerLedgerItem): boolean {
    return item.status === "DUE";
}

export function reversiblePayment(item: PartnerLedgerItem): PartnerLedgerMovement | null {
    const reversed = new Set(item.movements.map((line) => line.reversesId).filter(Boolean));
    const payment = [...item.movements].reverse().find((line) => line.kind === "PAY" && !reversed.has(line.movementId));
    if (!payment) return null;
    if (item.status !== "PAID" && item.status !== "REVIEW") return null;
    return payment;
}
