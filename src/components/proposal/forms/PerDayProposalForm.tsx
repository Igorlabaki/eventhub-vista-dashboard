import { ErrorFeedback } from "@/components/ui/error-feedback";
import { QuoteSkeleton } from "@/components/ui/content-skeleton";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { chosenServiceHours, serviceHourFieldError, stayEventHours } from "@/lib/event-duration";
import { buildQuoteInput } from "@/lib/proposal-quote-input";
import { useProposalQuote } from "@/hooks/proposal/queries/quote";
import { rentalPriceLabel } from "@/lib/rental-pricing";
import { DashboardServiceChoices, ServiceChoicesSkeleton } from "@/components/proposal/DashboardServiceChoices";
import { chosenServiceCourtesy, wholeGuestNumber, withoutKey } from "@/lib/service-courtesy";
import { requiredServiceIds } from "@/lib/required-service-ids";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { FormLayout } from "@/components/ui/form-layout";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProposalStore } from "@/store/proposalStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { EventCategory, ProposalType, TrafficSource, CreateProposalPerDayDTO } from "@/types/proposal";
import { PANEL_TRAFFIC_SOURCE_OPTIONS, PROPOSAL_TYPE_OPTIONS } from "./constants";
import { EVENT_CATEGORY_MESSAGE, EVENT_CATEGORY_OPTIONS, eventCategoryForPayload } from "@/lib/event-category";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { handleBackendError, handleBackendSuccess } from "@/lib/error-handler";
import { formatWhatsapp } from "@/lib/whatsapp-mask";
import { useServiceStore } from "@/store/serviceStore";
import { NumericFormat } from 'react-number-format';
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { useVenueStore } from "@/store/venueStore";
import { PrintImport, applyReviewPatch } from "@/components/proposal/PrintImport";
import type { FormSnapshot } from "@/lib/print-ocr/review-print";

const formSchema = z.object({
  completeClientName: z.string().min(1, "Nome do cliente é obrigatório"),
  startDay: z.string().min(1, "Data de check-in é obrigatória"),
  endDay: z.string().min(1, "Data de check-out é obrigatória"),
  startHour: z.string().min(1, "Horário de início é obrigatório"),
  endHour: z.string().min(1, "Horário de término é obrigatório"),
  guestNumber: z.string().min(1, "Número de hóspedes é obrigatório"),
  email: z.string().trim().refine((value) => value === "" || z.string().email().safeParse(value).success, "E-mail inválido"),
  whatsapp: z.string().min(1, "WhatsApp é obrigatório"),
  description: z.string(),
  knowsVenue: z.boolean(),
  type: z.nativeEnum(ProposalType),
  eventCategory: z.nativeEnum(EventCategory).optional(),
  trafficSource: z.nativeEnum(TrafficSource),
  totalAmountInput: z.string().optional(),
}).refine(
  (data) => data.startHour >= "07:00" && data.startHour <= "22:00",
  { message: "Horário de início deve ser entre 07:00 e 22:00", path: ["startHour"] }
).refine(
  (data) => data.endHour >= "07:00" && data.endHour <= "22:00",
  { message: "Horário de término deve ser entre 07:00 e 22:00", path: ["endHour"] }
).refine(
  (data) => data.startHour <= data.endHour,
  { message: "Horário de início não pode ser maior que o de término", path: ["endHour"] }
).refine(
  (data) => data.type !== ProposalType.EVENT || !!data.eventCategory,
  { message: EVENT_CATEGORY_MESSAGE, path: ["eventCategory"] }
);

type FormValues = z.infer<typeof formSchema>;

import type { RentalChoice } from "@/services/rental-categories.service";

interface PerDayProposalFormProps {
  venueId: string;
  category?: RentalChoice;
  onBack: () => void;
}

function clampHour(value: string) {
  if (!value) return value;
  if (value < "07:00") return "07:00";
  if (value > "22:00") return "22:00";
  return value;
}

// Função para gerar opções de horário (hora cheia e meia hora)
function generateTimeOptions() {
  const options = [];
  for (let hour = 0; hour <= 23; hour++) {
    const hourStr = hour.toString().padStart(2, '0');
    options.push(`${hourStr}:00`);
    options.push(`${hourStr}:30`);
  }
  return options;
}

export function PerDayProposalForm({ venueId, category, onBack }: PerDayProposalFormProps) {
  const { createProposalPerDay } = useProposalStore();
  const { services, fetchServices, isLoading: isLoadingServices } = useServiceStore();
  const { selectedVenue } = useVenueStore();
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [serviceHoursInput, setServiceHoursInput] = useState<Record<string, string>>({});
  const [serviceHourErrors, setServiceHourErrors] = useState<Record<string, string>>({});
  const [serviceCourtesyInput, setServiceCourtesyInput] = useState<Record<string, string>>({});
  const { toast } = useToast();
  
  // Definir valores iniciais dos horários com base na venue
  const initialStartHour = selectedVenue?.checkIn || "";
  const initialEndHour = selectedVenue?.checkOut || "";
  
  useEffect(() => {
    if (venueId) fetchServices(venueId);
  }, [venueId, fetchServices]);
  
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      completeClientName: "",
      startDay: "",
      endDay: "",
      startHour: initialStartHour,
      endHour: initialEndHour,
      guestNumber: "",
      email: "",
      whatsapp: "",
      description: "",
      knowsVenue: false,
      type: category?.proposalType ?? ProposalType.EVENT,
      trafficSource: TrafficSource.OTHER,
      totalAmountInput: ""
    }
  });

  form.watch();
  const printSnapshot = daySnapshot(form);
  const guestNumberValue = form.watch("guestNumber");
  const typeValue = form.watch("type");
  const quoteStart = category && !category.usesCurrentPricing ? form.watch("startHour") : selectedVenue?.checkIn || "14:00";
  const quoteEnd = category && !category.usesCurrentPricing ? form.watch("endHour") : selectedVenue?.checkOut || "12:00";
  const quoteInput = category ? buildQuoteInput({
    venueId, rentalCategoryId: category.id, date: form.watch("startDay"), checkoutDay: form.watch("endDay"),
    startHour: quoteStart, endHour: quoteEnd, guestNumber: guestNumberValue, type: typeValue,
    services: services ?? [], selectedServiceIds, serviceHoursInput, serviceCourtesyInput,
  }) : null;
  const { quote, error: quoteError } = useProposalQuote(quoteInput);
  const eventHours = stayEventHours(
    form.watch("startDay") || "",
    form.watch("endDay") || "",
    quoteStart,
    quoteEnd,
  );
  const courtesy = chosenServiceCourtesy({
    services: services ?? [],
    selectedIds: selectedServiceIds,
    courtesyInput: serviceCourtesyInput,
    hoursInput: serviceHoursInput,
    guestNumber: wholeGuestNumber(guestNumberValue),
  });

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
  const onSubmit = async (values: FormValues, openOptions = false) => {
    if (creating.current) return;
    const { serviceHours, errors: hourErrors } = chosenServiceHours(
      services ?? [],
      selectedServiceIds,
      serviceHoursInput,
      stayEventHours(
        values.startDay,
        values.endDay,
        category && !category.usesCurrentPricing ? values.startHour : selectedVenue?.checkIn || "14:00",
        category && !category.usesCurrentPricing ? values.endHour : selectedVenue?.checkOut || "12:00",
      ),
    );
    if (Object.keys(hourErrors).length > 0) {
      setServiceHourErrors(hourErrors);
      return;
    }
    if (Object.keys(courtesy.errors).length > 0) return;

    creating.current = true;
    setIsCreating(true);
    const useOptions = openOptions && canOpenOptions && values.type !== ProposalType.BARTER;
    const detailTab = useOptions ? null : window.open("about:blank", "_blank");
    if (detailTab) detailTab.opener = null;
    try {
      const proposalData: CreateProposalPerDayDTO = {
        completeClientName: values.completeClientName,
        startDay: values.startDay,
        endDay: values.endDay,
        startHour: values.startHour,
        endHour: values.endHour,
        guestNumber: values.guestNumber,
        email: values.email.trim() === "" ? null : values.email.trim(),
        whatsapp: values.whatsapp,
        description: values.description,
        knowsVenue: values.knowsVenue,
        type: values.type,
        eventCategory: eventCategoryForPayload(values.type, values.eventCategory),
        trafficSource: values.trafficSource,
        venueId,
        rentalCategoryId: category?.id,
        serviceIds: selectedServiceIds,
        serviceHours,
        ...(courtesy.serviceCourtesy.length > 0 ? { serviceCourtesy: courtesy.serviceCourtesy } : {}),
        totalAmountInput: values.totalAmountInput,
      };
      
      const response = await createProposalPerDay(proposalData);
      
      const { title, message } = handleBackendSuccess(response, "Orçamento criado com sucesso!");
      notifySuccess({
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
      } else {
        detailTab?.close();
        onBack();
      }
    } catch (error: unknown) {
      detailTab?.close();
      notifyError(error, { fallback: "Erro ao criar orçamento. Tente novamente mais tarde." });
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
        <Button type="submit" disabled={isCreating}>Criar orçamento</Button>
        {canOpenOptions && form.watch("type") !== ProposalType.BARTER &&
          <Button type="button" variant="outline" disabled={isCreating}
            onClick={form.handleSubmit((values) => onSubmit(values, true))}>Criar opção</Button>}
      </div>}
    >
      <PrintImport
        modality="per-day"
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
          name="totalAmountInput"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Valor Total</FormLabel>
              <FormControl>
                <NumericFormat
                  value={field.value}
                  onValueChange={(values) => {
                    field.onChange(values.value);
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

      {category && quoteInput && <div className="rounded-lg border bg-muted/40 p-3 text-sm">
        {quoteError ? <ErrorFeedback error={quoteError} fallback="Não foi possível cotar esta estadia." /> :
          quote ? <>
            <p className="font-medium">Total estimado {quote.totalAmount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
            {quote.rentalPricing && <p className="text-muted-foreground">{rentalPriceLabel(quote.rentalPricing)}</p>}
          </> : <QuoteSkeleton />}
      </div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="startDay"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data de Check-in</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="endDay"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data de Check-out</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="startHour"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Horário de Check-in</FormLabel>
              <FormControl>
                <Select 
                  value={field.value} 
                  onValueChange={field.onChange}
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
                </Select>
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
              <FormLabel>Horário de Check-out</FormLabel>
              <FormControl>
                <Select 
                  value={field.value} 
                  onValueChange={field.onChange}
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
                </Select>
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
              <FormLabel>Número de Hóspedes</FormLabel>
              <FormControl>
                <Input type="number" placeholder="Ex: 4" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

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
      </div>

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

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Descrição</FormLabel>
            <FormControl>
              <Textarea placeholder="Descreva os detalhes da estadia" {...field} />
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
          <ServiceChoicesSkeleton />
        ) : (
          <DashboardServiceChoices
            services={services || []}
            guestNumber={parseInt(guestNumberValue || "0", 10) || 0}
            selectedIds={selectedServiceIds}
            hoursInput={serviceHoursInput}
            hourErrors={serviceHourErrors}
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
                  {PANEL_TRAFFIC_SOURCE_OPTIONS.map((source) => (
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

function daySnapshot(form: UseFormReturn<FormValues>): FormSnapshot {
  const values = form.getValues();
  const dirty = form.formState.dirtyFields;
  return {
    completeClientName: values.completeClientName,
    startDay: values.startDay,
    endDay: values.endDay,
    startHour: values.startHour,
    endHour: values.endHour,
    guestNumber: values.guestNumber,
    whatsapp: values.whatsapp,
    eventCategory: values.eventCategory,
    trafficSource: values.trafficSource,
    type: values.type,
    dirty: {
      completeClientName: Boolean(dirty.completeClientName),
      startDay: Boolean(dirty.startDay),
      endDay: Boolean(dirty.endDay),
      startHour: Boolean(dirty.startHour),
      endHour: Boolean(dirty.endHour),
      guestNumber: Boolean(dirty.guestNumber),
      whatsapp: Boolean(dirty.whatsapp),
      eventCategory: Boolean(dirty.eventCategory),
      trafficSource: Boolean(dirty.trafficSource),
    },
  };
}
