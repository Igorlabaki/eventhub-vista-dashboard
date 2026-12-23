import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type ExportSectionOption<T extends string> = { value: T; label: string };

export function ExportReportsForm<T extends string>({
  sections,
  selected,
  periodLabel,
  generating,
  error,
  onToggle,
  onToggleAll,
  onGenerate,
}: {
  sections: readonly ExportSectionOption<T>[];
  selected: readonly T[];
  periodLabel: string;
  generating: boolean;
  error: string | null;
  onToggle: (value: T) => void;
  onToggleAll: () => void;
  onGenerate: () => void;
}) {
  const allSelected = sections.length > 0 && sections.every((section) => selected.includes(section.value));
  const canGenerate = selected.length > 0 && !generating;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Período: {periodLabel}</p>
      <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
        <Checkbox
          checked={allSelected}
          onCheckedChange={() => onToggleAll()}
          disabled={generating}
          aria-label="Todos"
        />
        Todos
      </label>
      <ul className="space-y-2">
        {sections.map((section) => (
          <li key={section.value}>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <Checkbox
                checked={selected.includes(section.value)}
                onCheckedChange={() => onToggle(section.value)}
                disabled={generating}
                aria-label={section.label}
              />
              {section.label}
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <Button type="button" className="w-full" disabled={!canGenerate} onClick={onGenerate}>
        {generating ? "Gerando PDF…" : error ? "Tentar de novo" : "Gerar PDF"}
      </Button>
    </div>
  );
}

export function ExportReportsButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="outline" className="shrink-0" onClick={onClick}>
      <Download className="h-4 w-4" aria-hidden />
      Exportar
    </Button>
  );
}

export function ExportReportsDialog<T extends string>({
  open,
  onOpenChange,
  sections,
  periodLabel,
  generating,
  error,
  onGenerate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: readonly ExportSectionOption<T>[];
  periodLabel: string;
  generating: boolean;
  error: string | null;
  onGenerate: (selected: T[]) => void;
}) {
  const [selected, setSelected] = useState<T[]>([]);

  useEffect(() => {
    if (open) setSelected([]);
  }, [open]);

  const toggle = (value: T) => {
    setSelected((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  };

  const toggleAll = () => {
    setSelected((current) => current.length === sections.length ? [] : sections.map((section) => section.value));
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!generating) onOpenChange(next); }}>
      <DialogContent className="w-[92%] max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Exportar relatórios</DialogTitle>
          <DialogDescription>Escolha as seções que entram no PDF deste período.</DialogDescription>
        </DialogHeader>
        <ExportReportsForm
          sections={sections}
          selected={selected}
          periodLabel={periodLabel}
          generating={generating}
          error={error}
          onToggle={toggle}
          onToggleAll={toggleAll}
          onGenerate={() => onGenerate(selected)}
        />
        <DialogFooter>
          <Button type="button" variant="outline" disabled={generating} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
