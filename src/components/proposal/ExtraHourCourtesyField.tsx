import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function extraHourCourtesyError(raw: string, available: number): string | undefined {
  const quantity = Number(raw);
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > available) {
    return `Informe entre 0 e ${available} horas extras de cortesia.`;
  }
}

export function ExtraHourCourtesyField({ value, available, onChange }: {
  value: string;
  available: number;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const error = extraHourCourtesyError(value, available);
  return (
    <div className="space-y-2 border-t pt-3">
      <Label htmlFor={id}>Horas extras de cortesia</Label>
      <Input
        id={id} type="number" min={0} max={available} step={1}
        className="max-w-28" value={value} placeholder="0"
        aria-invalid={Boolean(error)} aria-describedby={`${id}-help`}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-help`} className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
        {error ?? `${available} h extras · ${Number(value)} h de cortesia · ${available - Number(value)} h cobradas antes do piso`}
      </p>
    </div>
  );
}
