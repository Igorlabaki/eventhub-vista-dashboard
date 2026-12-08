import { RENTAL_UNIT_LABELS } from "@/services/rental-categories.service";
import type { RentalPricing } from "@/types/proposal";

export function rentalPriceLabel(price: RentalPricing) {
  if (price.negotiated || price.rateCents === null) return price.negotiated ? "Locação negociada" : price.name;
  const amount = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(price.rateCents / 100);
  const quantity = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(
    price.unit === "PER_HOUR" ? price.quantity / 60 : price.quantity,
  );
  return `${quantity}${price.unit === "PER_HOUR" ? " h" : ""} × ${amount} ${RENTAL_UNIT_LABELS[price.unit]}`;
}

export function usesGuestPricing(price?: RentalPricing | null) {
  return !price || ["PER_PERSON", "PER_PERSON_DAY", "PER_PERSON_HOUR"].includes(price.unit);
}
