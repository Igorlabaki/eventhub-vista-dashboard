import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { chosenServiceHours, explicitStayHours, sameDayEventHours, serviceHourFieldError } from "@/lib/event-duration";
import { DashboardServiceChoices, ServiceChoicesSkeleton } from "@/components/proposal/DashboardServiceChoices";
import { ProposalServiceMenu } from "@/components/proposal/ProposalServiceMenu";
import { ServiceAddOnsEditor } from "@/components/service/ServiceAddOnsEditor";
import type { ServiceAddOn, ServiceArtwork, ServiceMenu } from "@/types/service";
import { requiredServiceIds } from "@/lib/required-service-ids";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { ProposalOptionEditor } from "@/components/proposal/ProposalOptionEditor";
import { ProposalOptionEditorSkeleton } from "@/components/proposal/ProposalOptionEditorSkeleton";
import { proposalOptionsService } from "@/services/proposal-options.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useProposalStore } from "@/store/proposalStore";
import { FormLayout } from "@/components/ui/form-layout";
import { handleBackendError, handleBackendSuccess } from "@/lib/error-handler";
import { DashboardLayout } from "@/components/DashboardLayout";
import { EventCategory, ProposalType, TrafficSource } from "@/types/proposal";
import { EVENT_CATEGORY_MESSAGE, EVENT_CATEGORY_OPTIONS, eventCategoryForPayload } from "@/lib/event-category";
import { NumericFormat } from 'react-number-format';
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { Textarea } from "@/components/ui/textarea";
import { useServiceStore } from "@/store/serviceStore";
import { useVenueStore } from "@/store/venueStore";
import ProposalEditSkeleton from "@/components/proposal/ProposalEditSkeleton";
import { generateTimeOptions } from "@/components/proposal/forms/PerPersonProposalForm";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import AccessDenied from "@/components/accessDenied";
import { wallClockDateIso, wallClockTime } from "@/lib/wall-clock-datetime";
import { buildQuoteInput } from "@/lib/proposal-quote-input";
import { chosenServiceCourtesy, courtesyInputFromLines, wholeGuestNumber, withoutKey } from "@/lib/service-courtesy";
import { useProposalQuote } from "@/hooks/proposal/queries/quote";
import { useRentalChoices } from "@/hooks/venue/queries/rentalCategories";
import { RENTAL_UNIT_LABELS } from "@/services/rental-categories.service";
import { NegotiatedPriceField, negotiatedPriceCents } from "@/components/proposal/NegotiatedPriceField";
import { ExtraHourCourtesyField, extraHourCourtesyError } from "@/components/proposal/ExtraHourCourtesyField";
import { GuestExemptionField, HalfGuestField, guestSplitError, showsGuestSplit } from "@/components/proposal/GuestExemptionField";
import { usePriceConfirmation } from "@/components/proposal/ProposalPriceConfirmation";
import { ProposalQuoteSummary } from "@/components/proposal/ProposalQuoteSummary";
import { applyDiscount, formatDiscountPercent, parseDiscountInput } from "@/lib/proposal-discount";

const proposalTypes = [
  { value: ProposalType.EVENT, label: "Evento" },
  { value: ProposalType.OVERNIGHT, label: "Pernoite" },
  { value: ProposalType.PRODUCTION, label: "Produção" },
  { value: ProposalType.BARTER, label: "Troca" },
  { value: ProposalType.OTHER, label: "Outro" },
] as const;

const trafficSources = [
  { value: TrafficSource.AIRBNB, label: "Airbnb" },
  { value: TrafficSource.GOOGLE, label: "Google" },
  { value: TrafficSource.INSTAGRAM, label: "Instagram" },
  { value: TrafficSource.TIKTOK, label: "TikTok" },
  { value: TrafficSource.FACEBOOK, label: "Facebook" },
  { value: TrafficSource.FRIEND, label: "Indicação" },
  { value: TrafficSource.CHATGPT, label: "ChatGPT" },
  { value: TrafficSource.SELLER, label: "Vendedor" },
  { value: TrafficSource.OTHER, label: "Outro" },
] as const;

const editProposalSchema = (generalDetailsOnly: boolean) => z.object({
  proposalId: z.string(),
  data: z.object({
    completeClientName: z.string().min(1, "Nome do cliente é obrigatório"),
    completeCompanyName: z.string().optional(),
    email: z.string().trim().refine((value) => value === "" || z.string().email().safeParse(value).success, "E-mail inválido"),
    whatsapp: z.string().min(1, "WhatsApp é obrigatório"),
    guestNumber: z.string().min(generalDetailsOnly ? 0 : 1, "Número de convidados é obrigatório"),
    description: z.string(),
    knowsVenue: z.boolean(),
    type: z.nativeEnum(ProposalType),
    eventCategory: z.nativeEnum(EventCategory).optional(),
    trafficSource: z.nativeEnum(TrafficSource),
    totalAmountInput: z.string(),
    serviceIds: z.array(z.string()).default([]),
    date: z.string().min(generalDetailsOnly ? 0 : 1, "Data do evento é obrigatória"),
    checkoutDay: z.string(),
    startHour: z.string().min(generalDetailsOnly ? 0 : 1, "Horário de início é obrigatório"),
    endHour: z.string().min(generalDetailsOnly ? 0 : 1, "Horário de fim é obrigatório"),
  }).refine((data) => generalDetailsOnly || data.type !== ProposalType.EVENT || !!data.eventCategory, {
    message: EVENT_CATEGORY_MESSAGE,
    path: ["eventCategory"],
  }),
});

type EditProposalFormValues = z.infer<ReturnType<typeof editProposalSchema>>;

export default function ProposalEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { fetchProposalById, updateProposalPerPerson, currentProposal, isLoading } = useProposalStore();
  const { services, fetchServices, isLoading: isLoadingServices } = useServiceStore();
  const [serviceHoursInput, setServiceHoursInput] = useState<Record<string, string>>({});
  const [serviceHourErrors, setServiceHourErrors] = useState<Record<string, string>>({});
  const [serviceCourtesyInput, setServiceCourtesyInput] = useState<Record<string, string>>({});
  const [serviceMenus, setServiceMenus] = useState<Record<string, ServiceMenu>>({});
  const [addOnEdits, setAddOnEdits] = useState<Record<string, ServiceAddOn[]>>({});
  const [galleryEdits, setGalleryEdits] = useState<Record<string, ServiceArtwork[]>>({});
  const [artworkUploads, setArtworkUploads] = useState<Record<string, boolean>>({});
  const uploadingArtwork = Object.values(artworkUploads).some(Boolean);
  const [attendanceEdits, setAttendanceEdits] = useState<Record<string, { attended?: number; half: number }>>({});
  const [extraPrice, setExtraPrice] = useState<string | undefined>();
  const [servicePrices, setServicePrices] = useState<Record<string, string | undefined>>({});
  const [extraCourtesy, setExtraCourtesy] = useState("");
  const [guestExemption, setGuestExemption] = useState("");
  const [guestHalf, setGuestHalf] = useState("");
  const [discountInput, setDiscountInput] = useState("");
  const [discountTouched, setDiscountTouched] = useState(false);
  const { selectedVenue } = useVenueStore();
  const [showOptions, setShowOptions] = useState(() => new URLSearchParams(window.location.search).get("opcoes") === "1");
  const optionSet = currentProposal?.optionSet;
  const generalDetailsOnly = Boolean(optionSet?.publishedRevision || (optionSet?.draftOptionCount ?? 0) > 1);
  const rentalChoices = useRentalChoices(currentProposal?.venueId, false, currentProposal?.id === id);
  const [categoryOverride, setCategoryOverride] = useState<{ proposalId?: string; categoryId: string }>();
  const override = categoryOverride?.proposalId === id ? categoryOverride?.categoryId : undefined;
  const rentalCategoryId = override || currentProposal?.rentalCategoryId || undefined;
  const selectedCategory = rentalChoices.data?.find((category) => category.id === rentalCategoryId);
  const canChangeCategory = !optionSet?.publishedRevision && !currentProposal?.approved && !currentProposal?.paid &&
    !currentProposal?.termsAccepted && !(Number(currentProposal?.amountPaid) > 0);
  const savedStartDay = currentProposal?.startDate ? wallClockDateIso(currentProposal.startDate) : "";
  const savedEndDay = currentProposal?.endDate ? wallClockDateIso(currentProposal.endDate) : "";
  const isStay = selectedCategory?.stay ?? currentProposal?.rentalPricing?.stay ?? Boolean(
    (selectedVenue?.id === currentProposal?.venueId && selectedVenue?.hasOvernightStay) ||
    currentProposal?.type === ProposalType.OVERNIGHT ||
    (savedStartDay && savedEndDay > savedStartDay),
  );
  const form = useForm<EditProposalFormValues>({
    resolver: zodResolver(editProposalSchema(generalDetailsOnly)),
    defaultValues: {
      proposalId: id,
      data: {
        completeClientName: "",
        completeCompanyName: "",
        email: "",
        whatsapp: "",
        guestNumber: "",
        description: "",
        knowsVenue: false,
        type: ProposalType.EVENT,
        trafficSource: TrafficSource.OTHER,
        totalAmountInput: "",
        serviceIds: [],
        date: "",
        checkoutDay: "",
        startHour: "",
        endHour: "",
      },
    },
  });

  useEffect(() => {
    if (id && id.trim() !== '') {
      fetchProposalById(id);
    }
  }, [id, fetchProposalById]);

  useEffect(() => {
    if (currentProposal && currentProposal.id) {
      form.reset({
        proposalId: currentProposal.id,
        data: {
          completeClientName: currentProposal.completeClientName || "",
          completeCompanyName: currentProposal.completeCompanyName || "",
          email: currentProposal.email || "",
          whatsapp: currentProposal.whatsapp || "",
          guestNumber: currentProposal.guestNumber?.toString() || "",
          description: currentProposal.description || "",
          knowsVenue: currentProposal.knowsVenue || false,
          type: currentProposal.type || ProposalType.EVENT,
          eventCategory: currentProposal.eventCategory ?? undefined,
          trafficSource: currentProposal.trafficSource || TrafficSource.OTHER,
          totalAmountInput: currentProposal.totalAmount?.toString() || "",
          serviceIds: (currentProposal.proposalServices || []).map(service => service.serviceId),
          date: currentProposal.startDate ? wallClockDateIso(currentProposal.startDate) : '',
          checkoutDay: currentProposal.endDate ? wallClockDateIso(currentProposal.endDate) : "",
          startHour: currentProposal.startDate ? wallClockTime(currentProposal.startDate) : '',
          endHour: currentProposal.endDate ? wallClockTime(currentProposal.endDate) : '',
        },
      });
      const hours: Record<string, string> = {};
      for (const line of currentProposal.proposalServices || []) {
        const pricing = line.pricingType ?? line.service?.pricingType;
        if (pricing === "PER_HOUR" && Number.isInteger(line.quantity)) {
          hours[line.serviceId] = String(line.quantity);
        }
      }
      setServiceHoursInput(hours);
      setServiceHourErrors({});
      setServiceCourtesyInput(courtesyInputFromLines(currentProposal.proposalServices || []));
      setServiceMenus({});
      setAddOnEdits({});
      setGalleryEdits({});
      setAttendanceEdits({});
      setExtraPrice(currentProposal.extraHourPriceCents ? (currentProposal.extraHourPriceCents / 100).toFixed(2).replace(".", ",") : undefined);
      setServicePrices(Object.fromEntries((currentProposal.proposalServices ?? []).flatMap((line) =>
        line.negotiatedPrice && line.unitPrice ? [[line.serviceId, line.unitPrice.toFixed(2).replace(".", ",")]] : [])));
      setExtraCourtesy(currentProposal.extraHourCourtesyQuantity ? String(currentProposal.extraHourCourtesyQuantity) : "");
      setGuestExemption(currentProposal.exemptGuestCount ? String(currentProposal.exemptGuestCount) : "");
      setGuestHalf(currentProposal.halfGuestCount ? String(currentProposal.halfGuestCount) : "");
      const savedPercent = currentProposal.discountPercent ?? 0;
      setDiscountInput(savedPercent > 0 ? formatDiscountPercent(savedPercent) : "");
      setDiscountTouched(savedPercent > 0);
    }
  }, [currentProposal, form]);

  useEffect(() => {
    if (currentProposal?.venueId && currentProposal.venueId.trim() !== '') {
      fetchServices(currentProposal.venueId);
    }
  }, [currentProposal?.venueId, fetchServices]);

  const guestNumberValue = form.watch("data.guestNumber");
  const selectedServiceIds = form.watch("data.serviceIds");
  const serviceAddOns = Object.fromEntries(selectedServiceIds.flatMap((serviceId) => {
    const items = addOnEdits[serviceId] ?? currentProposal?.proposalServices?.find((line) => line.serviceId === serviceId)?.addOns;
    return items ? [[serviceId, items]] : [];
  }));
  const serviceAttendance = selectedServiceIds.flatMap((serviceId) => {
    const edit = attendanceEdits[serviceId];
    if (edit) return [{ serviceId, ...edit }];
    const saved = currentProposal?.proposalServices?.find((line) => line.serviceId === serviceId);
    return saved?.halfQuantity == null ? [] : [{
      serviceId,
      attended: saved.manualAttendance ? saved.quantity ?? undefined : undefined,
      half: saved.halfQuantity,
    }];
  });
  const dateValue = form.watch("data.date");
  const checkoutDayValue = form.watch("data.checkoutDay");
  const startHourValue = form.watch("data.startHour");
  const endHourValue = form.watch("data.endHour");
  const typeValue = form.watch("data.type");
  const totalAmountValue = form.watch("data.totalAmountInput");
  const isBarter = typeValue === ProposalType.BARTER;
  const pricingModel = selectedCategory?.unit ?? currentProposal?.rentalPricing?.unit ??
    (selectedVenue?.id === currentProposal?.venueId ? selectedVenue?.pricingModel : undefined);
  const canExemptGuests = showsGuestSplit(pricingModel, isBarter);
  const exemptGuestCount = canExemptGuests && guestExemption !== ""
    ? Number(guestExemption) : currentProposal?.exemptGuestCount ? 0 : undefined;
  const halfGuestCount = canExemptGuests && guestHalf !== ""
    ? Number(guestHalf) : currentProposal?.halfGuestCount ? 0 : undefined;
  const exemptionError = canExemptGuests && guestSplitError(guestExemption, guestHalf, wholeGuestNumber(guestNumberValue));
  const eventHours = isStay
    ? explicitStayHours(dateValue, checkoutDayValue, startHourValue, endHourValue)
    : sameDayEventHours(dateValue, startHourValue, endHourValue);
  const standardHours = rentalCategoryId && !selectedCategory?.usesCurrentPricing ? 0 : Number(selectedVenue?.standardEventDuration ?? 0);
  const canOfferExtraCourtesy = canExemptGuests && !isStay && standardHours > 0;
  const availableExtraHours = canOfferExtraCourtesy ? Math.max(0, (eventHours ?? 0) - standardHours) : 0;
  const extraHourCourtesyQuantity = canOfferExtraCourtesy && extraCourtesy !== "" ? Number(extraCourtesy) : undefined;
  const extraError = canOfferExtraCourtesy && extraHourCourtesyError(extraCourtesy, availableExtraHours);
  const extraHourPriceCents = extraPrice === undefined ? currentProposal?.extraHourPriceCents ? null : undefined : negotiatedPriceCents(extraPrice);
  const pricedServices = (services ?? []).filter((service) => !isBarter && selectedServiceIds.includes(service.id) && servicePrices[service.id] !== undefined);
  const serviceOverrides = pricedServices.flatMap((service) => {
    const unitPriceCents = negotiatedPriceCents(servicePrices[service.id] ?? "");
    const pricingType = service.pricingType ?? "FIXED";
    if (!unitPriceCents || (pricingType !== "FIXED" && pricingType !== "PER_HOUR" && pricingType !== "PER_PERSON")) return [];
    return [{ serviceId: service.id, pricingType, unitPriceCents } as const];
  });
  const negotiatedServicePrices = Object.keys(servicePrices).length > 0 ? serviceOverrides : undefined;
  const priceError = (extraPrice !== undefined && (extraHourPriceCents == null || availableExtraHours <= 0)) ||
    pricedServices.length !== serviceOverrides.length;
  const quoteInput = generalDetailsOnly || showOptions || exemptionError || extraError || priceError ? null : buildQuoteInput({
    extraHourPriceCents,
    negotiatedServicePrices,
    extraHourCourtesyQuantity: extraHourCourtesyQuantity ?? (availableExtraHours > 0 ? 0 : undefined),
    exemptGuestCount,
    halfGuestCount,
    venueId: currentProposal?.venueId || "",
    rentalCategoryId,
    date: dateValue,
    checkoutDay: isStay ? checkoutDayValue : undefined,
    startHour: startHourValue,
    endHour: endHourValue,
    guestNumber: guestNumberValue,
    type: typeValue,
    services: services ?? [],
    selectedServiceIds,
    serviceHoursInput,
    serviceCourtesyInput,
  });
  const { quote, isUpdating, error: quoteError } = useProposalQuote(isBarter || !quoteInput ? null : {
    ...quoteInput, serviceAttendance, serviceAddOns,
  });
  const extraQuotePending = Boolean(extraError || priceError || ((extraHourCourtesyQuantity !== undefined ||
    extraHourPriceCents !== undefined || negotiatedServicePrices?.length || Object.keys(attendanceEdits).length ||
    Object.keys(addOnEdits).length) && (isUpdating || !quote || quoteError)));
  const courtesy = chosenServiceCourtesy({
    services: services ?? [],
    selectedIds: selectedServiceIds,
    courtesyInput: serviceCourtesyInput,
    hoursInput: serviceHoursInput,
    guestNumber: wholeGuestNumber(guestNumberValue),
  });
  const discount = parseDiscountInput(discountInput);
  const discountedTotal = quote && quoteInput && !isBarter && !discount.error
    ? applyDiscount(quote.totalAmount, discount.percent).totalAmount
    : null;
  const savedTotal = currentProposal?.totalAmount;
  const manualOnly = handleBackendError(quoteError, "").message ===
    "Este espaço não calcula o orçamento sozinho. Informe o Total.";
  const manual = manualOnly || (!discountTouched && !!totalAmountValue && Number(totalAmountValue) !== savedTotal);
  const proposedTotal = manual ? Number(totalAmountValue) : discountedTotal;
  const needsQuote = !generalDetailsOnly && !isBarter;
  const priceUnavailable = needsQuote && (!quoteInput || isUpdating || Boolean(discount.error) ||
    (manualOnly ? !totalAmountValue : !quote || !!quoteError));
  const confirmation = usePriceConfirmation(currentProposal?.id,
    needsQuote && !priceUnavailable && savedTotal != null && proposedTotal != null
      ? { savedCents: Math.round(savedTotal * 100), proposedCents: Math.round(proposedTotal * 100), manual }
      : null);
  const priceBlocked = priceUnavailable || confirmation.pending;

  useEffect(() => {
    if (!discountTouched || discountedTotal === null) return;
    form.setValue("data.totalAmountInput", String(discountedTotal), { shouldDirty: true });
  }, [discountTouched, discountedTotal, form]);

  useEffect(() => {
    if (generalDetailsOnly) return;
    const guestNumber = parseInt(guestNumberValue || "0", 10);
    const required = requiredServiceIds(services ?? [], Number.isNaN(guestNumber) ? 0 : guestNumber);
    const current = form.getValues("data.serviceIds");
    const kept = current.filter((id) => !required.includes(id));
    const next = [...new Set([...required, ...kept])];
    if (next.length === current.length && next.every((id, index) => id === current[index])) return;
    form.setValue("data.serviceIds", next);
  }, [generalDetailsOnly, guestNumberValue, services, form]);

  useEffect(() => {
    setServiceHourErrors((current) => {
      const next = { ...current };
      for (const [id, raw] of Object.entries(serviceHoursInput)) {
        const message = serviceHourFieldError(raw, eventHours);
        if (message) next[id] = message;
        else delete next[id];
      }
      return next;
    });
  }, [serviceHoursInput, eventHours]);

  const onSubmit = async (data: EditProposalFormValues) => {
    const { date, checkoutDay, startHour, endHour } = data.data;
    const duration = isStay
      ? explicitStayHours(date, checkoutDay, startHour, endHour)
      : sameDayEventHours(date, startHour, endHour);
    if (isStay && duration === null) {
      form.setError("data.checkoutDay", {
        message: checkoutDay ? "Informe um checkout válido e posterior ao check-in." : "Informe a data de checkout.",
      });
      return;
    }
    const { serviceHours, errors: hourErrors } = chosenServiceHours(
      services ?? [],
      data.data.serviceIds,
      serviceHoursInput,
      duration,
    );
    if (Object.keys(hourErrors).length > 0) {
      setServiceHourErrors(hourErrors);
      return;
    }
    if (priceBlocked || Object.keys(courtesy.errors).length > 0 || uploadingArtwork) return;
    if ((!isBarter && discount.error) || exemptionError || extraQuotePending || (canExemptGuests && (exemptGuestCount !== undefined || halfGuestCount !== undefined) && (isUpdating || !quote || !!quoteError))) return;

    try {
      const response = await updateProposalPerPerson({
        proposalId: data.proposalId,
        expectedUpdatedAt: currentProposal?.updatedAt ? new Date(currentProposal.updatedAt).toISOString() : undefined,
        data: {
          completeClientName: data.data.completeClientName,
          completeCompanyName: data.data.completeCompanyName,
          ...(isStay ? { startDay: date, endDay: checkoutDay } : { date }),
          venueId: currentProposal?.venueId || '',
          ...(rentalCategoryId ? { rentalCategoryId } : {}),
          endHour: data.data.endHour,
          whatsapp: data.data.whatsapp,
          startHour: data.data.startHour,
          guestNumber: data.data.guestNumber,
          ...(exemptGuestCount !== undefined ? { exemptGuestCount } : {}),
          ...(halfGuestCount !== undefined ? { halfGuestCount } : {}),
          ...(extraHourPriceCents !== undefined ? { extraHourPriceCents } : {}),
          ...(negotiatedServicePrices !== undefined ? { negotiatedServicePrices } : {}),
          ...(extraHourCourtesyQuantity !== undefined || (currentProposal?.extraHourCourtesyQuantity && !canOfferExtraCourtesy) ? { extraHourCourtesyQuantity: extraHourCourtesyQuantity ?? 0 } : {}),
          description: data.data.description,
          knowsVenue: data.data.knowsVenue,
          email: data.data.email.trim() === "" ? null : data.data.email.trim(),
          totalAmountInput: manualOnly && confirmation.decision?.action === "keep"
            ? String(savedTotal) : data.data.totalAmountInput,
          ...(!manualOnly && confirmation.decision ? { priceDecision: confirmation.decision } : {}),
          discountPercent: isBarter ? 0 : discount.percent,
          serviceIds: data.data.serviceIds,
          serviceHours,
          ...(courtesy.serviceCourtesy.length > 0 ? { serviceCourtesy: courtesy.serviceCourtesy } : {}),
          ...(Object.keys(serviceMenus).length ? { serviceMenus: Object.fromEntries(Object.entries(serviceMenus).filter(([serviceId]) => data.data.serviceIds.includes(serviceId))) } : {}),
          ...(Object.keys(attendanceEdits).length ? { serviceAttendance } : {}),
          ...(Object.keys(addOnEdits).length ? { serviceAddOns } : {}),
          ...(Object.keys(galleryEdits).length ? { serviceGalleries: Object.fromEntries(Object.entries(galleryEdits).filter(([serviceId]) => data.data.serviceIds.includes(serviceId))) } : {}),
          type: data.data.type,
          eventCategory: eventCategoryForPayload(data.data.type, data.data.eventCategory),
          trafficSource: data.data.trafficSource,
        },
      });

      const { title, message } = handleBackendSuccess(response, "Orçamento atualizado com sucesso!");
      notifySuccess({
        title,
        description: message
      });
      
      // Recarregar a proposta para garantir que temos os dados mais atualizados
      navigate(`/proposal/${id}`)
    } catch (error: unknown) {
      notifyError(error, { fallback: "Erro ao atualizar orçamento. Tente novamente mais tarde." });
    }
  };

  const saveGeneralDetails = async ({ proposalId, data }: EditProposalFormValues) => {
    try {
      await proposalOptionsService.saveGeneralDetails(proposalId, {
        completeClientName: data.completeClientName,
        completeCompanyName: data.completeCompanyName,
        email: data.email.trim() || null,
        whatsapp: data.whatsapp,
        description: data.description,
        knowsVenue: data.knowsVenue,
        ...(override ? { rentalCategoryId: override } : {}),
        eventCategory: data.type === ProposalType.EVENT ? data.eventCategory : undefined,
        trafficSource: data.trafficSource,
      });
      notifySuccess({ title: "Orçamento atualizado", description: "Dados gerais salvos com sucesso." });
      navigate(`/proposal/${id}`);
    } catch (error) {
      notifyError(error, { fallback: "Não foi possível salvar os dados gerais." });
    }
  };

  return (
    <DashboardLayout title="Editar Orçamento">
      {!currentProposal || currentProposal.id !== id ? (
        showOptions ? <ProposalOptionEditorSkeleton /> : <ProposalEditSkeleton />
      ) : showOptions ? (
        <ProposalOptionEditor
          key={currentProposal.id}
          proposalId={currentProposal.id}
          venueId={currentProposal.venueId}
          pricingModel={pricingModel}
          type={currentProposal.type}
          rentalCategoryId={currentProposal.rentalCategoryId ?? undefined}
          standardHours={standardHours}
          services={services ?? []}
          onBack={() => { setShowOptions(false); void fetchProposalById(currentProposal.id); }}
        />
      ) : (
        <FormLayout
          form={form}
          footerActions={currentProposal.type !== ProposalType.BARTER && !currentProposal.approved && (
            <Button type="button" variant="outline" onClick={() => setShowOptions(true)}>
              {optionSet ? "Gerenciar opções" : "Montar opções"}
            </Button>
          )}
          onSubmit={generalDetailsOnly ? saveGeneralDetails : onSubmit}
          submitLabel="Atualizar"
          customSubmitButton={priceBlocked ? (
            <Button type="button" disabled className="bg-gray-200 px-6 font-semibold text-gray-600 disabled:opacity-100">Atualizar</Button>
          ) : undefined}
          isSubmitting={isLoading || priceBlocked || uploadingArtwork || (!generalDetailsOnly && Boolean(extraQuotePending || exemptionError ||
            (canExemptGuests && (exemptGuestCount !== undefined || halfGuestCount !== undefined) && (isUpdating || !quote || quoteError))))}
          isEditing={true}
        >
          <div className="space-y-6">
            {(rentalCategoryId || (rentalChoices.data?.length ?? 0) > 0) && (
              <label className="grid max-w-md gap-1.5 text-sm font-medium">Categoria de locação
                <select className="h-10 rounded-md border border-input bg-background px-3" value={rentalCategoryId ?? ""}
                  disabled={!canChangeCategory || !rentalChoices.data}
                  onChange={(event) => {
                    const chosen = rentalChoices.data?.find((category) => category.id === event.target.value);
                    if (!chosen) return;
                    setCategoryOverride({ proposalId: id, categoryId: chosen.id });
                    form.setValue("data.type", chosen.proposalType, { shouldDirty: true });
                    if (chosen.proposalType !== ProposalType.EVENT) form.setValue("data.eventCategory", undefined);
                    setExtraPrice(undefined);
                    setExtraCourtesy("");
                    form.setValue("data.totalAmountInput", "", { shouldDirty: true });
                  }}>
                  {!rentalCategoryId && <option value="">Preço atual do espaço</option>}
                  {rentalCategoryId && !selectedCategory && <option value={rentalCategoryId}>{currentProposal.rentalPricing?.name ?? "Categoria arquivada"}</option>}
                  {rentalChoices.data?.map((category) => <option key={category.id} value={category.id}>{category.name} · {RENTAL_UNIT_LABELS[category.unit]}</option>)}
                </select>
              </label>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="data.completeClientName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome</FormLabel>
                    <FormControl>
                      <Input placeholder="Nome completo do cliente" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="data.completeCompanyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome da Empresa</FormLabel>
                    <FormControl>
                      <Input placeholder="Nome da empresa (opcional)" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="data.email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>E-mail (opcional)</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="email@cliente.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="data.whatsapp"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>WhatsApp</FormLabel>
                    <FormControl>
                      <PhoneInput
                        country={"br"}
                        value={field.value}
                        onChange={field.onChange}
                        inputClass="w-full"
                        placeholder="Digite o número"
                        enableSearch={true}
                        containerClass="w-full"
                        inputStyle={{ width: "100%" }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {!generalDetailsOnly && <>
              <div className={isStay ? "grid grid-cols-1 gap-4 md:grid-cols-2" : "grid grid-cols-1 gap-4 md:grid-cols-3"}>
                <FormField
                  control={form.control}
                  name="data.date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{isStay ? "Data de check-in" : "Data do evento"}</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="data.startHour"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{isStay ? "Horário de check-in" : "Horário Início"}</FormLabel>
                      <FormControl>
                        {isStay ? <Input type="time" {...field} /> : <Select
                          value={field.value}
                          onValueChange={(value) => {
                            field.onChange(value);
                            // Calcular horário de fim automaticamente baseado na duração padrão
                            if (value && selectedVenue?.standardEventDuration) {
                              const [hours, minutes] = value.split(":").map(Number);
                              const endHours = hours + selectedVenue.standardEventDuration;
                              const endTime = `${endHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
                              form.setValue('data.endHour', endTime);
                            }
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione o horário" />
                          </SelectTrigger>
                          <SelectContent>
                            {generateTimeOptions().map((time) => (
                              <SelectItem key={time} value={time}>
                                {time}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>}
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {isStay && (
                  <FormField
                    control={form.control}
                    name="data.checkoutDay"
                    render={({ field, fieldState }) => (
                      <FormItem>
                        <FormLabel>Data de checkout</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                        {!fieldState.error && dateValue && eventHours === null && (
                          <p className="text-sm font-medium text-destructive">
                            {field.value ? "Informe um checkout válido e posterior ao check-in." : "Informe a data de checkout."}
                          </p>
                        )}
                      </FormItem>
                    )}
                  />
                )}
                <FormField
                  control={form.control}
                  name="data.endHour"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{isStay ? "Horário de checkout" : "Horário Fim"}</FormLabel>
                      <FormControl>
                        {isStay ? <Input type="time" {...field} /> : <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione o horário" />
                          </SelectTrigger>
                          <SelectContent>
                            {generateTimeOptions().map((time) => (
                              <SelectItem key={time} value={time}>
                                {time}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>}
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="data.guestNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Convidados</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="Ex: 100" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {canExemptGuests && (
                  <>
                    <GuestExemptionField value={guestExemption} guests={wholeGuestNumber(guestNumberValue)} half={Number(guestHalf) || 0} onChange={setGuestExemption} />
                    <HalfGuestField value={guestHalf} exempt={guestExemption} guests={wholeGuestNumber(guestNumberValue)} onChange={setGuestHalf} />
                  </>
                )}
                <FormField
                  control={form.control}
                  name="data.totalAmountInput"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Total</FormLabel>
                      <FormControl>
                        <NumericFormat
                          value={field.value}
                          valueIsNumericString
                          onValueChange={(values, sourceInfo) => {
                            field.onChange(values.value);
                            if (sourceInfo.source === "event") {
                              setDiscountInput("");
                              setDiscountTouched(false);
                            }
                          }}
                          thousandSeparator="."
                          decimalSeparator=","
                          prefix="R$ "
                          decimalScale={2}
                          fixedDecimalScale
                          placeholder="R$ 0,00"
                          customInput={Input}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </>}

            <FormField
              control={form.control}
              name="data.description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descricao:</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Descreva os detalhes do evento" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="data.knowsVenue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Já conhece o espaço?</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value === true ? "sim" : "nao"}
                      onValueChange={v => field.onChange(v === "sim")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sim">Sim</SelectItem>
                        <SelectItem value="nao">Não</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {!generalDetailsOnly && !rentalCategoryId && <>
              <FormField
                control={form.control}
                name="data.type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo do aluguel:</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          field.onChange(value);
                          if (value !== ProposalType.EVENT) form.setValue("data.eventCategory", undefined);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                        <SelectContent>
                          {proposalTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </>}

            {typeValue === ProposalType.EVENT && (
              <FormField
                control={form.control}
                name="data.eventCategory"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoria do evento:</FormLabel>
                    <FormControl>
                      <Select value={field.value ?? ""} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                        <SelectContent>
                          {EVENT_CATEGORY_OPTIONS.map((category) => (
                            <SelectItem key={category.value} value={category.value}>{category.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {!generalDetailsOnly && <>
              <div>
                <FormLabel>Serviços</FormLabel>
                {isLoadingServices ? (
                  <ServiceChoicesSkeleton />
                ) : (
                  <DashboardServiceChoices
                    services={services || []}
                    guestNumber={parseInt(guestNumberValue || "0", 10) || 0}
                    selectedIds={selectedServiceIds}
                    hoursInput={serviceHoursInput}
                    hourErrors={serviceHourErrors}
                    priceInputs={servicePrices}
                    onPriceChange={isBarter ? undefined : (id, value) => {
                    setServicePrices((current) => ({ ...current, [id]: value }));
                    form.setValue("data.totalAmountInput", "", { shouldDirty: true });
                    }}
                    courtesyInput={serviceCourtesyInput}
                    courtesyErrors={courtesy.errors}
                    onToggle={(serviceId, checked) => {
                      const current = form.getValues("data.serviceIds");
                      if (checked) {
                        form.setValue("data.serviceIds", [...current, serviceId]);
                        if (!currentProposal.proposalServices?.some((line) => line.serviceId === serviceId) && !isBarter) {
                          const catalog = services?.find((service) => service.id === serviceId);
                          setServiceMenus((edits) => ({ ...edits, [serviceId]: catalog?.menu ?? [] }));
                          setGalleryEdits((edits) => ({ ...edits, [serviceId]: catalog?.gallery ?? [] }));
                        }
                        return;
                      }
                      form.setValue("data.serviceIds", current.filter((id) => id !== serviceId));
                      setServiceHoursInput((currentHours) => {
                        const next = { ...currentHours };
                        delete next[serviceId];
                        return next;
                      });
                      setServiceHourErrors((currentErrors) => {
                        const next = { ...currentErrors };
                        delete next[serviceId];
                        return next;
                      });
                      setServiceCourtesyInput((currentCourtesy) => withoutKey(currentCourtesy, serviceId));
                      setServiceMenus((edits) => withoutKey(edits, serviceId));
                      setGalleryEdits((edits) => withoutKey(edits, serviceId));
                      setAttendanceEdits((edits) => withoutKey(edits, serviceId));
                      setAddOnEdits((edits) => withoutKey(edits, serviceId));
                    }}
                    onHoursChange={(serviceId, value) => {
                      setServiceHoursInput((currentHours) => ({ ...currentHours, [serviceId]: value }));
                    }}
                    onCourtesyChange={(serviceId, value) => {
                      setServiceCourtesyInput((currentCourtesy) => ({ ...currentCourtesy, [serviceId]: value }));
                    }}
                  />
                )}
              </div>

              {!isBarter && !currentProposal.approved && !currentProposal.termsAccepted && !currentProposal.paid &&
                (services ?? []).filter((service) => selectedServiceIds.includes(service.id)).map((service) => {
                  const saved = currentProposal.proposalServices?.find((line) => line.serviceId === service.id);
                  const attendance = serviceAttendance.find((entry) => entry.serviceId === service.id);
                  return <article key={service.id} className="space-y-3 rounded-lg border p-3">
                    <h4 className="text-sm font-semibold">{service.name}</h4>
                    <ProposalServiceMenu serviceName={service.name} venueId={currentProposal.venueId} proposalId={currentProposal.id}
                        value={{ menu: serviceMenus[service.id] ?? saved?.menu ?? service.menu ?? [],
                          gallery: galleryEdits[service.id] ?? saved?.gallery ?? service.gallery ?? [] }}
                        catalog={{ menu: service.menu ?? [], gallery: service.gallery ?? [] }}
                        onApply={({ menu, gallery }) => {
                          setServiceMenus((current) => ({ ...current, [service.id]: menu }));
                          setGalleryEdits((current) => ({ ...current, [service.id]: gallery }));
                        }}
                        onBusy={(active) => setArtworkUploads((current) => ({ ...current, [service.id]: active }))} />
                    <details>
                      <summary className="cursor-pointer text-sm text-muted-foreground">Atendimento e adicionais</summary>
                    <div className="mt-3 space-y-3">
                      {service.pricingType === "PER_PERSON" && <div className="grid gap-2 sm:grid-cols-2">
                        <label>Pessoas atendidas
                          <Input type="number" min={0} max={Number(guestNumberValue)} placeholder={guestNumberValue}
                            value={attendance?.attended ?? ""} onChange={(event) => setAttendanceEdits((current) => ({
                              ...current,
                              [service.id]: { attended: event.target.value === "" ? undefined : Number(event.target.value), half: attendance?.half ?? 0 },
                            }))} />
                        </label>
                        <label>Meias
                          <Input type="number" min={0} max={attendance?.attended ?? Number(guestNumberValue)}
                            value={attendance?.half ?? 0} onChange={(event) => setAttendanceEdits((current) => ({
                              ...current, [service.id]: { attended: attendance?.attended, half: Number(event.target.value) },
                            }))} />
                        </label>
                      </div>}
                      <ServiceAddOnsEditor guestCount={Number(guestNumberValue)}
                        value={serviceAddOns[service.id] ?? []}
                        onChange={(items) => setAddOnEdits((current) => ({ ...current, [service.id]: items }))} />
                    </div>
                    </details>
                  </article>;
                })}

              <ProposalQuoteSummary
                hasInput={!!quoteInput}
                isBarter={isBarter}
                quote={quote}
                isUpdating={isUpdating}
                error={quoteError}
                extraHourControls={(extraPrice !== undefined || (canOfferExtraCourtesy && (availableExtraHours > 0 || extraCourtesy !== ""))) ? (
                  <>
                    {(availableExtraHours > 0 || extraPrice !== undefined) && (
                      <NegotiatedPriceField item="Hora extra" value={extraPrice}
                        reference={quote?.automaticExtraHourPrice == null ? undefined : `${quote.automaticExtraHourPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/h`}
                        onChange={(value) => {
                          setExtraPrice(value);
                          form.setValue("data.totalAmountInput", "", { shouldDirty: true });
                        }} />
                    )}
                    {extraPrice !== undefined && availableExtraHours <= 0 && (
                      <p className="text-sm text-destructive">O período atual não tem horas extras. Restaure o preço da tabela para continuar.</p>
                    )}
                    {canOfferExtraCourtesy && (availableExtraHours > 0 || extraCourtesy !== "") && (
                  <ExtraHourCourtesyField value={extraCourtesy} available={availableExtraHours} onChange={(value) => {
                    setExtraCourtesy(value || "0");
                    form.setValue("data.totalAmountInput", "", { shouldDirty: true });
                  }} />
                    )}
                  </>
                ) : null}
                priceConfirmation={confirmation.prompt}
                discountInput={discountInput}
                onDiscountChange={(value) => {
                  setDiscountInput(value);
                  setDiscountTouched(true);
                }}
              />
            </>}

            <FormField
              control={form.control}
              name="data.trafficSource"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Onde nos achou?</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {trafficSources.map((source) => (
                          <SelectItem key={source.value} value={source.value}>{source.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </FormLayout>
      )}
    </DashboardLayout>
  );
}
