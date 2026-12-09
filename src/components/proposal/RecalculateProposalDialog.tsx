import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { clientTodayIso, isPastClientDay, PAST_EVENT_DAY_MESSAGE, wallClockDateIso, wallClockTime } from "@/lib/wall-clock-datetime";
import { discountRemovedNotice } from "@/lib/proposal-discount";
import { recalculateFailureMessage } from "@/lib/public-recalculate-error";
import { EMPTY_VENUE_WINDOW_MESSAGE, venueTimeOptions, venueWindowLabel, withSavedClock } from "@/lib/venue-time-options";
import type { RentalPricing } from "@/types/proposal";
import {
  proposalService,
  RecalculatePublicProposalData,
} from "@/services/proposal.service";

const CONFIRMED_MESSAGE = "Este orçamento já foi confirmado e não pode ser recalculado.";
const MULTI_DAY_MESSAGE = "Este orçamento tem mais de um dia. Para mudar o período, fale com a equipe.";
const END_AFTER_START_MESSAGE = "O horário de fim deve ser posterior ao horário de início.";

type FormValues = {
  date: string;
  guestNumber: string;
  startHour: string;
  endHour: string;
};

type RecalculateProposalDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposalId: string;
  startDate: string | Date;
  endDate: string | Date;
  guestNumber: number;
  approved: boolean;
  paid: boolean;
  maxGuest?: number | null;
  openingHour?: string | null;
  closingHour?: string | null;
  discountPercent?: number;
  rentalPricing?: RentalPricing | null;
  onSaved: (data: RecalculatePublicProposalData) => void;
};

function clockMinutes(value: string) {
  const [hourText, minuteText] = value.split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
  return hour * 60 + minute;
}

function buildSchema(maxGuest?: number | null) {
  return z.object({
    date: z.string().trim().min(1, "Informe o dia do evento.").regex(/^\d{4}-\d{2}-\d{2}$/, "Informe o dia do evento."),
    guestNumber: z.string().trim().min(1, "Informe o número de convidados."),
    startHour: z.string().trim().min(1, "Informe o horário de início."),
    endHour: z.string().trim().min(1, "Informe o horário de fim."),
  }).superRefine((value, ctx) => {
    if (value.guestNumber) {
      const guests = Number(value.guestNumber);
      if (!Number.isInteger(guests) || guests < 1) {
        ctx.addIssue({ code: "custom", path: ["guestNumber"], message: "Informe o número de convidados." });
      } else if (maxGuest && guests > maxGuest) {
        ctx.addIssue({
          code: "custom",
          path: ["guestNumber"],
          message: `A capacidade do espaço é de até ${maxGuest} pessoas.`,
        });
      }
    }

    if (value.date && isPastClientDay(value.date)) {
      ctx.addIssue({ code: "custom", path: ["date"], message: PAST_EVENT_DAY_MESSAGE });
    }

    const start = clockMinutes(value.startHour);
    const end = clockMinutes(value.endHour);
    if (value.startHour && value.endHour && (start == null || end == null || end <= start)) {
      ctx.addIssue({ code: "custom", path: ["endHour"], message: END_AFTER_START_MESSAGE });
    }
  });
}

export function RecalculateProposalForm({
  open,
  onOpenChange,
  proposalId,
  startDate,
  endDate,
  guestNumber,
  approved,
  paid,
  maxGuest,
  openingHour,
  closingHour,
  discountPercent,
  rentalPricing,
  onSaved,
}: RecalculateProposalDialogProps) {
  const discountNotice = discountRemovedNotice(discountPercent);
  const schema = useMemo(() => buildSchema(maxGuest), [maxGuest]);
  const windowOptions = venueTimeOptions(openingHour, closingHour);
  const emptyWindow = Boolean(openingHour?.trim() && closingHour?.trim() && windowOptions.length === 0);
  const windowLabel = venueWindowLabel(openingHour, closingHour);
  const savedStart = wallClockTime(startDate);
  const savedEnd = wallClockTime(endDate);
  const startOptions = withSavedClock(windowOptions, savedStart);
  const endOptions = withSavedClock(windowOptions, savedEnd);
  const [reviewed, review] = useState<{ fingerprint: string; data: RecalculatePublicProposalData }>();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: {
      date: wallClockDateIso(startDate),
      guestNumber: String(guestNumber),
      startHour: savedStart,
      endHour: savedEnd,
    },
  });
  const wasOpen = useRef(false);
  const blocked = approved || paid
    ? CONFIRMED_MESSAGE
    : wallClockDateIso(startDate) !== wallClockDateIso(endDate)
      ? MULTI_DAY_MESSAGE
      : null;

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.clearErrors();
      form.setValue("date", wallClockDateIso(startDate));
      form.setValue("guestNumber", String(guestNumber));
      form.setValue("startHour", wallClockTime(startDate));
      form.setValue("endHour", wallClockTime(endDate));
      review(undefined);
    }
    wasOpen.current = open;
  }, [open, startDate, endDate, guestNumber, form]);

  const { errors, isSubmitting } = form.formState;
  const reviewedForCurrent = reviewed?.fingerprint === JSON.stringify(form.watch());

  async function onSubmit(values: FormValues) {
    if (blocked || emptyWindow) return;

    try {
      const fingerprint = JSON.stringify(values);
      const reviewKey = reviewed?.fingerprint === fingerprint ? reviewed.data.reviewKey : undefined;
      const response = await proposalService.recalculatePublicProposal(proposalId, {
        date: values.date,
        guestNumber: Number(values.guestNumber),
        startHour: values.startHour,
        endHour: values.endHour,
        ...(rentalPricing ? (reviewKey ? { reviewKey } : { preview: true as const }) : {}),
      });
      if (rentalPricing && !reviewKey) {
        review({ fingerprint, data: response.data });
        return;
      }
      onSaved(response.data);
      onOpenChange(false);
    } catch (error) {
      review(undefined);
      form.setError("root", { message: recalculateFailureMessage(error) });
    }
  }

  return (
    <form className="space-y-4 text-foreground" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          {discountNotice && !blocked && <p className="text-sm text-amber-700">{discountNotice}</p>}
          {blocked && (
            <p role="alert" className="text-sm text-red-600">{blocked}</p>
          )}
          {emptyWindow && !blocked && (
            <p role="alert" className="text-sm text-red-600">{EMPTY_VENUE_WINDOW_MESSAGE}</p>
          )}
          {errors.root?.message && (
            <p role="alert" className="text-sm text-red-600">{errors.root.message}</p>
          )}
          <div className="space-y-1">
            <label htmlFor="recalculate-date" className="text-sm font-medium">Dia do evento</label>
            <Input
              id="recalculate-date"
              type="date"
              disabled={Boolean(blocked) || emptyWindow || isSubmitting}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? "recalculate-date-error" : undefined}
              min={clientTodayIso()}
              {...form.register("date")}
            />
            {errors.date && <p id="recalculate-date-error" className="text-sm text-red-600">{errors.date.message}</p>}
          </div>
          <div className="space-y-1">
            <label htmlFor="recalculate-guests" className="text-sm font-medium">Convidados</label>
            <Input
              id="recalculate-guests"
              type="number"
              inputMode="numeric"
              min={1}
              disabled={Boolean(blocked) || emptyWindow || isSubmitting}
              aria-invalid={Boolean(errors.guestNumber)}
              aria-describedby={errors.guestNumber ? "recalculate-guests-error" : undefined}
              {...form.register("guestNumber")}
            />
            {errors.guestNumber && (
              <p id="recalculate-guests-error" className="text-sm text-red-600">{errors.guestNumber.message}</p>
            )}
          </div>
          <div className="space-y-1">
            <label htmlFor="recalculate-start" className="text-sm font-medium">Horário de início</label>
            <select
              id="recalculate-start"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              disabled={Boolean(blocked) || emptyWindow || isSubmitting}
              aria-invalid={Boolean(errors.startHour)}
              {...form.register("startHour")}
            >
              {startOptions.map((time) => <option key={time} value={time}>{time}</option>)}
            </select>
            {errors.startHour && <p className="text-sm text-red-600">{errors.startHour.message}</p>}
          </div>
          <div className="space-y-1">
            <label htmlFor="recalculate-end" className="text-sm font-medium">Horário de fim</label>
            <select
              id="recalculate-end"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              disabled={Boolean(blocked) || emptyWindow || isSubmitting}
              aria-invalid={Boolean(errors.endHour)}
              aria-describedby={errors.endHour ? "recalculate-end-error" : windowLabel ? "recalculate-window" : undefined}
              {...form.register("endHour")}
            >
              {endOptions.map((time) => <option key={time} value={time}>{time}</option>)}
            </select>
            {windowLabel && <p id="recalculate-window" className="text-sm text-muted-foreground">{windowLabel}</p>}
            {errors.endHour && <p id="recalculate-end-error" className="text-sm text-red-600">{errors.endHour.message}</p>}
          </div>
          {reviewedForCurrent && reviewed && <p role="status" className="text-sm font-medium">
            Novo total {reviewed.data.totalAmount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
          </p>}
          <button
            type="submit"
            disabled={Boolean(blocked) || emptyWindow || isSubmitting}
            className="inline-flex w-full items-center justify-center rounded-full bg-neutral-900 px-5 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Recalculando..." : reviewedForCurrent ? "Confirmar novo valor" : rentalPricing ? "Ver novo valor" : "Recalcular"}
          </button>
    </form>
  );
}

export function RecalculateProposalDialog(props: RecalculateProposalDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="text-foreground" aria-describedby="recalculate-proposal-description">
        <DialogTitle>Alterar orçamento</DialogTitle>
        <DialogDescription id="recalculate-proposal-description">
          {props.rentalPricing ? "Confira o novo valor antes de confirmar a alteração." : "Mude o dia, os convidados ou o horário. O valor é recalculado ao confirmar."}
        </DialogDescription>
        {props.open && <RecalculateProposalForm {...props} />}
      </DialogContent>
    </Dialog>
  );
}
