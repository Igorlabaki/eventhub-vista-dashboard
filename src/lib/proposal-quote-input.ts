import { chosenServiceHours, explicitStayHours, sameDayEventHours } from "@/lib/event-duration";
import { chosenServiceCourtesy } from "@/lib/service-courtesy";
import { NegotiatedServicePrice, ProposalQuoteInput, ProposalType } from "@/types/proposal";

type QuoteFormValues = {
    venueId: string;
    rentalCategoryId?: string;
    date?: string | null;
    checkoutDay?: string;
    startHour?: string | null;
    endHour?: string | null;
    guestNumber?: string | null;
    type: ProposalType;
    exemptGuestCount?: number;
    halfGuestCount?: number;
    extraHourCourtesyQuantity?: number;
    extraHourPriceCents?: number | null;
    negotiatedServicePrices?: NegotiatedServicePrice[];
    services: { id: string; pricingType?: string | null }[];
    selectedServiceIds: string[];
    serviceHoursInput: Record<string, string>;
    serviceCourtesyInput?: Record<string, string>;
};

export function buildQuoteInput(values: QuoteFormValues): ProposalQuoteInput | null {
    const { venueId, date, checkoutDay, startHour, endHour } = values;
    if (!venueId || !date || !startHour || !endHour) return null;

    const eventHours = checkoutDay === undefined
        ? sameDayEventHours(date, startHour, endHour)
        : explicitStayHours(date, checkoutDay, startHour, endHour);
    if (eventHours == null) return null;

    const guestNumber = Number(values.guestNumber);
    if (!Number.isInteger(guestNumber) || guestNumber < 1) return null;

    const { serviceHours, errors } = chosenServiceHours(
        values.services,
        values.selectedServiceIds,
        values.serviceHoursInput,
        eventHours,
    );
    if (Object.keys(errors).length > 0) return null;

    const courtesy = chosenServiceCourtesy({
        services: values.services,
        selectedIds: values.selectedServiceIds,
        courtesyInput: values.serviceCourtesyInput ?? {},
        hoursInput: values.serviceHoursInput,
        guestNumber,
    });
    if (Object.keys(courtesy.errors).length > 0) return null;

    return {
        venueId,
        ...(values.rentalCategoryId ? { rentalCategoryId: values.rentalCategoryId } : {}),
        ...(checkoutDay === undefined ? { date } : { startDay: date, endDay: checkoutDay }),
        startHour,
        endHour,
        guestNumber,
        ...(values.extraHourPriceCents !== undefined ? { extraHourPriceCents: values.extraHourPriceCents } : {}),
        ...(values.negotiatedServicePrices !== undefined ? { negotiatedServicePrices: values.negotiatedServicePrices } : {}),
        ...(values.extraHourCourtesyQuantity !== undefined ? { extraHourCourtesyQuantity: values.extraHourCourtesyQuantity } : {}),
        ...(values.exemptGuestCount !== undefined ? { exemptGuestCount: values.exemptGuestCount } : {}),
        ...(values.halfGuestCount !== undefined ? { halfGuestCount: values.halfGuestCount } : {}),
        serviceIds: values.selectedServiceIds,
        serviceHours,
        ...(courtesy.serviceCourtesy.length > 0 ? { serviceCourtesy: courtesy.serviceCourtesy } : {}),
        type: values.type,
    };
}
