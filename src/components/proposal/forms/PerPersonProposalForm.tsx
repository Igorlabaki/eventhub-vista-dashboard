import { chosenServiceHours, sameDayEventHours, serviceHourFieldError } from "@/lib/event-duration";
import { DashboardServiceChoices } from "@/components/proposal/DashboardServiceChoices";
import { requiredServiceIds } from "@/lib/required-service-ids";
import { perPersonLabel } from "@/lib/per-person-amount";
import { buildQuoteInput } from "@/lib/proposal-quote-input";
import { chosenServiceCourtesy, wholeGuestNumber, withoutKey } from "@/lib/service-courtesy";
import { useProposalQuote } from "@/hooks/proposal/queries/quote";
import { NegotiatedPriceField, negotiatedPriceCents } from "@/components/proposal/NegotiatedPriceField";
import { ExtraHourCourtesyField, extraHourCourtesyError } from "@/components/proposal/ExtraHourCourtesyField";
import { GuestExemptionField, HalfGuestField, guestSplitError, showsGuestSplit } from "@/components/proposal/GuestExemptionField";
import { ProposalQuoteSummary } from "@/components/proposal/ProposalQuoteSummary";
import { applyDiscount, parseDiscountInput } from "@/lib/proposal-discount";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { FormLayout } from "@/components/ui/form-layout";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProposalStore } from "@/store/proposalStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { EventCategory, ProposalType, TrafficSource } from "@/types/proposal";
import { PROPOSAL_TYPE_OPTIONS, TRAFFIC_SOURCE_OPTIONS } from "./constants";
import { EVENT_CATEGORY_MESSAGE, EVENT_CATEGORY_OPTIONS, eventCategoryForPayload } from "@/lib/event-category";
import { useServiceStore } from "@/store/serviceStore";
import { useVenueStore } from "@/store/venueStore";
import { useEffect, useRef, useState } from "react";
import { NumericFormat } from 'react-number-format';
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { CreateProposalPerPersonDTO } from "@/types/proposal";
import { useToast } from "@/hooks/use-toast";
import { handleBackendError, handleBackendSuccess } from "@/lib/error-handler";
import { formatWhatsapp } from "@/lib/whatsapp-mask";
import { showSuccessToast } from "@/components/ui/success-toast";
import { PrintImport, applyReviewPatch } from "@/components/proposal/PrintImport";
import type { FormSnapshot } from "@/lib/print-ocr/review-print";

// Função para gerar opções de horário (hora cheia e meia hora)
export function generateTimeOptions() {
  const options = [];
  for (let hour = 0; hour <= 23; hour++) {
    const hourStr = hour.toString().padStart(2, '0');
    options.push(`${hourStr}:00`);
    options.push(`${hourStr}:30`);
  }
  return options;
}

// Schema base que será usado para criar o schema dinâmico
const baseFormSchema = z.object({
  completeClientName: z.string().min(1, "Nome do cliente é obrigatório"),
  completeCompanyName: z.string().optional(),
  date: z.string().min(1, "Data do evento é obrigatória"),
  startHour: z.string().min(1, "Horário de início é obrigatório"),
  endHour: z.string().min(1, "Horário de término é obrigatório"),
  guestNumber: z.string().min(1, "Número de convidados é obrigatório"),
  email: z.string().trim().refine((value) => value === "" || z.string().email().safeParse(value).success, "E-mail inválido"),
  whatsapp: z.string()
    .min(10, "WhatsApp é obrigatório")
    .refine((val) => {
      const onlyNumbers = val.replace(/\D/g, "");
      // Deve ter entre 10 e 13 dígitos (Brasil)
      if (onlyNumbers.length < 10 || onlyNumbers.length > 13) return false;
      // Não pode ser sequência repetida (ex: 99999999999, 11111111111)
      if (/^(\d)\1{7,}$/.test(onlyNumbers)) return false;
      // Não pode começar com 0
      if (/^0/.test(onlyNumbers)) return false;
      // Não pode ser só DDD (ex: 11999999999 é válido, 1199999999 é inválido)
      return true;
    }, {
      message: "Número de WhatsApp inválido",
    }),
  description: z.string(),
  knowsVenue: z.boolean(),
  type: z.nativeEnum(ProposalType),
  eventCategory: z.nativeEnum(EventCategory).optional(),
  trafficSource: z.nativeEnum(TrafficSource),
  totalAmountInput: z.string().optional(),
});

type FormValues = z.infer<typeof baseFormSchema>;

import type { RentalChoice } from "@/services/rental-categories.service";

interface PerPersonProposalFormProps {
  venueId: string;
  category?: RentalChoice;
  onBack: () => void;
}


export function PerPersonProposalForm({
  venueId,
  category,
  onBack,
}: PerPersonProposalFormProps) {
  const { createProposalPerPerson } = useProposalStore();
  const { services, fetchServices, isLoading: isLoadingServices } = useServiceStore();
  const { selectedVenue } = useVenueStore();
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [serviceHoursInput, setServiceHoursInput] = useState<Record<string, string>>({});
  const [serviceHourErrors, setServiceHourErrors] = useState<Record<string, string>>({});
  const [serviceCourtesyInput, setServiceCourtesyInput] = useState<Record<string, string>>({});
  const [extraPrice, setExtraPrice] = useState<string | undefined>();
  const [servicePrices, setServicePrices] = useState<Record<string, string | undefined>>({});
  const [extraCourtesy, setExtraCourtesy] = useState("");
  const [guestExemption, setGuestExemption] = useState("");
  const [guestHalf, setGuestHalf] = useState("");
  const [discountInput, setDiscountInput] = useState("");
  const [discountTouched, setDiscountTouched] = useState(false);
  const { toast } = useToast();

  // Criar schema dinâmico baseado no selectedVenue
  const createFormSchema = () => {
    return baseFormSchema
      .refine((data) => {
        if (!selectedVenue?.maxGuest) return true;
        const guestNumber = parseInt(data.guestNumber);
        return guestNumber <= selectedVenue.maxGuest;
      }, {
        message: `Número máximo de convidados permitido é ${selectedVenue?.maxGuest || 0}`,
        path: ["guestNumber"],
      })
      .refine((data) => {
        if (!data.startHour || !data.endHour) return true;
        
        const startMinutes = parseInt(data.startHour.split(':')[0]) * 60 + parseInt(data.startHour.split(':')[1]);
        const endMinutes = parseInt(data.endHour.split(':')[0]) * 60 + parseInt(data.endHour.split(':')[1]);
        
        return endMinutes > startMinutes;
      }, {
        message: "O horário de fim deve ser posterior ao horário de início",
        path: ["endHour"],
      })
      .refine((data) => data.type !== ProposalType.EVENT || !!data.eventCategory, {
        message: EVENT_CATEGORY_MESSAGE,
        path: ["eventCategory"],
      });
  };

  const formSchema = createFormSchema();

  useEffect(() => {
    if (venueId) fetchServices(venueId);
  }, [venueId, fetchServices]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      completeClientName: "",
      completeCompanyName: "",
      date: "",
      startHour: "",
      endHour: "",
      guestNumber: "",
      email: "",
      whatsapp: "",
      description: "",
      knowsVenue: false,
      type: category?.proposalType ?? ProposalType.EVENT,
      trafficSource: TrafficSource.OTHER,
      totalAmountInput: "",
    },
  });

  form.watch();
  const printSnapshot = personSnapshot(form);
  const guestNumberValue = form.watch("guestNumber");
  const totalAmountValue = form.watch("totalAmountInput");
  const dateValue = form.watch("date");
  const startHourValue = form.watch("startHour");
  const endHourValue = form.watch("endHour");
  const typeValue = form.watch("type");
  const isBarter = typeValue === ProposalType.BARTER;
  const canExemptGuests = showsGuestSplit(category?.unit ?? selectedVenue?.pricingModel, isBarter);
  const exemptGuestCount = canExemptGuests && guestExemption !== "" ? Number(guestExemption) : undefined;
  const halfGuestCount = canExemptGuests && guestHalf !== "" ? Number(guestHalf) : undefined;
  const exemptionError = canExemptGuests && guestSplitError(guestExemption, guestHalf, wholeGuestNumber(guestNumberValue));
  const eventHours = sameDayEventHours(dateValue || "", startHourValue || "", endHourValue || "");
  const standardHours = category && !category.usesCurrentPricing ? 0 : Number(selectedVenue?.standardEventDuration ?? 0);
  const canOfferExtraCourtesy = canExemptGuests && standardHours > 0;
  const availableExtraHours = canOfferExtraCourtesy ? Math.max(0, (eventHours ?? 0) - standardHours) : 0;
  const extraHourCourtesyQuantity = canOfferExtraCourtesy && extraCourtesy !== "" ? Number(extraCourtesy) : undefined;
  const extraError = canOfferExtraCourtesy && extraHourCourtesyError(extraCourtesy, availableExtraHours);
  const extraHourPriceCents = extraPrice === undefined ? undefined : negotiatedPriceCents(extraPrice);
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
  const quoteInput = exemptionError || extraError || priceError ? null : buildQuoteInput({
    extraHourPriceCents,
    negotiatedServicePrices,
    extraHourCourtesyQuantity: extraHourCourtesyQuantity ?? (availableExtraHours > 0 ? 0 : undefined),
    exemptGuestCount,
    halfGuestCount,
    venueId,
    rentalCategoryId: category?.id,
    date: dateValue,
    startHour: startHourValue,
    endHour: endHourValue,
    guestNumber: guestNumberValue,
    type: typeValue,
    services: services ?? [],
    selectedServiceIds,
    serviceHoursInput,
    serviceCourtesyInput,
  });
  const { quote, isUpdating, error: quoteError } = useProposalQuote(isBarter ? null : quoteInput);
  const extraQuotePending = Boolean(extraError || priceError || ((extraHourCourtesyQuantity !== undefined ||
    extraHourPriceCents !== undefined || negotiatedServicePrices?.length) && (isUpdating || !quote || quoteError)));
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

  useEffect(() => {
    if (!discountTouched || discountedTotal === null) return;
    form.setValue("totalAmountInput", String(discountedTotal), { shouldDirty: true });
  }, [discountTouched, discountedTotal, form]);

  useEffect(() => {
    const guestNumber = parseInt(guestNumberValue || "0", 10);
    const required = requiredServiceIds(services ?? [], Number.isNaN(guestNumber) ? 0 : guestNumber);
    setSelectedServiceIds((current) => {
      const kept = current.filter((id) => !required.includes(id));
      const next = [...new Set([...required, ...kept])];
      if (next.length === current.length && next.every((id, index) => id === current[index])) return current;
      return next;
    });
  }, [guestNumberValue, services]);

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

  const navigate = useNavigate();
  const permission = useUserVenuePermissionStore((state) => state.currentUserVenuePermission);
  const canOpenOptions = permission?.venueId === venueId &&
    (permission.permissions.includes("EDIT_VENUE_INFO") || permission.permissions.includes("EDIT_VENUE_PROPOSALS"));
  const creating = useRef(false);
  const [isCreating, setIsCreating] = useState(false);
  const waitingForGuestQuote = (exemptGuestCount !== undefined || halfGuestCount !== undefined)
    && (isUpdating || !quote || !!quoteError);
  const creationDisabled = isCreating || extraQuotePending || !!exemptionError || waitingForGuestQuote;
  const onSubmit = async (values: FormValues, openOptions = false) => {
    if (creating.current) return;
    const { serviceHours, errors: hourErrors } = chosenServiceHours(
      services ?? [],
      selectedServiceIds,
      serviceHoursInput,
      sameDayEventHours(values.date, values.startHour, values.endHour),
    );
    if (Object.keys(hourErrors).length > 0) {
      setServiceHourErrors(hourErrors);
      return;
    }
    if (Object.keys(courtesy.errors).length > 0) return;
    if ((!isBarter && discount.error) || creationDisabled) return;

    creating.current = true;
    setIsCreating(true);
    const useOptions = openOptions && canOpenOptions && values.type !== ProposalType.BARTER;
    const detailTab = useOptions ? null : window.open("about:blank", "_blank");
    if (detailTab) detailTab.opener = null;
    try {
      const proposalData: CreateProposalPerPersonDTO = {
        date: values.date,
        completeClientName: values.completeClientName,
        venueId,
        rentalCategoryId: category?.id,
        endHour: values.endHour,
        whatsapp: values.whatsapp,
        startHour: values.startHour,
        guestNumber: values.guestNumber,
        ...(exemptGuestCount !== undefined ? { exemptGuestCount } : {}),
        ...(halfGuestCount !== undefined ? { halfGuestCount } : {}),
        ...(extraHourPriceCents !== undefined ? { extraHourPriceCents } : {}),
        ...(negotiatedServicePrices !== undefined ? { negotiatedServicePrices } : {}),
        ...(extraHourCourtesyQuantity !== undefined ? { extraHourCourtesyQuantity: extraHourCourtesyQuantity ?? 0 } : {}),
        description: values.description,
        knowsVenue: values.knowsVenue,
        email: values.email.trim() === "" ? null : values.email.trim(),
        serviceIds: selectedServiceIds,
        serviceHours,
        ...(courtesy.serviceCourtesy.length > 0 ? { serviceCourtesy: courtesy.serviceCourtesy } : {}),
        totalAmountInput: values.totalAmountInput,
        discountPercent: isBarter ? 0 : discount.percent,
        type: values.type,
        eventCategory: eventCategoryForPayload(values.type, values.eventCategory),
        trafficSource: values.trafficSource,
      };
      
      const response = await createProposalPerPerson(proposalData);
      
      const { title, message } = handleBackendSuccess(response, "Orçamento criado com sucesso!");
      showSuccessToast({
        title,
        description: message
      });

      if (response?.data?.id) {
        const detailPath = `/proposal/${response.data.id}`;
        if (useOptions) navigate(`${detailPath}/edit?opcoes=1`, { replace: true });
        else if (detailTab && !detailTab.closed) detailTab.location.href = detailPath;
        else navigate(detailPath);
        form.reset();
        setSelectedServiceIds([]);
        setServiceHoursInput({});
        setServiceHourErrors({});
        setServiceCourtesyInput({});
        setExtraPrice(undefined);
        setServicePrices({});
        setExtraCourtesy("");
        setGuestExemption("");
        setDiscountInput("");
        setDiscountTouched(false);
      } else {
        detailTab?.close();
        onBack();
      }
    } catch (error: unknown) {
      detailTab?.close();
      const { title, message } = handleBackendError(error, "Erro ao criar orçamento. Tente novamente mais tarde.");
      toast({
        title,
        description: message,
        variant: "destructive",
      });
    } finally {
      creating.current = false;
      setIsCreating(false);
    }
  };

  return (
    <FormLayout
      title="Novo Orçamento"
      onSubmit={(values) => onSubmit(values)}
      onCancel={onBack}
      form={form}
      customSubmitButton={<div className="flex flex-wrap justify-end gap-2">
        <Button type="submit" disabled={creationDisabled}>Criar orçamento</Button>
        {canOpenOptions && form.watch("type") !== ProposalType.BARTER &&
          <Button type="button" variant="outline" disabled={creationDisabled}
            onClick={form.handleSubmit((values) => onSubmit(values, true))}>Criar opção</Button>}
      </div>}
    >
      <PrintImport
        modality="per-person"
        maxGuest={selectedVenue?.maxGuest}
        snapshot={printSnapshot}
        onApply={(patch) => applyReviewPatch(form, patch)}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="completeClientName"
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
          name="completeCompanyName"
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
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="email"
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
          name="whatsapp"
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data do evento</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="startHour"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Horário Início</FormLabel>
              <FormControl>
                {category?.unit === "PER_HOUR" ? <Input type="time" {...field} /> : <Select
                  value={field.value} 
                  onValueChange={(value) => {
                    field.onChange(value);
                    
                    // Calcular horário de fim automaticamente baseado na duração padrão
                    if (value && standardHours) {
                      const [hours, minutes] = value.split(':').map(Number);
                      const endHours = hours + standardHours;
                      const endTime = `${endHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
                      
                      // Não precisa mais checar horário de funcionamento
                      form.setValue('endHour', endTime);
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

        <FormField
          control={form.control}
          name="endHour"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Horário Fim</FormLabel>
              <FormControl>
                {category?.unit === "PER_HOUR" ? <Input type="time" {...field} /> : <Select value={field.value} onValueChange={field.onChange}>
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
          name="guestNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{category?.proposalType === ProposalType.PRODUCTION ? "Pessoas da equipe" : "Convidados"}</FormLabel>
              <FormControl>
                <Input 
                  type="number" 
                  placeholder="Ex: 100" 
                  max={selectedVenue?.maxGuest || undefined}
                  {...field} 
                />
              </FormControl>
              <FormMessage />
              {selectedVenue?.maxGuest && (
                <p className="text-xs text-gray-500">
                  Máximo de convidados: {selectedVenue.maxGuest}
                </p>
              )}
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
          name="totalAmountInput"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Total</FormLabel>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <div className="min-w-[10rem] flex-1">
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
                </div>
                <span className="whitespace-nowrap text-sm text-gray-500" aria-live="polite">
                  {(!category || category.unit === "PER_PERSON" || category.unit === "PER_PERSON_HOUR")
                    ? perPersonLabel(totalAmountValue, guestNumberValue, isBarter || !quoteInput ? null : quote?.totalAmount) : null}
                </span>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Descrição</FormLabel>
            <FormControl>
              <Textarea placeholder="Descreva os detalhes do evento" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="knowsVenue"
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

      {!category && <FormField
        control={form.control}
        name="type"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Tipo do aluguel</FormLabel>
            <FormControl>
              <Select
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value);
                  if (value !== ProposalType.EVENT) form.setValue("eventCategory", undefined);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {PROPOSAL_TYPE_OPTIONS.map((type) => (
                    <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />}

      {typeValue === ProposalType.EVENT && (
        <FormField
          control={form.control}
          name="eventCategory"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Categoria do evento</FormLabel>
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

      <div>
        <FormLabel>Serviços</FormLabel>
        {isLoadingServices ? (
          <div>Carregando serviços...</div>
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
            form.setValue("totalAmountInput", "", { shouldDirty: true });
            }}
            courtesyInput={serviceCourtesyInput}
            courtesyErrors={courtesy.errors}
            onToggle={(serviceId, checked) => {
              if (checked) {
                setSelectedServiceIds((ids) => [...ids, serviceId]);
                return;
              }
              setSelectedServiceIds((ids) => ids.filter((id) => id !== serviceId));
              setServiceHoursInput((current) => {
                const next = { ...current };
                delete next[serviceId];
                return next;
              });
              setServiceHourErrors((current) => {
                const next = { ...current };
                delete next[serviceId];
                return next;
              });
              setServiceCourtesyInput((current) => withoutKey(current, serviceId));
            }}
            onHoursChange={(serviceId, value) => {
              setServiceHoursInput((current) => ({ ...current, [serviceId]: value }));
            }}
            onCourtesyChange={(serviceId, value) => {
              setServiceCourtesyInput((current) => ({ ...current, [serviceId]: value }));
            }}
          />
        )}
      </div>

      <ProposalQuoteSummary
        hasInput={!!quoteInput}
        isBarter={isBarter}
        quote={quote}
        isUpdating={isUpdating}
        error={quoteError}
        discountInput={discountInput}
        onDiscountChange={(value) => {
          setDiscountInput(value);
          setDiscountTouched(true);
        }}
        extraHourControls={(extraPrice !== undefined || (canOfferExtraCourtesy && (availableExtraHours > 0 || extraCourtesy !== ""))) ? (
          <>
            {(availableExtraHours > 0 || extraPrice !== undefined) && (
              <NegotiatedPriceField item="Hora extra" value={extraPrice}
                reference={quote?.automaticExtraHourPrice == null ? undefined : `${quote.automaticExtraHourPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/h`}
                onChange={(value) => {
                  setExtraPrice(value);
                  form.setValue("totalAmountInput", "", { shouldDirty: true });
                }} />
            )}
            {extraPrice !== undefined && availableExtraHours <= 0 && (
              <p className="text-sm text-destructive">O período atual não tem horas extras. Restaure o preço da tabela para continuar.</p>
            )}
            {canOfferExtraCourtesy && (availableExtraHours > 0 || extraCourtesy !== "") && (
          <ExtraHourCourtesyField value={extraCourtesy} available={availableExtraHours} onChange={(value) => {
            setExtraCourtesy(value || "0");
            form.setValue("totalAmountInput", "", { shouldDirty: true });
          }} />
            )}
          </>
        ) : null}
        notice={(exemptGuestCount || extraHourCourtesyQuantity) && !discount.percent && Number(totalAmountValue) > 0
          ? "O Total informado manualmente será cobrado. Limpe o campo Total para cobrar o valor calculado com a isenção."
          : null}
      />

      <FormField
        control={form.control}
        name="trafficSource"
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
                  {TRAFFIC_SOURCE_OPTIONS.map((source) => (
                    <SelectItem key={source.value} value={source.value}>{source.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </FormLayout>
  );
}

function personSnapshot(form: UseFormReturn<FormValues>): FormSnapshot {
  const values = form.getValues();
  const dirty = form.formState.dirtyFields;
  return {
    completeClientName: values.completeClientName,
    date: values.date,
    startHour: values.startHour,
    endHour: values.endHour,
    guestNumber: values.guestNumber,
    whatsapp: values.whatsapp,
    eventCategory: values.eventCategory,
    trafficSource: values.trafficSource,
    type: values.type,
    dirty: {
      completeClientName: Boolean(dirty.completeClientName),
      date: Boolean(dirty.date),
      startHour: Boolean(dirty.startHour),
      endHour: Boolean(dirty.endHour),
      guestNumber: Boolean(dirty.guestNumber),
      whatsapp: Boolean(dirty.whatsapp),
      eventCategory: Boolean(dirty.eventCategory),
      trafficSource: Boolean(dirty.trafficSource),
    },
  };
}
