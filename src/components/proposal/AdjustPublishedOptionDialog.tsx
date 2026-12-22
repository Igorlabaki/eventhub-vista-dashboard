import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { handleBackendError } from "@/lib/error-handler";
import { clientTodayIso, isPastClientDay, PAST_EVENT_DAY_MESSAGE } from "@/lib/wall-clock-datetime";
import type { OptionAdjustment } from "@/services/proposal-options.service";

export function AdjustPublishedOptionDialog({ open, onOpenChange, input, overnight, maxGuest, discount, onAdjust }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  input: OptionAdjustment;
  overnight: boolean;
  maxGuest?: number;
  discount?: number;
  onAdjust: (input: OptionAdjustment) => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const startDay = String(form.get("startDay"));
    const endDay = overnight ? String(form.get("endDay")) : startDay;
    if ([startDay, endDay].some((day) => isPastClientDay(day))) {
      setError(PAST_EVENT_DAY_MESSAGE);
      return;
    }
    setPending(true);
    setError("");
    try {
      await onAdjust({
        ...input,
        startDay,
        endDay,
        startHour: String(form.get("startHour")),
        endHour: String(form.get("endHour")),
        guestNumber: Number(form.get("guestNumber")),
      });
      onOpenChange(false);
    } catch (error) {
      setError(handleBackendError(error, "Não foi possível calcular o ajuste.").message);
    } finally {
      setPending(false);
    }
  }

  return <Dialog open={open} onOpenChange={(value) => { if (!pending) { setError(""); onOpenChange(value); } }}>
    <DialogContent>
      <DialogTitle>Alterar orçamento</DialogTitle>
      <DialogDescription>Simule novos horários, datas ou convidados para esta opção.</DialogDescription>
      {open && <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">Data de início<Input name="startDay" type="date" min={clientTodayIso()} defaultValue={input.startDay} required /></label>
        {overnight && <label className="space-y-1">Data de saída<Input name="endDay" type="date" min={clientTodayIso()} defaultValue={input.endDay} required /></label>}
        <label className="space-y-1">Horário de início<Input name="startHour" type="time" defaultValue={input.startHour} required /></label>
        <label className="space-y-1">Horário de fim<Input name="endHour" type="time" defaultValue={input.endHour} required /></label>
        <label className="space-y-1">Convidados<Input name="guestNumber" type="number" min={1} max={maxGuest || undefined} defaultValue={input.guestNumber} required /></label>
        {!!discount && <p className="text-sm sm:col-span-2">Ao mudar as condições, o desconto publicado deixa de valer.</p>}
        {error && <ErrorFeedback fallback={error} />}
        <Button type="submit" disabled={pending} className="sm:col-span-2">{pending ? "Calculando…" : "Calcular ajuste"}</Button>
      </form>}
    </DialogContent>
  </Dialog>;
}
