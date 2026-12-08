import { FormEvent, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { handleBackendError } from "@/lib/error-handler";
import {
  RENTAL_UNIT_LABELS, rentalCatalogKey, rentalCategoriesService,
  RentalCategory, RentalDraft, RentalRule, RentalUnit,
} from "@/services/rental-categories.service";
import { ProposalType } from "@/types/proposal";

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const RULE_GROUPS = [
  { kind: "SURCHARGE", title: "Adicionais", add: "Adicionar adicional" },
  { kind: "DISCOUNT", title: "Descontos", add: "Adicionar desconto" },
  { kind: "MINIMUM", title: "Preços mínimos por período", add: "Adicionar piso" },
] as const;
const asCurrency = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
const blankDraft: RentalDraft = {
  name: "", proposalType: ProposalType.EVENT, unit: "PER_PERSON", stay: false,
  rateCents: 0, minimumCents: null, minimumMinutes: null, weekdays: [0, 1, 2, 3, 4, 5, 6],
};
const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
const legacyType = (stay: boolean) => stay ? ProposalType.OVERNIGHT : ProposalType.EVENT;
const ruleCondition = (rule: RentalRule) => rule.startDay && rule.endDay
  ? `${rule.startDay} a ${rule.endDay}`
  : rule.affectedDays && rule.affectedDays !== "all"
    ? rule.affectedDays.split(",").map((day) => dayNames[day] ?? day).join(", ")
    : "Todos os dias disponíveis";
const weekdayKeys = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const dayNames = Object.fromEntries(weekdayKeys.map((day, index) => [day, DAYS[index]]));

type Editor = { kind: "category"; draft: RentalDraft; category?: RentalCategory; linked?: boolean; copy?: string }
  | { kind: "rule"; rule: RentalRule; index: number } | { kind: "archive" };

export function RentalCategoriesPanel({ venueId, canEdit, onOpenCurrent }: { venueId: string; canEdit: boolean; onOpenCurrent: () => void }) {
  const client = useQueryClient();
  const queryKey = rentalCatalogKey(venueId);
  const query = useQuery({ queryKey, queryFn: () => rentalCategoriesService.list(venueId) });
  const [selectedId, select] = useState<string>();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const categories = query.data?.categories.filter((item) => !item.archivedAt) ?? [];
  const selected = categories.find((item) => item.id === selectedId) ?? categories[0];
  const linked = categories.some((item) => item.usesCurrentPricing);

  useEffect(() => { select(undefined); setEditor(null); setError(""); }, [venueId]);

  function open(next: Editor) {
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

  function submitCategory(event: FormEvent, form: Extract<Editor, { kind: "category" }>) {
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

  function saveRule(form: Extract<Editor, { kind: "rule" }>, remove = false) {
    if (!selected) return;
    const rules = [...selected.rules];
    if (remove) rules.splice(form.index, 1);
    else if (form.index < 0) rules.push(form.rule);
    else rules[form.index] = form.rule;
    void save(() => rentalCategoriesService.update(venueId, selected.id, { version: selected.version, rules }).then(() => {}));
  }

  if (query.isPending) return <p role="status">Carregando categorias…</p>;
  if (query.isError) {
    return <div className="space-y-3" role="alert">
      <p>Não foi possível carregar as categorias.</p>
      <Button variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
      <Button variant="ghost" onClick={onOpenCurrent}>Preço atual do espaço</Button>
    </div>;
  }
  const current = query.data.currentPricing;
  const categoryTitle = editor?.kind === "category" ? (editor.category ? `Editar ${editor.category.name}` : "Nova categoria") : "";

  return <section className="space-y-4">
    {error && !editor && <p className="text-sm text-destructive" role="alert">{error}</p>}
    <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <nav aria-label="Categorias de locação" className="space-y-2 rounded-xl border bg-card p-4">
        <h2 className="text-sm font-semibold">Categorias de locação</h2>
        {categories.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma categoria cadastrada.</p>}
        {categories.map((item) => <button key={item.id} type="button" onClick={() => select(item.id)}
          aria-pressed={selected?.id === item.id}
          className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-muted aria-pressed:bg-primary/10 aria-pressed:text-primary">
          <span className="block font-medium">{item.name}</span>
          <span className="text-xs text-muted-foreground">{asCurrency(item.rateCents)} {RENTAL_UNIT_LABELS[item.unit]}</span>
        </button>)}
        {canEdit && <Button className="w-full" onClick={() => open({ kind: "category", draft: blankDraft })}>Nova categoria</Button>}
      </nav>
      <div className="space-y-4">
        {!linked && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
          <div><h2 className="font-semibold">Preço atual do espaço</h2><p className="text-sm text-muted-foreground">{asCurrency(current.rateCents)} {RENTAL_UNIT_LABELS[current.unit]}</p></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={onOpenCurrent}>Abrir preço atual</Button>
            {canEdit && <Button variant="outline" onClick={() => open({
              kind: "category", linked: true, draft: { ...blankDraft, ...current, proposalType: legacyType(current.stay) },
            })}>Criar categoria com este preço</Button>}
          </div>
        </div>}
        {selected && <article className="space-y-4 rounded-xl border bg-card p-4 sm:p-6" aria-labelledby="selected-rental-category">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold" id="selected-rental-category">{selected.name}</h2>
              {selected.usesCurrentPricing && <p className="text-sm text-muted-foreground">Usa o preço atual</p>}
            </div>
            {canEdit && <Button variant="outline" onClick={() => open({ kind: "category", draft: selected, category: selected })}>Editar preço e dias</Button>}
          </div>
          <dl className="flex flex-wrap gap-x-8 gap-y-3 rounded-lg bg-muted/50 p-3">
            <div><dt className="text-xs text-muted-foreground">Preço base</dt><dd className="font-medium">{asCurrency(selected.rateCents)} {RENTAL_UNIT_LABELS[selected.unit]}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Dias disponíveis</dt><dd>{selected.weekdays.length === 7 ? "Todos os dias" : selected.weekdays.map((day) => DAYS[day]).join(", ")}</dd></div>
            {selected.minimumMinutes && <div><dt className="text-xs text-muted-foreground">Duração mínima</dt><dd>{selected.minimumMinutes} min</dd></div>}
            <div><dt className="text-xs text-muted-foreground">Piso padrão</dt><dd>{selected.minimumCents ? asCurrency(selected.minimumCents) : "Sem piso"}</dd></div>
          </dl>
          {RULE_GROUPS.map(({ kind, title, add }) => {
            const entries = selected.rules.map((rule, index) => ({ rule, index })).filter(({ rule }) => rule.kind === kind);
            return <section key={kind} className="space-y-2 border-b pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{title}</h3>
                {canEdit && <Button size="sm" variant="ghost" onClick={() => open({
                  kind: "rule", index: -1, rule: { kind, title: "", amount: 0, startDay: null, endDay: null, affectedDays: null },
                })}>{add}</Button>}
              </div>
              {!entries.length && <p className="text-sm text-muted-foreground">Nenhuma regra cadastrada.</p>}
              {entries.map(({ rule, index }) => <div key={index} className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <div><p className="font-medium">{rule.title}</p><p className="text-muted-foreground">{ruleCondition(rule)}</p></div>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">{kind === "MINIMUM" ? asCurrency(rule.amount) : `${kind === "DISCOUNT" ? "−" : "+"}${rule.amount}%`}</span>
                  {canEdit && <Button size="sm" variant="ghost" onClick={() => open({ kind: "rule", rule, index })} aria-label={`Editar ${rule.title}`}>Editar</Button>}
                </div>
              </div>)}
            </section>;
          })}
          {canEdit && <Button variant="ghost" onClick={() => open({ kind: "archive" })}>Arquivar categoria</Button>}
        </article>}
      </div>
    </div>
    {categories.length > 0 && <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={query.data.publicEnabled} disabled={!canEdit || saving}
        onChange={(event) => { const enabled = event.target.checked; void save(() => rentalCategoriesService.publicEnabled(venueId, enabled)); }} />
      Mostrar categorias no formulário público
    </label>}
    <Dialog open={Boolean(editor)} onOpenChange={(value) => { if (!value && !saving) setEditor(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogTitle>{editor?.kind === "category" ? categoryTitle : editor?.kind === "rule" ? "Regra de preço" : "Arquivar categoria"}</DialogTitle>
        <DialogDescription>{editor?.kind === "category" ? "Configure a locação oferecida pelo espaço." : selected?.name}</DialogDescription>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        {editor?.kind === "category" && (() => {
          const { draft } = editor;
          const edit = (fields: Partial<RentalDraft>) => setEditor({ ...editor, draft: { ...draft, ...fields } });
          const source = editor.linked || editor.category?.usesCurrentPricing;
          return <form className="space-y-4" onSubmit={(event) => submitCategory(event, editor)}>
            <label className="grid gap-1 text-sm">Nome da categoria
              <Input required maxLength={80} value={draft.name} onChange={(event) => edit({ name: event.target.value })} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm">Unidade de cobrança
                <select className={selectClass} value={draft.unit} disabled={source} onChange={(event) => edit({ unit: event.target.value as RentalUnit, minimumMinutes: null })}>
                  {(source ? [draft.unit] : ["PER_PERSON", "PER_HOUR", "PER_DAY", "PER_PERSON_DAY", "PER_PERSON_HOUR"] as const).map((unit) => <option key={unit} value={unit}>{RENTAL_UNIT_LABELS[unit]}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm">Tipo operacional
                <select className={selectClass} value={draft.proposalType} onChange={(event) => {
                  const proposalType = event.target.value as ProposalType;
                  const stay = proposalType === ProposalType.OVERNIGHT;
                  edit({ proposalType, stay, ...(stay && draft.unit === "PER_HOUR" ? { unit: "PER_DAY", minimumMinutes: null } : {}) });
                }} disabled={source}>
                  <option value={ProposalType.EVENT}>Evento</option><option value={ProposalType.PRODUCTION}>Produção</option>
                  <option value={ProposalType.OVERNIGHT}>Pernoite</option><option value={ProposalType.OTHER}>Outro</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm">Preço base (R$)
                <Input type="number" min={source ? 0 : 0.01} step="0.01" value={draft.rateCents / 100} disabled={editor.linked}
                  onChange={(event) => edit({ rateCents: Math.round(Number(event.target.value) * 100) })} required />
              </label>
              <label className="grid gap-1 text-sm">Piso padrão (R$)
                <Input type="number" min={0} step="0.01" disabled={editor.linked} value={draft.minimumCents === null ? "" : draft.minimumCents / 100}
                  onChange={(event) => edit({ minimumCents: event.target.value === "" ? null : Math.round(Number(event.target.value) * 100) })} />
              </label>
              {draft.unit === "PER_HOUR" && <label className="grid gap-1 text-sm">Duração mínima (min)
                <Input type="number" min={1} max={1440} value={draft.minimumMinutes ?? ""} onChange={(event) => edit({ minimumMinutes: event.target.value ? Number(event.target.value) : null })} />
              </label>}
            </div>
            <fieldset className="space-y-2"><legend className="text-sm">Dias disponíveis</legend>
              <div className="flex flex-wrap gap-3">{DAYS.map((day, index) => <label className="flex items-center gap-1.5 text-sm" key={day}>
                <input type="checkbox" checked={draft.weekdays.includes(index)} onChange={() => edit({
                  weekdays: draft.weekdays.includes(index) ? draft.weekdays.filter((entry) => entry !== index) : [...draft.weekdays, index],
                })} />{day}
              </label>)}</div>
            </fieldset>
            {!editor.category && !editor.linked && categories.length > 0 && <label className="grid gap-1 text-sm">Copiar adicionais, descontos e pisos
              <select className={selectClass} value={editor.copy ?? ""} onChange={(event) => setEditor({ ...editor, copy: event.target.value })}>
                <option value="">Começar sem regras</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>}
            <Button type="submit" disabled={!draft.weekdays.length || saving}>Salvar categoria</Button>
          </form>;
        })()}
        {editor?.kind === "rule" && <RuleEditor editor={editor} saving={saving} setEditor={setEditor} onSave={(remove) => saveRule(editor, remove)} />}
        {editor?.kind === "archive" && selected && <Button variant="destructive" disabled={saving} onClick={() => void save(async () => {
          await rentalCategoriesService.update(venueId, selected.id, { version: selected.version, archive: true });
          select(undefined);
        })}>Confirmar arquivamento</Button>}
      </DialogContent>
    </Dialog>
  </section>;
}

function RuleEditor({ editor, saving, setEditor, onSave }: {
  editor: Extract<Editor, { kind: "rule" }>; saving: boolean; setEditor: (value: Editor) => void; onSave: (remove?: boolean) => void;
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
