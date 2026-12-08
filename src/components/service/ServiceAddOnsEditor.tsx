import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ServiceAddOn } from "@/types/service";

export function ServiceAddOnsEditor({ value, guestCount, onChange }: {
  value: ServiceAddOn[];
  guestCount: number;
  onChange: (items: ServiceAddOn[]) => void;
}) {
  return <fieldset className="space-y-2">
    <legend className="text-sm font-medium">Adicionais cobrados</legend>
    {value.map((item, index) => {
      const update = (patch: Partial<ServiceAddOn>) =>
        onChange(value.map((entry, position) => position === index ? { ...entry, ...patch } : entry));
      return <div key={index} className="grid gap-2 rounded-md border p-2 sm:grid-cols-2">
        <label>Nome<Input maxLength={120} value={item.name} onChange={(e) => update({ name: e.target.value })} /></label>
        <label>Forma de cobrança
          <select className="h-10 w-full rounded-md border bg-background px-2" value={item.pricingType} onChange={(e) => {
            const pricingType = e.target.value === "PER_PERSON" ? "PER_PERSON" : "FIXED";
            update({ pricingType, quantity: pricingType === "FIXED" ? 1 : guestCount });
          }}>
            <option value="FIXED">Valor fixo</option>
            <option value="PER_PERSON">Por pessoa</option>
          </select>
        </label>
        <label>Valor unitário (R$)<Input type="number" min={0} step={0.01} value={item.unitPriceCents / 100}
          onChange={(e) => update({ unitPriceCents: Math.round(Number(e.target.value) * 100) })} /></label>
        {item.pricingType === "PER_PERSON" && <label>Quantidade cobrada<Input type="number" min={0} max={guestCount}
          value={item.quantity} onChange={(e) => update({ quantity: Number(e.target.value) })} /></label>}
        <Button type="button" variant="ghost" onClick={() => onChange(value.filter((_, position) => position !== index))}>
          Remover adicional
        </Button>
      </div>;
    })}
    <Button type="button" variant="outline" disabled={value.length >= 50}
      onClick={() => onChange([...value, { name: "", pricingType: "FIXED", unitPriceCents: 0, quantity: 1 }])}>
      Adicionar cobrança
    </Button>
  </fieldset>;
}
