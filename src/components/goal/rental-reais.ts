const reaisFormat = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function centsToReaisLabel(cents: number): string {
  return reaisFormat.format(cents / 100);
}

export function reaisTextToCents(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, "").replace(/^R\$/, "");
  if (!trimmed) return null;
  const numeric = trimmed.includes(",")
    ? trimmed.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(trimmed)
      ? trimmed.replace(/\./g, "")
      : trimmed;
  const amount = Number(numeric);
  if (!Number.isFinite(amount)) return null;
  return Math.round(amount * 100);
}
