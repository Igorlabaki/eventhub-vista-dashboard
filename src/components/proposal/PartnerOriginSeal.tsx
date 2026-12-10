import { PartnerOrigin } from "@/lib/partner-origin";

export function PartnerOriginSeal({
  origin,
  onFilter,
}: {
  origin: PartnerOrigin;
  onFilter?: (origin: PartnerOrigin) => void;
}) {
  const label = origin.sellerId ? `Via vendedor · ${origin.name}` : `Indicado por ${origin.name}`;
  if (!onFilter) {
    return (
      <span className="mt-1 inline-flex max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
        {label}
      </span>
    );
  }
  return (
    <button
      type="button"
      className="mt-1 inline-flex max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 text-left text-xs font-medium text-slate-700"
      onClick={(event) => {
        event.stopPropagation();
        onFilter(origin);
      }}
    >
      {label}
    </button>
  );
}

export function PartnerOriginChip({ name, onClear }: { name: string; onClear: () => void }) {
  return (
    <div className="mb-3 flex max-w-full flex-wrap items-center gap-2">
      <span className="min-w-0 truncate text-sm text-slate-700">Origem: {name}</span>
      <button type="button" className="text-sm font-medium text-primary underline" onClick={onClear}>
        Limpar origem
      </button>
    </div>
  );
}
