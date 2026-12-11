import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { requiredServiceIds } from "@/lib/required-service-ids";
import { NegotiatedPriceField } from "@/components/proposal/NegotiatedPriceField";
import { serviceUnitLabel } from "@/lib/service-price-label";
import { ServiceArtwork, ServiceMenu, ServicePricingType } from "@/types/service";
import { cn } from "@/lib/utils";

export function ServiceChoicesSkeleton() {
  return (
    <div role="status" aria-busy="true" className="mt-2 divide-y overflow-hidden rounded-lg border">
      <span className="sr-only">Carregando serviços...</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="px-3 py-2.5">
          <Skeleton className="h-12 motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export type DashboardServiceChoice = {
  id: string;
  name: string;
  price: number;
  pricingType?: ServicePricingType | null;
  menu?: ServiceMenu | null;
  gallery?: ServiceArtwork[] | null;
  rpaRequired?: boolean;
  rpaMinPeople?: number | null;
};

function requiredCopy(service: DashboardServiceChoice) {
  if (!service.rpaRequired || !service.rpaMinPeople) return "";
  if (service.rpaMinPeople === 1) return "Obrigatório a partir de 1 pessoa.";
  return `Obrigatório a partir de ${service.rpaMinPeople} pessoas.`;
}

type DashboardServiceChoicesProps = {
  services: DashboardServiceChoice[];
  guestNumber: number;
  selectedIds: string[];
  hoursInput: Record<string, string>;
  hourErrors: Record<string, string>;
  onToggle: (serviceId: string, checked: boolean) => void;
  onHoursChange: (serviceId: string, value: string) => void;
  priceInputs?: Record<string, string>;
  onPriceChange?: (serviceId: string, value: string | undefined) => void;
  courtesyInput?: Record<string, string>;
  courtesyErrors?: Record<string, string>;
  onCourtesyChange?: (serviceId: string, value: string) => void;
};

type CourtesyFieldProps = {
  service: DashboardServiceChoice;
  value: string;
  error?: string;
  onChange: (serviceId: string, value: string) => void;
};

function QuantityControl({ id, label, value, invalid, error, onChange }: {
  id: string;
  label: string;
  value: string;
  invalid?: boolean;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-2">
      <label htmlFor={id} className="text-right text-xs text-muted-foreground">{label}</label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        className="h-8 w-full rounded-md border bg-transparent px-2 text-center text-sm"
        value={value}
        aria-invalid={Boolean(invalid)}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <p role="alert" className="col-span-2 text-right text-xs text-red-500">{error}</p>}
    </div>
  );
}

function CourtesyField({ service, value, error, onChange }: CourtesyFieldProps) {
  const id = `dashboard-service-courtesy-${service.id}`;
  if (service.pricingType !== "PER_HOUR" && service.pricingType !== "PER_PERSON") {
    return (
      <label htmlFor={id} className="flex h-8 items-center justify-end gap-2 text-xs">
        <input
          id={id}
          type="checkbox"
          checked={value === "1"}
          onChange={(event) => onChange(service.id, event.target.checked ? "1" : "")}
        />
        Cortesia
      </label>
    );
  }

  const label = service.pricingType === "PER_HOUR" ? "Horas de cortesia" : "Pessoas de cortesia";
  return (
    <QuantityControl
      id={id}
      label={label}
      value={value}
      invalid={Boolean(error)}
      error={error}
      onChange={(next) => onChange(service.id, next)}
    />
  );
}

export function DashboardServiceChoices({
  services,
  guestNumber,
  selectedIds,
  hoursInput,
  hourErrors,
  onToggle,
  onHoursChange,
  courtesyInput = {},
  courtesyErrors = {},
  onCourtesyChange,
  priceInputs = {},
  onPriceChange,
}: DashboardServiceChoicesProps) {
  const [priceEditing, setPriceEditing] = useState<Record<string, boolean>>({});
  const requiredIds = requiredServiceIds(services, guestNumber);
  const ordered = [...services].sort((a, b) => {
    const minA = a.rpaRequired && a.rpaMinPeople ? a.rpaMinPeople : Number.POSITIVE_INFINITY;
    const minB = b.rpaRequired && b.rpaMinPeople ? b.rpaMinPeople : Number.POSITIVE_INFINITY;
    return minA - minB;
  });

  if (ordered.length === 0) {
    return <div className="text-sm text-gray-500 mt-2">Nenhum serviço disponível</div>;
  }

  return (
    <div className="mt-2 divide-y overflow-hidden rounded-lg border">
      {ordered.map((service) => {
        const isRequired = requiredIds.includes(service.id);
        const checked = selectedIds.includes(service.id);
        const asksHours = service.pricingType === "PER_HOUR" && checked;
        const asksCourtesy = checked && Boolean(onCourtesyChange);
        const showPrice = checked && Boolean(onPriceChange);
        const priceOpen = showPrice && (priceInputs[service.id] !== undefined || Boolean(priceEditing[service.id]));
        const requiredText = requiredCopy(service);
        const reference = serviceUnitLabel(service.price, service.pricingType);
        return (
          <div key={service.id} className="space-y-2 px-3 py-2.5">
            <div className={cn(
              "grid items-start gap-x-4 gap-y-2",
              showPrice ? "sm:grid-cols-[minmax(0,1fr)_13.5rem_8.75rem]" : asksHours || asksCourtesy ? "sm:grid-cols-[minmax(0,1fr)_13.5rem]" : undefined,
            )}>
              <label className="flex min-w-0 items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  checked={checked}
                  disabled={isRequired}
                  onChange={(event) => {
                    if (!isRequired) onToggle(service.id, event.target.checked);
                  }}
                />
                <span className="min-w-0 text-sm">
                  <span className={isRequired ? "font-medium" : undefined}>{service.name}</span>
                  <span className="text-xs text-gray-500"> ({reference})</span>
                  {requiredText && <span className="text-xs text-gray-500"> {requiredText}</span>}
                </span>
              </label>
              {(asksHours || asksCourtesy || showPrice) && (
                <div className="flex flex-wrap items-start justify-end gap-x-4 gap-y-2 sm:contents">
                  {(asksHours || asksCourtesy) ? (
                    <div className="flex w-full min-w-0 max-w-[13.5rem] flex-col gap-1 sm:max-w-none">
                      {asksHours && (
                        <QuantityControl
                          id={`dashboard-service-hours-${service.id}`}
                          label="Quantas horas?"
                          value={hoursInput[service.id] ?? ""}
                          invalid={Boolean(hourErrors[service.id])}
                          error={hourErrors[service.id]}
                          onChange={(value) => onHoursChange(service.id, value)}
                        />
                      )}
                      {asksCourtesy && onCourtesyChange && (
                        <CourtesyField
                          service={service}
                          value={courtesyInput[service.id] ?? ""}
                          error={courtesyErrors[service.id]}
                          onChange={onCourtesyChange}
                        />
                      )}
                    </div>
                  ) : <div className="hidden sm:block" />}
                  {showPrice && (priceOpen ? <div className="hidden sm:block" /> : onPriceChange && (
                    <div className="flex justify-end">
                      <NegotiatedPriceField
                        item={service.name}
                        reference={reference}
                        value={undefined}
                        expanded={false}
                        triggerClassName="h-8 px-2 text-xs font-normal"
                        onExpandedChange={(open) => {
                          if (open) setPriceEditing((current) => ({ ...current, [service.id]: true }));
                        }}
                        onChange={(value) => onPriceChange(service.id, value)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
            {priceOpen && onPriceChange && (
              <NegotiatedPriceField
                item={service.name}
                reference={reference}
                value={priceInputs[service.id]}
                expanded
                onExpandedChange={(open) => {
                  if (!open) setPriceEditing((current) => ({ ...current, [service.id]: false }));
                }}
                onChange={(value) => onPriceChange(service.id, value)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
