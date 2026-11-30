export type ParsedAmount = { amount?: number; invalid: boolean };

export function parseAmountInput(raw: string): ParsedAmount {
  const trimmed = raw.trim();
  if (!trimmed) return { invalid: false };
  if (trimmed.includes("-")) return { invalid: true };
  const sanitized = trimmed.replace(/[^\d,.]/g, "");
  if (!sanitized) return { invalid: true };
  const normalized = sanitized.includes(",")
    ? sanitized.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(sanitized)
      ? sanitized.replace(/\./g, "")
      : sanitized;
  if (!/^\d+(\.\d+)?$/.test(normalized)) return { invalid: true };
  const amount = Number(normalized);
  if (!Number.isFinite(amount)) return { invalid: true };
  return { amount, invalid: false };
}

export function formatAmountInput(amount: number): string {
  return amount.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function maskAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits || Number(digits) === 0) return "";
  const amount = Number(digits) / 100;
  return amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function amountRangeCommit(minRaw: string, maxRaw: string): {
  minAmount?: number;
  maxAmount?: number;
  error: string | null;
} {
  const min = parseAmountInput(minRaw);
  const max = parseAmountInput(maxRaw);
  if (min.invalid || max.invalid) return { error: "Informe um valor válido." };
  if (min.amount !== undefined && max.amount !== undefined && min.amount > max.amount) {
    return { error: "O mínimo está acima do máximo." };
  }
  return { minAmount: min.amount, maxAmount: max.amount, error: null };
}
