import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { wallClockDateIso, wallClockTime } from "@/lib/wall-clock-datetime";
import { discountRemovedNotice } from "@/lib/proposal-discount";
import type { RentalPricing } from "@/types/proposal";
import {
  proposalService,
  RecalculatePublicProposalData,
} from "@/services/proposal.service";

const CONFIRMED_MESSAGE = "Este orçamento já foi confirmado e não pode ser recalculado.";
const MULTI_DAY_MESSAGE = "Este orçamento tem mais de um dia. Para mudar o período, fale com a equipe.";
const SAME_DAY_HOURS_MESSAGE = "A quantidade de horas precisa terminar no mesmo dia.";
const FALLBACK_MESSAGE = "Não foi possível recalcular. Tente de novo.";

type FormValues = {
  date: string;
  guestNumber: string;
  hours: string;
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
  discountPercent?: number;
  rentalPricing?: RentalPricing | null;
  onSaved: (data: RecalculatePublicProposalData) => void;
};

function buildSchema(maxGuest?: number | null, hourly = false) {
  return z.object({
    date: z.string().trim().min(1, "Informe o dia do evento.").regex(/^\d{4}-\d{2}-\d{2}$/, "Informe o dia do evento."),
    guestNumber: z.string().trim().min(1, "Informe o número de convidados."),
    hours: z.string().trim().min(1, "Informe a quantidade de horas."),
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

    if (value.hours) {
      const hours = Number(value.hours);
      if ((!hourly && !Number.isInteger(hours)) || hours < (hourly ? 1 / 60 : 1) || hours > 24) {
        ctx.addIssue({
          code: "custom",
          path: ["hours"],
          message: "A quantidade de horas precisa ser entre 1 e 24.",
        });
      }
    }
  });
}

function durationHours(startDate: string | Date, endDate: string | Date, hourly: boolean) {
  const duration = (new Date(endDate).getTime() - new Date(startDate).getTime()) / 3_600_000;
  const hours = hourly ? duration : Math.round(duration);
  return Number.isFinite(hours) ? String(hours) : "";
}

function messageFrom(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) {
      return message;
    }
  }
  return FALLBACK_MESSAGE;
}

export function RecalculateProposalDialog({
  open,
  onOpenChange,
  proposalId,
  startDate,
  endDate,
  guestNumber,
  approved,
  paid,
  maxGuest,
  discountPercent,
  rentalPricing,
  onSaved,
}: RecalculateProposalDialogProps) {
  const discountNotice = discountRemovedNotice(discountPercent);
  const hourly = rentalPricing?.unit === "PER_HOUR";
  const schema = useMemo(() => buildSchema(maxGuest, hourly), [maxGuest, hourly]);
  const [reviewed, review] = useState<{ fingerprint: string; data: RecalculatePublicProposalData }>();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: {
      date: wallClockDateIso(startDate),
      guestNumber: String(guestNumber),
      hours: durationHours(startDate, endDate, hourly),
    },
  });
  const wasOpen = useRef(false);
  const blocked = approved || paid
    ? CONFIRMED_MESSAGE
    : wallClockDateIso(startDate) !== wallClockDateIso(endDate) && !(hourly && wallClockTime(endDate) === "00:00")
      ? MULTI_DAY_MESSAGE
      : null;

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.clearErrors();
      form.setValue("date", wallClockDateIso(startDate));
      form.setValue("guestNumber", String(guestNumber));
      form.setValue("hours", durationHours(startDate, endDate, hourly));
      review(undefined);
    }
    wasOpen.current = open;
  }, [open, startDate, endDate, guestNumber, form, hourly]);

  const { errors, isSubmitting } = form.formState;
  const reviewedForCurrent = reviewed?.fingerprint === JSON.stringify(form.watch());

  async function onSubmit(values: FormValues) {
    if (blocked) return;

    const [hourText, minuteText] = wallClockTime(startDate).split(":");
    const endMinutes = Number(hourText) * 60 + Number(minuteText) + Math.round(Number(values.hours) * 60);
    if (hourly ? endMinutes > 1440 : endMinutes >= 1440) {
      form.setError("hours", { message: SAME_DAY_HOURS_MESSAGE });
      return;
    }

    try {
      const fingerprint = JSON.stringify(values);
      const reviewKey = reviewed?.fingerprint === fingerprint ? reviewed.data.reviewKey : undefined;
      const response = await proposalService.recalculatePublicProposal(proposalId, {
        date: values.date,
        guestNumber: Number(values.guestNumber),
        hours: Number(values.hours),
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
      form.setError("root", { message: messageFrom(error) });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="text-foreground" aria-describedby="recalculate-proposal-description">
        <DialogTitle>Alterar orçamento</DialogTitle>
        <DialogDescription id="recalculate-proposal-description">
          {rentalPricing ? "Confira o novo valor antes de confirmar a alteração." : "Mude o dia, os convidados ou as horas. O valor é recalculado ao confirmar."}
        </DialogDescription>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          {discountNotice && !blocked && <p className="text-sm text-amber-700">{discountNotice}</p>}
          {blocked && (
            <p role="alert" className="text-sm text-red-600">{blocked}</p>
          )}
          {errors.root?.message && (
            <p role="alert" className="text-sm text-red-600">{errors.root.message}</p>
          )}
          <div className="space-y-1">
            <label htmlFor="recalculate-date" className="text-sm font-medium">Dia do evento</label>
            <Input
              id="recalculate-date"
              type="date"
              disabled={Boolean(blocked) || isSubmitting}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? "recalculate-date-error" : undefined}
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
              disabled={Boolean(blocked) || isSubmitting}
              aria-invalid={Boolean(errors.guestNumber)}
              aria-describedby={errors.guestNumber ? "recalculate-guests-error" : undefined}
              {...form.register("guestNumber")}
            />
            {errors.guestNumber && (
              <p id="recalculate-guests-error" className="text-sm text-red-600">{errors.guestNumber.message}</p>
            )}
          </div>
          <div className="space-y-1">
            <label htmlFor="recalculate-hours" className="text-sm font-medium">Horas de locação</label>
            <Input
              id="recalculate-hours"
              type="number"
              inputMode={hourly ? "decimal" : "numeric"}
              step={hourly ? "any" : 1}
              min={hourly ? 1 / 60 : 1}
              max={24}
              disabled={Boolean(blocked) || isSubmitting}
              aria-invalid={Boolean(errors.hours)}
              aria-describedby={errors.hours ? "recalculate-hours-error" : undefined}
              {...form.register("hours")}
            />
            {errors.hours && <p id="recalculate-hours-error" className="text-sm text-red-600">{errors.hours.message}</p>}
          </div>
          {reviewedForCurrent && reviewed && <p role="status" className="text-sm font-medium">
            Novo total {reviewed.data.totalAmount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
          </p>}
          <button
            type="submit"
            disabled={Boolean(blocked) || isSubmitting}
            className="inline-flex w-full items-center justify-center rounded-full bg-neutral-900 px-5 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Recalculando..." : reviewedForCurrent ? "Confirmar novo valor" : rentalPricing ? "Ver novo valor" : "Recalcular"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
