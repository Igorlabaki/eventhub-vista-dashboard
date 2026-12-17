import { ReactNode, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useRentalChoices } from "@/hooks/venue/queries/rentalCategories";
import { RENTAL_UNIT_LABELS, RentalChoice } from "@/services/rental-categories.service";

export function RentalCategoryPicker({ venueId, isPublic = false, children }: {
  venueId: string;
  isPublic?: boolean;
  children: (category?: RentalChoice, categoryField?: ReactNode) => ReactNode;
}) {
  const id = useId();
  const choices = useRentalChoices(venueId, isPublic);
  const [selectedId, setSelectedId] = useState<string>();
  const publicSelect = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (selectedId !== undefined) publicSelect.current?.focus({ preventScroll: true });
  }, [selectedId]);

  if (choices.isPending) return (
    <div role="status" aria-busy="true" className="space-y-2">
      <span className="sr-only">Carregando opções de locação…</span>
      {[0, 1, 2].map((item) => <Skeleton key={item} className="h-10 motion-reduce:animate-none" />)}
    </div>
  );
  if (choices.isError) return <div className="space-y-2" role="alert">
    <p>Não foi possível carregar as opções de locação.</p>
    <Button type="button" variant="outline" onClick={() => void choices.refetch()}>Tentar novamente</Button>
  </div>;
  const choicesAvailable = choices.data;
  const currentPricing = !isPublic && choicesAvailable.length > 0 && !choicesAvailable.some((item) => item.usesCurrentPricing);
  const preferred = isPublic ? choicesAvailable[0]?.id
    : choicesAvailable.find((item) => item.usesCurrentPricing)?.id ?? (currentPricing ? "" : choicesAvailable[0]?.id);
  const selected = !isPublic || choicesAvailable.some((item) => item.id === selectedId)
    ? selectedId ?? preferred ?? ""
    : preferred ?? "";
  const category = choicesAvailable.find((item) => item.id === selected);
  if (isPublic) {
    const categoryField = category && (
      <div className="space-y-2">
        <label htmlFor={id} className="text-sm font-medium">Categoria de locação</label>
        {choicesAvailable.length === 1 ? (
          <Input id={id} readOnly value={`${category.name} · ${RENTAL_UNIT_LABELS[category.unit]}`} />
        ) : (
          <select
            id={id}
            ref={publicSelect}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ backgroundColor: "var(--field-bg, hsl(var(--background)))", color: "var(--field-text, hsl(var(--foreground)))" }}
            value={selected}
            onChange={(event) => setSelectedId(event.target.value)}
          >
            {choicesAvailable.map((item) => (
              <option key={item.id} value={item.id}>{item.name} · {RENTAL_UNIT_LABELS[item.unit]}</option>
            ))}
          </select>
        )}
      </div>
    );
    return <div key={selected}>{children(category, categoryField)}</div>;
  }

  return <div className="w-full space-y-4">
    {choicesAvailable.length > 0 && (choicesAvailable.length > 1 || currentPricing ? (
      <div className="mx-auto grid w-full max-w-md gap-1.5 rounded-lg border bg-card p-3 text-card-foreground">
        <label htmlFor={id} className="text-sm font-medium">Categoria de locação</label>
        <select id={id} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={selected}
          onChange={(event) => setSelectedId(event.target.value)}>
          {currentPricing && <option value="">Preço atual do espaço</option>}
          {choicesAvailable.map((item) => <option key={item.id} value={item.id}>{item.name} · {RENTAL_UNIT_LABELS[item.unit]}</option>)}
        </select>
      </div>
    ) : category && (
      <p className="text-center text-sm font-medium">{category.name} · {RENTAL_UNIT_LABELS[category.unit]}</p>
    ))}
    <div key={category?.id ?? "current-price"}>{children(category)}</div>
  </div>;
}
