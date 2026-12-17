import { FormEvent, ReactNode, forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { centsToReaisLabel, reaisTextToCents } from "@/components/goal/rental-reais";
import { AnimatedFormSwitcher } from "@/components/ui/animated-form-switcher";
import { handleBackendError } from "@/lib/error-handler";
import {
  RENTAL_UNIT_LABELS, rentalCatalogKey, rentalCategoriesService,
  RentalCategory, RentalDraft, RentalRule, RentalUnit,
} from "@/services/rental-categories.service";
import { ProposalType } from "@/types/proposal";

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const asCurrency = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
const blankDraft: RentalDraft = {
  name: "", proposalType: ProposalType.EVENT, unit: "PER_PERSON", stay: false,
  rateCents: 0, minimumCents: null, minimumMinutes: null, weekdays: [0, 1, 2, 3, 4, 5, 6],
};
const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
const dayPill = "rounded-full border px-3 py-1.5 text-sm font-medium hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 aria-pressed:border-violet-300 aria-pressed:bg-violet-100 aria-pressed:text-violet-700";
const UNITS = ["PER_PERSON", "PER_HOUR", "PER_DAY", "PER_PERSON_DAY", "PER_PERSON_HOUR"] as const;
const legacyType = (stay: boolean) => stay ? ProposalType.OVERNIGHT : ProposalType.EVENT;
const weekdayKeys = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const dayNames = Object.fromEntries(weekdayKeys.map((day, index) => [day, DAYS[index]]));
export function CategoryPublicSwitch({ category, canEdit, saving, onToggle }: {
  category?: Pick<RentalCategory, "id" | "publicEnabled">;
  canEdit: boolean;
  saving: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  if (!category) return null;
  const id = `categoria-publica-${category.id}`;
  return <div className="flex w-fit items-center gap-3 rounded-lg border bg-white px-4 py-3 text-sm">
    <label htmlFor={id} className="cursor-pointer font-medium">Mostrar no formulário público</label>
    <Switch id={id} checked={category.publicEnabled} disabled={!canEdit || saving} onCheckedChange={onToggle} />
  </div>;
}

export const ruleCondition = (rule: RentalRule) => rule.startDay && rule.endDay
  ? `${rule.startDay} a ${rule.endDay}`
  : rule.affectedDays && rule.affectedDays !== "all"
    ? rule.affectedDays.split(",").map((day) => dayNames[day] ?? day).join(", ")
    : "Todos os dias disponíveis";

export type RentalEditor = { kind: "category"; draft: RentalDraft; category?: RentalCategory; linked?: boolean; copy?: string }
  | { kind: "rule"; rule: RentalRule; index: number } | { kind: "archive" };

export type RentalCategoryActions = {
  create: (linked?: boolean) => void;
  editSelected: () => void;
  addRule: (kind: RentalRule["kind"]) => void;
  editRule: (index: number) => void;
};

export function useRentalCatalog(venueId: string) {
  const client = useQueryClient();
  const queryKey = rentalCatalogKey(venueId);
  const query = useQuery({ queryKey, queryFn: () => rentalCategoriesService.list(venueId) });
  const [selectedId, select] = useState<string>();
  const [editor, setEditor] = useState<RentalEditor | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const categories = query.data?.categories.filter((item) => !item.archivedAt) ?? [];
  const selected = categories.find((item) => item.id === selectedId) ?? categories[0];
  const linked = categories.some((item) => item.usesCurrentPricing);

  useEffect(() => { select(undefined); setEditor(null); setError(""); }, [venueId]);

  function open(next: RentalEditor) {
    setError("");
    setEditor(next);
  }

  async function save(run: () => Promise<void>) {
    setSaving(true);
    setError("");
    try {
      await run();
      await client.invalidateQueries({ queryKey });
      setEditor(null);
    } catch (cause) {
      setError(handleBackendError(cause, "Confira os dados e tente novamente.").message);
    } finally {
      setSaving(false);
    }
  }

  function submitCategory(event: FormEvent, form: Extract<RentalEditor, { kind: "category" }>) {
    event.preventDefault();
    const { category, linked: useCurrentPricing, copy, draft } = form;
    void save(async () => {
      if (category) {
        await rentalCategoriesService.update(venueId, category.id, { ...draft, version: category.version });
      } else {
        const created = await rentalCategoriesService.create(venueId, {
          ...draft, useCurrentPricing, copyFromId: copy || undefined,
        });
        select(created.id);
      }
    });
  }

  function saveRule(form: Extract<RentalEditor, { kind: "rule" }>, remove = false) {
    if (!selected) return;
    const rules = [...selected.rules];
    if (remove) rules.splice(form.index, 1);
    else if (form.index < 0) rules.push(form.rule);
    else rules[form.index] = form.rule;
    void save(() => rentalCategoriesService.update(venueId, selected.id, { version: selected.version, rules }).then(() => {}));
  }

  const actions: RentalCategoryActions = {
    create: (useCurrent = false) => open({
      kind: "category",
      linked: useCurrent,
      draft: useCurrent && query.data
        ? { ...blankDraft, ...query.data.currentPricing, proposalType: legacyType(query.data.currentPricing.stay) }
        : blankDraft,
    }),
    editSelected: () => { if (selected) open({ kind: "category", draft: selected, category: selected }); },
    addRule: (kind) => open({
      kind: "rule", index: -1, rule: { kind, title: "", amount: 0, startDay: null, endDay: null, affectedDays: null },
    }),
    editRule: (index) => {
      const rule = selected?.rules[index];
      if (rule) open({ kind: "rule", rule, index });
    },
  };

  return { venueId, query, categories, selected, select, linked, editor, setEditor, saving, error, submitCategory, saveRule, save, actions };
}

export function categoryFormTitle(editor: Extract<RentalEditor, { kind: "category" }>) {
  return editor.category ? `Editar ${editor.category.name}` : "Nova categoria";
}

export function RentalCatalogDialog({ catalog }: { catalog: ReturnType<typeof useRentalCatalog> }) {
  const { editor, setEditor, saving, error, selected, saveRule, save, select } = catalog;
  const dialogEditor = editor && editor.kind !== "category" ? editor : null;
  return (
    <Dialog open={Boolean(dialogEditor)} onOpenChange={(value) => { if (!value && !saving) setEditor(null); }}>
      <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{dialogEditor?.kind === "rule" ? "Regra de preço" : "Arquivar categoria"}</DialogTitle>
          <DialogDescription>{selected?.name}</DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        {dialogEditor?.kind === "rule" && <RuleEditor editor={dialogEditor} saving={saving} setEditor={setEditor} onSave={(remove) => saveRule(dialogEditor, remove)} />}
        {editor?.kind === "archive" && selected && <Button variant="destructive" disabled={saving} onClick={() => void save(async () => {
          await rentalCategoriesService.update(catalog.venueId, selected.id, { version: selected.version, archive: true });
          select(undefined);
        })}>Confirmar arquivamento</Button>}
      </DialogContent>
    </Dialog>
  );
}

export function CategoryCatalogSurface({ catalog }: { catalog: ReturnType<typeof useRentalCatalog> }) {
  const { editor, setEditor, saving, error, submitCategory } = catalog;
  if (editor?.kind !== "category") return null;
  return <div className="rounded-lg border bg-white p-6 shadow-sm">
    <h2 className="text-xl font-semibold">{categoryFormTitle(editor)}</h2>
    <p className="mb-6 text-sm text-muted-foreground">Configure a locação oferecida pelo espaço.</p>
    {error && <p className="mb-4 text-sm text-destructive" role="alert">{error}</p>}
    <CategoryCatalogForm
      editor={editor}
      categories={catalog.categories}
      saving={saving}
      onDraft={(fields) => setEditor({ ...editor, draft: { ...editor.draft, ...fields } })}
      onCopy={(copy) => setEditor({ ...editor, copy })}
      onCancel={() => setEditor(null)}
      onSubmit={(event) => submitCategory(event, editor)}
    />
  </div>;
}

export function CategoryCatalogForm({ editor, categories, saving, onDraft, onCopy, onCancel, onSubmit }: {
  editor: Extract<RentalEditor, { kind: "category" }>;
  categories: { id: string; name: string }[];
  saving: boolean;
  onDraft: (fields: Partial<RentalDraft>) => void;
  onCopy: (copy: string) => void;
  onCancel: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  const { draft } = editor;
  const source = editor.linked || editor.category?.usesCurrentPricing;
  const allDays = draft.weekdays.length === DAYS.length;
  const toggleDay = (index: number) => onDraft({
    weekdays: draft.weekdays.includes(index) ? draft.weekdays.filter((entry) => entry !== index) : [...draft.weekdays, index],
  });
  return <form className="space-y-4" onSubmit={onSubmit}>
    {source && <p className="rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-800">
      {editor.linked
        ? "Unidade, tipo, preço e piso seguem o preço atual do espaço."
        : "Unidade e tipo seguem o preço atual do espaço."}
    </p>}
    <FormSection title="Categoria">
      <label className="grid gap-1 text-sm">Nome da categoria
        <Input required maxLength={80} value={draft.name} onChange={(event) => onDraft({ name: event.target.value })} />
      </label>
    </FormSection>
    <FormSection title="Cobrança">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Unidade de cobrança
          <Select value={draft.unit} disabled={Boolean(source)} onValueChange={(unit) => onDraft({ unit: unit as RentalUnit, minimumMinutes: null })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {(source ? [draft.unit] : UNITS).map((unit) => <SelectItem key={unit} value={unit}>{RENTAL_UNIT_LABELS[unit]}</SelectItem>)}
            </SelectContent>
          </Select>
        </label>
        <label className="grid gap-1 text-sm">Tipo operacional
          <Select value={draft.proposalType} disabled={Boolean(source)} onValueChange={(value) => {
            const proposalType = value as ProposalType;
            const stay = proposalType === ProposalType.OVERNIGHT;
            onDraft({ proposalType, stay, ...(stay && draft.unit === "PER_HOUR" ? { unit: "PER_DAY", minimumMinutes: null } : {}) });
          }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ProposalType.EVENT}>Evento</SelectItem>
              <SelectItem value={ProposalType.PRODUCTION}>Produção</SelectItem>
              <SelectItem value={ProposalType.OVERNIGHT}>Pernoite</SelectItem>
              <SelectItem value={ProposalType.OTHER}>Outro</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="grid gap-1 text-sm">Preço base
          <ReaisField cents={draft.rateCents} disabled={editor.linked} required allowZero={Boolean(source)} onCents={(cents) => onDraft({ rateCents: cents ?? 0 })} />
        </label>
        <label className="grid gap-1 text-sm">Piso padrão
          <ReaisField cents={draft.minimumCents} disabled={editor.linked} allowZero onCents={(cents) => onDraft({ minimumCents: cents })} />
          <span className="text-xs text-muted-foreground">Valor mínimo da locação, independente das horas.</span>
        </label>
        {draft.unit === "PER_HOUR" && <label className="grid gap-1 text-sm sm:col-span-2">Duração mínima (min)
          <Input type="number" min={1} max={1440} inputMode="numeric" value={draft.minimumMinutes ?? ""} onChange={(event) => onDraft({ minimumMinutes: event.target.value ? Number(event.target.value) : null })} />
          <span className="text-xs text-muted-foreground">Cobra pelo menos este tempo, mesmo se a locação for mais curta.</span>
        </label>}
      </div>
    </FormSection>
    <FormSection title="Dias">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={dayPill} aria-pressed={allDays} onClick={() => onDraft({ weekdays: [0, 1, 2, 3, 4, 5, 6] })}>Todos</button>
        {DAYS.map((day, index) => <button type="button" key={day} className={dayPill} aria-pressed={draft.weekdays.includes(index)} onClick={() => toggleDay(index)}>{day}</button>)}
      </div>
      {!draft.weekdays.length && <p className="text-sm text-destructive">Escolha ao menos um dia.</p>}
    </FormSection>
    {!editor.category && !editor.linked && categories.length > 0 && <label className="grid gap-1 text-sm">Copiar adicionais, descontos e pisos
      <Select value={editor.copy || "none"} onValueChange={(value) => onCopy(value === "none" ? "" : value)}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Começar sem regras</SelectItem>
          {categories.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </label>}
    <DialogFooter className="gap-2 sm:gap-0">
      <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>Cancelar</Button>
      <Button type="submit" disabled={!draft.weekdays.length || saving}>{saving ? "Salvando…" : "Salvar categoria"}</Button>
    </DialogFooter>
  </form>;
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3 rounded-2xl bg-muted/40 p-4">
    <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h3>
    {children}
  </section>;
}

function ReaisField({ cents, disabled, required, allowZero, onCents }: {
  cents: number | null; disabled?: boolean; required?: boolean; allowZero?: boolean; onCents: (cents: number | null) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const shown = text ?? (cents === null ? "" : centsToReaisLabel(cents));
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const current = text === null ? cents : (text.trim() === "" ? 0 : reaisTextToCents(text));
    const invalid = Boolean(required && !allowZero && !disabled && (current ?? 0) < 1);
    input.setCustomValidity(invalid ? "Informe um valor maior que zero." : "");
  }, [allowZero, cents, disabled, required, text]);
  return <div className="relative">
    <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
    <Input ref={inputRef} className="pl-9" inputMode="decimal" autoComplete="off" required={required} disabled={disabled} value={shown}
      onChange={(event) => {
        const nextText = event.target.value;
        setText(nextText);
        if (!nextText.trim()) onCents(null);
        else {
          const next = reaisTextToCents(nextText);
          if (next !== null) onCents(next);
        }
      }}
      onBlur={() => setText(null)} />
  </div>;
}

export const RentalCategoryStrip = forwardRef<RentalCategoryActions, {
  venueId: string;
  canEdit: boolean;
  children?: ReactNode;
  onSelected: (category: RentalCategory | null, state: {
    loading: boolean;
    error: string | null;
    current: { unit: RentalUnit; rateCents: number } | null;
  }) => void;
}>(function RentalCategoryStrip({ venueId, canEdit, children, onSelected }, ref) {
  const catalog = useRentalCatalog(venueId);
  const { query, categories, selected, select, linked, saving, error, save, actions } = catalog;
  const notify = useRef(onSelected);
  notify.current = onSelected;
  useImperativeHandle(ref, () => actions, [actions]);
  useEffect(() => {
    notify.current(query.isPending ? null : selected ?? null, {
      loading: query.isPending,
      error: query.isError ? "Não foi possível carregar as categorias." : null,
      current: query.data?.currentPricing ?? null,
    });
  }, [query.isPending, query.isError, query.data?.currentPricing, selected]);

  const showCategoryForm = catalog.editor?.kind === "category";
  return <>
    <AnimatedFormSwitcher
      showForm={showCategoryForm}
      list={<><div className="mb-6 space-y-3">
        {query.isError && <div className="flex flex-wrap items-center gap-3" role="alert">
          <p className="text-sm text-red-600">Não foi possível carregar as categorias.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
        </div>}
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Categorias de locação">
          {categories.map((item) => <button key={item.id} type="button" role="tab" aria-selected={selected?.id === item.id}
            onClick={() => select(item.id)}
            className="rounded-full border px-3 py-1.5 text-sm font-medium hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 aria-selected:border-violet-300 aria-selected:bg-violet-100 aria-selected:text-violet-700">
            {item.name}
          </button>)}
          {categories.length === 0 && !query.isPending && <p className="text-sm text-muted-foreground">Nenhuma categoria cadastrada.</p>}
          {canEdit && <Button type="button" variant="outline" onClick={() => actions.create(false)}>Nova categoria</Button>}
        </div>
        {!query.isPending && !linked && query.data && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3">
          <p className="text-sm text-muted-foreground">Preço atual do espaço · {asCurrency(query.data.currentPricing.rateCents)} {RENTAL_UNIT_LABELS[query.data.currentPricing.unit]}</p>
          {canEdit && <Button type="button" variant="outline" onClick={() => actions.create(true)}>Criar categoria com este preço</Button>}
        </div>}
        {error && !catalog.editor && <p className="text-sm text-destructive" role="alert">{error}</p>}
        {selected && <CategoryPublicSwitch category={selected} canEdit={canEdit} saving={saving}
          onToggle={(enabled) => { void save(() => rentalCategoriesService.update(venueId, selected.id, { version: selected.version, publicEnabled: enabled })); }} />}
      </div>
      {children}
      </>}
      form={<CategoryCatalogSurface catalog={catalog} />}
    />
    <RentalCatalogDialog catalog={catalog} />
  </>;
});

function RuleEditor({ editor, saving, setEditor, onSave }: {
  editor: Extract<RentalEditor, { kind: "rule" }>; saving: boolean; setEditor: (value: RentalEditor) => void; onSave: (remove?: boolean) => void;
}) {
  const { rule } = editor;
  const isMinimum = rule.kind === "MINIMUM";
  const [condition, setCondition] = useState(isMinimum || rule.startDay ? "period" : rule.affectedDays && rule.affectedDays !== "all" ? "weekdays" : "all");
  const change = (fields: Partial<RentalRule>) => setEditor({ ...editor, rule: { ...rule, ...fields } });
  return <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
    <label className="grid gap-1 text-sm">Nome
      <Input required maxLength={120} value={rule.title} onChange={(event) => change({ title: event.target.value })} />
    </label>
    <label className="grid gap-1 text-sm">{isMinimum ? "Preço mínimo (R$)" : "Ajuste (%)"}
      <Input type="number" required min={isMinimum ? 0.01 : 1} step={isMinimum ? 0.01 : 1} max={rule.kind === "DISCOUNT" ? 100 : undefined}
        value={isMinimum ? rule.amount / 100 : rule.amount}
        onChange={(event) => change({ amount: Math.round(Number(event.target.value) * (isMinimum ? 100 : 1)) })} />
    </label>
    {!isMinimum && <label className="grid gap-1 text-sm">Aplicar em
      <select className={selectClass} value={condition} onChange={(event) => {
        setCondition(event.target.value);
        change({ startDay: null, endDay: null, affectedDays: event.target.value === "weekdays" ? "monday" : null });
      }}>
        <option value="all">Todos os dias disponíveis</option><option value="weekdays">Dias da semana</option><option value="period">Período do ano</option>
      </select>
    </label>}
    {condition === "period" && <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">Início (dd/mm)<Input required placeholder="01/12" maxLength={5} value={rule.startDay ?? ""} onChange={(event) => change({ startDay: event.target.value })} /></label>
      <label className="grid gap-1 text-sm">Fim (dd/mm)<Input required placeholder="31/12" maxLength={5} value={rule.endDay ?? ""} onChange={(event) => change({ endDay: event.target.value })} /></label>
    </div>}
    {condition === "weekdays" && <fieldset className="flex flex-wrap gap-3">
      <legend className="mb-2 text-sm">Dias da semana</legend>
      {weekdayKeys.map((day, index) => {
        const checked = rule.affectedDays?.split(",").includes(day) ?? false;
        return <label className="flex items-center gap-1 text-sm" key={day}><input type="checkbox" checked={checked} onChange={() => {
          const chosen = rule.affectedDays?.split(",").filter(Boolean) ?? [];
          change({ affectedDays: (checked ? chosen.filter((value) => value !== day) : [...chosen, day]).join(",") || null });
        }} />{DAYS[index]}</label>;
      })}
    </fieldset>}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={saving || (condition === "weekdays" && !rule.affectedDays)}>Salvar regra</Button>
      {editor.index >= 0 && <Button type="button" variant="outline" onClick={() => onSave(true)} disabled={saving}>Remover regra</Button>}
    </div>
  </form>;
}
