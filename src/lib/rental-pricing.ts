import { RENTAL_UNIT_LABELS } from "@/services/rental-categories.service";
import type { RentalPricing } from "@/types/proposal";

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const quantityFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

function chargedUnits(price: RentalPricing): number {
  return price.unit === "PER_HOUR" ? price.quantity / 60 : price.quantity;
}

function multiplicationCloses(units: number, unitCents: number, subtotalCents: number): boolean {
  return Number.isFinite(units) && units > 0 && Number.isInteger(unitCents)
    && Math.round(units * unitCents) === subtotalCents;
}

function formatMultiplication(units: number, unitCents: number, price: RentalPricing): string {
  const hours = price.unit === "PER_HOUR" ? " h" : "";
  return `${quantityFormat.format(units)}${hours} × ${currency.format(unitCents / 100)} ${RENTAL_UNIT_LABELS[price.unit]}`;
}

export function rentalPriceLabel(price: RentalPricing) {
  if (price.negotiated) return "Locação negociada";
  if (price.rateCents === null) return price.name;

  const units = chargedUnits(price);
  if (!Number.isFinite(units) || units <= 0 || !Number.isFinite(price.subtotalCents)) return price.name;

  const appliedCents = Math.round(price.subtotalCents / units);
  if (multiplicationCloses(units, appliedCents, price.subtotalCents)) {
    return formatMultiplication(units, appliedCents, price);
  }
  if (multiplicationCloses(units, price.rateCents, price.subtotalCents)) {
    return formatMultiplication(units, price.rateCents, price);
  }
  return price.name;
}

export function usesGuestPricing(price?: RentalPricing | null) {
  return !price || ["PER_PERSON", "PER_PERSON_DAY", "PER_PERSON_HOUR"].includes(price.unit);
}
