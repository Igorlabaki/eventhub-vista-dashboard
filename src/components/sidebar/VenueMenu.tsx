import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { matchingGroups, orderSections } from "./nav-groups";
import { useLocation } from "react-router-dom";
import { ChevronRight, Search } from "lucide-react";
import { NavItemLink, type SectionedNavSection } from "./SectionedNav";
import { itemsWhenCollapsed, type PresentedNavItem } from "./sidebar-nav-model";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface Props {
  sections: SectionedNavSection[];
  settings?: PresentedNavItem | null;
  isCollapsed: boolean;
  isActive: (href: string) => boolean;
  onNavigate: () => void;
  hold: boolean;
}

function VenueSearch({ groups, onNavigate }: { groups: SectionedNavSection[]; onNavigate: () => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const matches = matchingGroups(groups, query);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.altKey || event.shiftKey ||
        !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      const button = trigger.current;
      if (!button?.getClientRects().length || button.parentElement?.closest('[aria-hidden="true"],[data-state="closed"]')) return;
      if (event.target instanceof HTMLElement && (event.target.isContentEditable ||
        event.target.closest('input,textarea,select,[role="textbox"]'))) return;
      const dialogs = document.querySelectorAll('[role="dialog"],[role="alertdialog"],dialog[open]');
      if (Array.from(dialogs).some(dialog => !dialog.contains(button))) return;
      event.preventDefault();
      button.click();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <Dialog open={open} onOpenChange={next => { setQuery(""); setOpen(next); }}>
      <DialogTrigger ref={trigger} aria-label="Buscar no espaço" title="Buscar no espaço" className="venue-search">
        <Search className="size-5 shrink-0" />
        <span>Buscar</span><kbd className="ml-auto hidden rounded border bg-white px-1 text-xs md:block">Ctrl K</kbd>
      </DialogTrigger>
      <DialogContent className="venue-popup w-[calc(100%-2rem)] rounded-xl" aria-describedby={undefined}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          const links = Array.from(results.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
          if (!links.length) return;
          if (event.key === "Enter" && event.target === input.current) {
            event.preventDefault();
            links[0].click();
          }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const index = links.findIndex(link => link === event.target);
            const next = event.key === "ArrowDown" ? index + 1 : index === -1 ? links.length - 1 : index - 1;
            if (links[next]) links[next].focus();
            else input.current?.focus();
          }
        }}>
        <DialogTitle>Buscar no espaço</DialogTitle>
        <input ref={input} type="search" aria-label="Buscar destino" value={query}
          onChange={event => setQuery(event.target.value)} placeholder="Agenda, preços, serviços…"
          className="w-full rounded-lg border px-3 py-2 text-base" />
        <div ref={results} className="min-h-0 overflow-y-auto overscroll-contain">
          {!matches.length && <p role="status" className="py-3 text-sm">Nenhum destino encontrado.</p>}
          {matches.map(group => <div key={group.id}>
            <h3 className="px-3 pt-3 text-xs font-semibold text-gray-600">{group.title}</h3>
            {group.items.map(item => <NavItemLink key={item.href} item={item} active={false} isCollapsed={false}
              onNavigate={() => { setOpen(false); setQuery(""); onNavigate(); }} />)}
          </div>)}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function VenueMenu({ sections, settings, isCollapsed, isActive, onNavigate, hold }: Props) {
  const { pathname } = useLocation();
  const prefix = useId();
  const scroll = useRef<HTMLDivElement>(null);
  const expandedScroll = useRef(0);
  const groups = orderSections(sections).filter(group => group.items.length);
  const current = groups.find(group => group.items.some(item => !item.external && isActive(item.href)))?.id;
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(groups.map(group => [group.id, group.alwaysOpen || group.id === current])));

  useLayoutEffect(() => {
    if (!hold && current) setExpanded(previous => ({ ...previous, [current]: true }));
  }, [pathname, current, hold]);

  useLayoutEffect(() => {
    if (!isCollapsed && scroll.current) scroll.current.scrollTop = expandedScroll.current;
  }, [isCollapsed]);

  function link(item: PresentedNavItem) {
    return <NavItemLink key={item.href} item={item} isCollapsed={isCollapsed}
      active={!item.external && isActive(item.href)} onNavigate={onNavigate} />;
  }

  return (
    <nav aria-label="Navegação do espaço" className="venue-menu">
      {!hold && <VenueSearch groups={settings ? [...groups, {
        id: "settings", title: "Espaço", alwaysOpen: true, items: [settings],
      }] : groups} onNavigate={onNavigate} />}
      <div ref={scroll} data-nav-scroll="true" className="scrollbar-eventhub min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"
        onScroll={event => { if (!isCollapsed) expandedScroll.current = event.currentTarget.scrollTop; }}>
        {isCollapsed ? itemsWhenCollapsed(groups, "always-open").map(link) : groups.map(group => {
          const open = expanded[group.id] ?? group.alwaysOpen;
          const id = prefix + group.id;
          return <div key={group.id} data-nav-section={group.id}>
            <button type="button" aria-controls={id} aria-expanded={open}
              className="venue-group" onClick={() => setExpanded(previous => ({ ...previous, [group.id]: !open }))}>
              {group.title}<ChevronRight size={16} />
            </button>
            <div id={id} className="venue-links" aria-hidden={!open}>
              <div ref={element => { if (element) element.inert = !open; }}>{group.items.map(link)}</div>
            </div>
          </div>;
        })}
      </div>
      {settings && <div data-nav-settings="true" className="mt-2 shrink-0 border-t pt-1">{link(settings)}</div>}
    </nav>
  );
}
