import { chosenServiceHours, explicitStayHours, sameDayEventHours } from "@/lib/event-duration";
import { chosenServiceCourtesy } from "@/lib/service-courtesy";
import { ProposalQuoteInput, ProposalType } from "@/types/proposal";

type QuoteFormValues = {
    venueId: string;
    date?: string | null;
    checkoutDay?: string;
    startHour?: string | null;
    endHour?: string | null;
    guestNumber?: string | null;
    type: ProposalType;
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
        ...(checkoutDay === undefined ? { date } : { startDay: date, endDay: checkoutDay }),
        startHour,
        endHour,
        guestNumber,
        serviceIds: values.selectedServiceIds,
        serviceHours,
        ...(courtesy.serviceCourtesy.length > 0 ? { serviceCourtesy: courtesy.serviceCourtesy } : {}),
        type: values.type,
    };
}
