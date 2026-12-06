import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function negotiatedPriceCents(value: string): number | undefined {
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(value.trim())) return undefined;
  const cents = Math.round(Number(value.replace(",", ".")) * 100);
  return cents >= 1 && cents <= 2147483647 ? cents : undefined;
}

export function NegotiatedPriceField({ item, reference, value, onChange, expanded, onExpandedChange, triggerClassName }: {
  item: string;
  reference?: string;
  value?: string;
  onChange: (value: string | undefined) => void;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  triggerClassName?: string;
}) {
  const id = useId();
  const [internalEditing, setInternalEditing] = useState(false);
  const editing = onExpandedChange ? Boolean(expanded) : internalEditing;
  const setEditing = (next: boolean) => {
    if (onExpandedChange) onExpandedChange(next);
    else setInternalEditing(next);
  };
  const error = value !== undefined && negotiatedPriceCents(value) === undefined;
  if (!editing && value === undefined) {
    return (
      <Button type="button" variant="ghost" size="sm" aria-label={`Ajustar preço de ${item}`}
        className={triggerClassName}
        onClick={() => setEditing(true)}>
        Ajustar preço
      </Button>
    );
  }

  return (
    <div className="w-full space-y-2 rounded-md border p-3">
      <Label htmlFor={id}>Preço negociado · {item}</Label>
      <Input id={id} inputMode="decimal" value={value ?? ""} placeholder="R$"
        aria-invalid={error} aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.value)} />
      <p id={`${id}-hint`} className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
        {error ? "Informe um valor maior que zero em reais, com até duas casas decimais."
          : reference ? `Valor automático: ${reference}` : "Informe o valor unitário em reais."}
      </p>
      <Button type="button" variant="ghost" size="sm" onClick={() => { onChange(undefined); setEditing(false); }}>
        Restaurar preço da tabela
      </Button>
    </div>
  );
}
