import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function showsGuestSplit(pricingModel: string | undefined, isBarter: boolean) {
  return !isBarter && (pricingModel === "PER_PERSON" || pricingModel === "PER_PERSON_HOUR");
}

export function guestExemptionError(value: string, guests: number): string | undefined {
  const count = Number(value);
  if (!Number.isInteger(count) || count < 0 || count > guests) {
    return "Informe um número inteiro entre zero e o total de convidados.";
  }
}

export function guestSplitError(exempt: string, half: string, guests: number): string | undefined {
  const exemptError = exempt !== "" ? guestExemptionError(exempt, guests) : undefined;
  if (exemptError) return exemptError;
  const halfError = half !== "" ? guestExemptionError(half, guests) : undefined;
  if (halfError) return halfError;
  const exemptCount = exempt === "" ? 0 : Number(exempt);
  const halfCount = half === "" ? 0 : Number(half);
  if (exemptCount + halfCount > guests) {
    return "Isentos e meia, somados, não passam do total de convidados.";
  }
}

export function guestSplitHelp(guests: number, exempt: number, half: number) {
  if (half > 0) {
    return `${Math.max(0, guests - exempt - half)} inteira · ${half} meia · ${exempt} isentos`;
  }
  return `${Math.max(0, guests - exempt)} de ${guests} convidados pagantes na locação`;
}

export function GuestExemptionField({ value, guests, half = 0, onChange }: {
  value: string;
  guests: number;
  half?: number;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const error = value !== "" ? guestExemptionError(value, guests) : undefined;
  const help = error ?? (half > 0 ? undefined : guestSplitHelp(guests, Number(value) || 0, 0));
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Convidados isentos</Label>
      <Input
        id={id}
        type="number"
        min={0}
        max={guests}
        step={1}
        value={value}
        placeholder="0"
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={help ? `${id}-help` : undefined}
      />
      {help && (
        <p id={`${id}-help`} className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {help}
        </p>
      )}
    </div>
  );
}

export function HalfGuestField({ value, exempt, guests, onChange }: {
  value: string;
  exempt: string;
  guests: number;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const error = guestSplitError(exempt, value, guests);
  const half = value === "" ? 0 : Number(value);
  const exemptCount = exempt === "" ? 0 : Number(exempt);
  const help = error ?? (Number.isInteger(half) && half > 0 ? guestSplitHelp(guests, Number.isInteger(exemptCount) ? exemptCount : 0, half) : undefined);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Convidados meia</Label>
      <Input
        id={id}
        type="number"
        min={0}
        max={guests}
        step={1}
        value={value}
        placeholder="0"
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={help ? `${id}-help` : undefined}
      />
      {help && (
        <p id={`${id}-help`} className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {help}
        </p>
      )}
    </div>
  );
}
