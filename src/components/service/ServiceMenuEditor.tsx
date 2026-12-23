import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ServiceArtwork, ServiceMenu, ServiceMenuItem } from "@/types/service";

interface Props {
  value: ServiceMenu;
  onChange: (menu: ServiceMenu) => void;
  gallery?: ServiceArtwork[];
  renderPhoto?: (id: string) => ReactNode;
  eventOnly?: boolean;
  disabled?: boolean;
}

type ItemEdit = {
  section: number;
  item?: number;
  replacing?: string;
  value: ServiceMenuItem;
};

export function identifyMenu(menu: ServiceMenu, copy = false): ServiceMenu {
  return menu.map((section) => ({
    ...section,
    id: copy ? crypto.randomUUID() : section.id ?? crypto.randomUUID(),
    items: section.items.map((item) => ({ ...item, id: copy ? crypto.randomUUID() : item.id ?? crypto.randomUUID() })),
  }));
}

export function menuValidationMessage(menu: ServiceMenu) {
  if (menu.some((section) => !section.name.trim())) return "Informe o nome de cada seção do cardápio.";
  if (menu.some((section) => !section.items.length)) return "Adicione um prato às seções vazias ou remova essas seções.";
  if (menu.some((section) => section.items.some((item) => !item.name.trim()))) return "Informe o nome de cada prato.";
  return "";
}

export function removeUnavailableMenuPhotos(menu: ServiceMenu, gallery: ServiceArtwork[]) {
  const allowed = new Set(gallery.filter((art) => art.mimeType === "image/webp").map((art) => art.id));
  return menu.map((section) => ({
    ...section,
    items: section.items.map(({ photoArtworkId, ...item }) =>
      photoArtworkId && allowed.has(photoArtworkId) ? { ...item, photoArtworkId } : item),
  }));
}

function moved<T,>(items: T[], from: number, to: number) {
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

function MoveButtons({ label, index, length, onMove, disabled }: {
  label: string;
  index: number;
  length: number;
  onMove: (next: number) => void;
  disabled?: boolean;
}) {
  return <div className="flex shrink-0 items-center">
    <Button type="button" size="icon" variant="ghost" className="h-9 w-9" aria-label={`Mover ${label} para cima`}
      disabled={disabled || !index} onClick={() => onMove(index - 1)}><ArrowUp className="h-4 w-4" /></Button>
    <Button type="button" size="icon" variant="ghost" className="h-9 w-9" aria-label={`Mover ${label} para baixo`}
      disabled={disabled || index >= length - 1} onClick={() => onMove(index + 1)}><ArrowDown className="h-4 w-4" /></Button>
  </div>;
}

export function ServiceMenuEditor({ value, onChange, gallery = [], renderPhoto, eventOnly = false, disabled }: Props) {
  const keyFor = (section: ServiceMenu[number], index: number) => section.id ?? `section-${index}`;
  const [expanded, setExpanded] = useState(() => value[0] ? keyFor(value[0], 0) : "");
  const [editing, setEditing] = useState<ItemEdit>();
  const [remove, setRemove] = useState<number>();
  const [announcement, setAnnouncement] = useState("");
  const trigger = useRef<HTMLButtonElement | null>(null);
  const addSectionRef = useRef<HTMLButtonElement>(null);
  const sectionTriggers = useRef(new Map<string, HTMLButtonElement>());
  const focusSection = (key: string) => requestAnimationFrame(() => sectionTriggers.current.get(key)?.focus());
  const images = gallery.filter((art) => art.mimeType === "image/webp");
  const activeSection = expanded && !value.some((section, index) => keyFor(section, index) === expanded)
    ? value[0] ? keyFor(value[0], 0) : ""
    : expanded;
  useEffect(() => {
    if (!expanded && value[0]) setExpanded(keyFor(value[0], 0));
  }, [expanded, value]);
  const updateSection = (index: number, changes: Partial<ServiceMenu[number]>) => {
    onChange(value.map((section, at) => at === index ? { ...section, ...changes } : section));
  };
  function addSection() {
    const section = { id: crypto.randomUUID(), name: "", items: [] };
    onChange([...value, section]);
    setExpanded(section.id);
    focusSection(section.id);
  }
  function editItem(button: HTMLButtonElement, section: number, index?: number, replace = false) {
    trigger.current = button;
    const old = index === undefined ? undefined : value[section].items[index];
    setEditing({
      section,
      item: index,
      replacing: replace ? old?.name : undefined,
      value: replace || !old ? { id: crypto.randomUUID(), name: "" } : { ...old },
    });
  }
  function saveItem() {
    if (!editing || !editing.value.name.trim()) return;
    const items = [...value[editing.section].items];
    const changed = {
      ...editing.value,
      name: editing.value.name.trim(),
      description: editing.value.description?.trim() || undefined,
    };
    if (editing.item === undefined) items.push(changed);
    else items[editing.item] = changed;
    updateSection(editing.section, { items });
    setAnnouncement("Prato salvo nesta edição.");
    setEditing(undefined);
  }
  function removeSection() {
    if (remove === undefined) return;
    const next = value.filter((_, index) => index !== remove);
    onChange(next);
    const index = Math.min(remove, next.length - 1);
    const key = index < 0 ? "" : keyFor(next[index], index);
    setExpanded(key);
    setRemove(undefined);
    setAnnouncement("Seção removida.");
    if (key) focusSection(key);
    else requestAnimationFrame(() => addSectionRef.current?.focus());
  }

  return <fieldset className="min-w-0 space-y-3" disabled={disabled}>
    <legend className="mb-2 text-sm font-semibold">{eventOnly ? "Cardápio deste evento" : "Cardápio"}</legend>
    {eventOnly ? <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
      As alterações de pratos valem apenas para este serviço no orçamento.
    </p> : null}
    <div className="sr-only" role="status">{announcement}</div>
    {value.length ? <Accordion type="single" collapsible value={activeSection} onValueChange={setExpanded} className="space-y-2">
      {value.map((section, index) => {
        const key = keyFor(section, index);
        return <AccordionItem key={key} value={key} className="rounded-lg border px-3">
          <div className="flex items-center gap-1">
            <div className="min-w-0 flex-1"><AccordionTrigger ref={(element) => {
              if (element) sectionTriggers.current.set(key, element);
              else sectionTriggers.current.delete(key);
            }} className="min-w-0 flex-1 gap-2 text-left">
              <span className="min-w-0 break-words">{section.name.trim() || "Nova seção"}</span>
              <span className="ml-auto shrink-0 text-xs text-muted-foreground">{section.items.length} {section.items.length === 1 ? "item" : "itens"}</span>
            </AccordionTrigger></div>
            <MoveButtons label={section.name || "seção"} index={index} length={value.length} disabled={disabled} onMove={(to) => {
              const next = identifyMenu(value);
              onChange(moved(next, index, to));
              setExpanded(next[index].id!);
              focusSection(next[index].id!);
              setAnnouncement("Seção reordenada.");
            }} />
          </div>
          <AccordionContent className="space-y-3">
            <label className="block space-y-1"><span className="text-sm">Nome da seção</span>
              <Input placeholder="Ex. Entradas" maxLength={120} value={section.name}
                onChange={(event) => updateSection(index, { name: event.target.value })} />
            </label>
            {!section.items.length && <p className="text-sm text-muted-foreground">Adicione o primeiro prato desta seção.</p>}
            <ul className="space-y-2">
              {section.items.map((item, position) => <li key={item.id ?? position} className="rounded-lg border bg-muted/20 p-3">
                <div className="flex items-start gap-3">
                  {item.photoArtworkId && renderPhoto?.(item.photoArtworkId)}
                  <div className="min-w-0">
                    <p className="break-words font-medium">{item.name}</p>
                    {item.description && <p className="break-words text-sm text-muted-foreground">{item.description}</p>}
                    {item.photoArtworkId && <p className="mt-1 text-xs text-muted-foreground">
                      {images.find((image) => image.id === item.photoArtworkId)?.caption || "Foto vinculada"}
                    </p>}
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap items-center">
                  <Button type="button" size="sm" variant="ghost" aria-label={`Editar ${item.name}`}
                    onClick={(event) => editItem(event.currentTarget, index, position)}>Editar</Button>
                  {eventOnly && <Button type="button" size="sm" variant="ghost" aria-label={`Substituir ${item.name}`}
                    onClick={(event) => editItem(event.currentTarget, index, position, true)}>Substituir</Button>}
                  <MoveButtons label={item.name} index={position} length={section.items.length} disabled={disabled}
                    onMove={(to) => {
                      const items = identifyMenu([section])[0].items;
                      updateSection(index, { items: moved(items, position, to) });
                      setAnnouncement("Prato reordenado.");
                    }} />
                </div>
              </li>)}
            </ul>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" disabled={section.items.length >= 100}
                onClick={(event) => editItem(event.currentTarget, index)}><Plus className="h-4 w-4" /> Adicionar item</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setRemove(index)}>Remover seção</Button>
            </div>
          </AccordionContent>
        </AccordionItem>;
      })}
    </Accordion> : null}
    <Button ref={addSectionRef} type="button" variant="outline" size="sm" disabled={value.length >= 30 || disabled}
      onClick={addSection}><Plus className="h-4 w-4" /> Adicionar seção</Button>
    <Dialog open={editing !== undefined} onOpenChange={(open) => { if (!open) setEditing(undefined); }}>
      {editing && <DialogContent className="max-h-[85vh] overflow-y-auto"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (trigger.current?.isConnected) trigger.current.focus();
          else focusSection(expanded);
        }}>
        <DialogHeader>
          <DialogTitle>{editing.replacing ? "Substituir prato" : editing.item === undefined ? "Adicionar prato" : "Editar prato"}</DialogTitle>
          <DialogDescription>{editing.replacing ? `No lugar de ${editing.replacing}.` : value[editing.section].name || "Cardápio"}</DialogDescription>
        </DialogHeader>
        <label className="space-y-1 text-sm"><span>Nome do prato</span>
          <Input autoFocus maxLength={120} value={editing.value.name}
            onChange={(event) => setEditing({ ...editing, value: { ...editing.value, name: event.target.value } })} />
        </label>
        <label className="space-y-1 text-sm"><span>Descrição opcional</span>
          <Textarea maxLength={500} value={editing.value.description ?? ""}
            onChange={(event) => setEditing({ ...editing, value: { ...editing.value, description: event.target.value } })} />
        </label>
        <label className="space-y-1 text-sm"><span>Foto do prato</span>
          <select className="block h-10 w-full rounded-md border bg-background px-3" value={editing.value.photoArtworkId ?? ""}
            onChange={(event) => setEditing({ ...editing, value: { ...editing.value, photoArtworkId: event.target.value || undefined } })}>
            <option value="">Sem foto</option>
            {images.map((art) => <option key={art.id} value={art.id}>{art.caption || "Imagem"}{art.isPublic ? "" : " · Interna"}</option>)}
          </select>
          {!images.length && <span className="block text-xs text-muted-foreground">Adicione imagens à galeria para vincular uma foto ao prato.</span>}
          {images.some((art) => art.id === editing.value.photoArtworkId && !art.isPublic) &&
            <span className="block text-xs text-muted-foreground">A foto interna só aparece no painel.</span>}
        </label>
        <DialogFooter className="gap-2 sm:flex-wrap">
          {editing.item !== undefined && !editing.replacing && <Button type="button" variant="ghost" onClick={() => {
            updateSection(editing.section, { items: value[editing.section].items.filter((_, index) => index !== editing.item) });
            setAnnouncement("Prato removido.");
            setEditing(undefined);
          }}>Remover prato</Button>}
          <Button type="button" variant="outline" onClick={() => setEditing(undefined)}>Cancelar</Button>
          <Button type="button" disabled={!editing.value.name.trim()} onClick={saveItem}>Salvar prato</Button>
        </DialogFooter>
      </DialogContent>}
    </Dialog>
    <Dialog open={remove !== undefined} onOpenChange={(open) => { if (!open) setRemove(undefined); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remover seção?</DialogTitle>
          <DialogDescription>{remove === undefined ? "" : `A seção ${value[remove]?.name || "sem título"} e seus itens sairão do cardápio.`}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setRemove(undefined)}>Cancelar</Button>
          <Button type="button" variant="destructive" onClick={removeSection}>Remover seção</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </fieldset>;
}
