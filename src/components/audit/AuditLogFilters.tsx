import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { useQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/axios";

const advancedFields = ["action", "origin", "actorId", "publicActor", "result"];
export const auditTimeZone = "America/Sao_Paulo";
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: auditTimeZone, year: "numeric", month: "2-digit", day: "2-digit" });

export function auditCalendarDay(value: Date) {
  const parts = isoDay.formatToParts(value);
  return ["year", "month", "day"].map((name) => parts.find(({ type }) => name === type)?.value).join("-");
}

export function auditRequestFilters(params: URLSearchParams) {
  const filters = new URLSearchParams(params);
  filters.delete("cursor");
  for (const [key, name] of [["from", "fromDay"], ["until", "untilDay"]]) {
    const value = filters.get(key);
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      filters.set(name, value);
      filters.delete(key);
    }
  }
  return filters;
}

function DateField({ name, label, value }: { name: string; label: string; value: string }) {
  return <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 text-xs font-medium text-muted-foreground">
    {label}
    <Input name={name} type="date" required defaultValue={value} className="h-10 min-w-0 max-w-full appearance-none bg-white px-2 text-sm" />
  </label>;
}

function FilterSelect({ name, label, values, query }: {
  name: string; label: string; values: Record<string, string>; query: URLSearchParams;
}) {
  return <label className="flex h-10 min-w-0 items-center gap-2 rounded-full border bg-white px-3 text-sm">
    <span className="shrink-0">{label}</span>
    <select name={name} defaultValue={query.get(name) ?? ""} className="min-w-0 flex-1 bg-transparent text-sm outline-none">
      <option value="">Todos</option>
      {Object.entries(values).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
}

type Person = { id: string; label: string };

function ActorFilter({ path, scopeKey, query, open }: { path: string; scopeKey: string; query: URLSearchParams; open: boolean }) {
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [actor, setActor] = useState(query.has("publicActor") ? "public" : query.get("actorId") ?? "");
  const [selectedName, setSelectedName] = useState("");
  const peopleFilters = auditRequestFilters(query);
  peopleFilters.delete("actorId");
  peopleFilters.delete("publicActor");
  const peopleKey = peopleFilters.toString();
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(name.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [name]);
  const matches = useQuery({
    queryKey: ["venue-audit-people", scopeKey, path, peopleKey, search],
    enabled: open && search.length >= 2,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams(peopleKey);
      params.set("name", search);
      return (await api.get<{ people: Person[] }>(path + "/people", { params, signal })).data.people;
    },
    retry: false,
  });
  const appliedActor = useQuery({
    queryKey: ["venue-audit-person", scopeKey, path, peopleKey, actor],
    enabled: open && Boolean(actor) && actor !== "public" && !selectedName,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams(peopleKey);
      params.set("selected", actor);
      return (await api.get<{ people: Person[] }>(path + "/people", { params, signal })).data.people[0] ?? null;
    },
    retry: false,
  });

  function select(id: string, label = "") {
    setActor(id);
    setSelectedName(label);
    setName("");
    setSearch("");
  }

  return <div className="min-w-0 space-y-2 sm:col-span-2">
    <input type="hidden" name="actorId" value={actor !== "public" ? actor : ""} />
    <input type="hidden" name="publicActor" value={actor === "public" ? "1" : ""} />
    <label className="grid min-w-0 gap-1 text-sm font-medium">
      Pessoa
      <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Buscar pelo nome" maxLength={100} className="h-10 min-w-0 rounded-full bg-white" />
    </label>
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Button type="button" size="sm" variant="outline" aria-pressed={actor === "public"} onClick={() => select("public")}>Cliente via link público</Button>
      {actor && <Button type="button" variant="ghost" size="sm" onClick={() => select("")}>Remover pessoa</Button>}
      {actor && actor !== "public" && <span className="break-words">{selectedName || appliedActor.data?.label || "Pessoa selecionada"}</span>}
    </div>
    {name.trim() === search && search.length >= 2 && (matches.isFetching && !matches.data ? <ContentSkeleton label="Buscando pessoas…" blocks={["h-8","h-8","h-8"]} />
      : matches.isError ? <ErrorFeedback error={matches.error} fallback="Não foi possível buscar pessoas." onRetry={() => void matches.refetch()} />
      : matches.data?.length ? <ul className="max-h-44 overflow-y-auto rounded-xl border bg-white">
        {matches.data.map((item) => <li key={item.id}>
          <Button type="button" variant="ghost" className="h-auto w-full justify-start whitespace-normal text-left" onClick={() => select(item.id, item.label)}>
            {item.label} {matches.data.filter(({ label }) => label === item.label).length > 1 && <span className="ml-2 text-muted-foreground">· {item.id.slice(-6)}</span>}
          </Button>
        </li>)}
      </ul> : <p className="text-sm text-muted-foreground">Nenhuma pessoa encontrada.</p>)}
  </div>;
}

export function AuditLogFilters({ path, scopeKey, query, categories, actions, origins, results, onChange }: {
  path: string; scopeKey: string; query: URLSearchParams; categories: Record<string, string>;
  actions: Record<string, string>; origins: Record<string, string>; results: Record<string, string>;
  onChange: (value: URLSearchParams) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const advancedCount = advancedFields.filter((name) => query.get(name)).length;
  const today = auditCalendarDay(new Date());
  const start = new Date(today + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() - 29);
  const fromDay = query.get("fromDay") || query.get("from")?.slice(0, 10) || start.toISOString().slice(0, 10);
  const untilDay = query.get("untilDay") || query.get("until")?.slice(0, 10) || today;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const filters = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) filters.set(key, value.trim());
    }
    if ((filters.get("fromDay") ?? "") > (filters.get("untilDay") ?? "")) {
      setError("A data inicial deve ser anterior ou igual à data final.");
      return;
    }
    setError("");
    onChange(filters);
  }

  return <form onSubmit={submit} className="min-w-0 space-y-3 rounded-3xl border bg-white p-3 shadow-sm sm:p-5">
    <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)_minmax(0,12rem)] md:items-end">
      <label className="relative min-w-0">
        <span className="sr-only">Buscar por referência do item</span>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" maxLength={191} defaultValue={query.get("q") || query.get("resourceId") || ""} placeholder="Buscar por referência do item" className="h-10 min-w-0 rounded-full bg-white pl-9 text-sm" />
      </label>
      <div className="grid min-w-0 grid-cols-2 gap-2">
        <DateField name="fromDay" label="De" value={fromDay} />
        <DateField name="untilDay" label="Até" value={untilDay} />
      </div>
      <FilterSelect name="category" label="Área" values={categories} query={query} />
    </div>
    <div id="audit-advanced-filters" hidden={!expanded} className={expanded ? "grid min-w-0 gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-3" : undefined}>
      <FilterSelect name="action" label="Ação" values={actions} query={query} />
      <FilterSelect name="origin" label="Canal" values={origins} query={query} />
      <FilterSelect name="result" label="Resultado" values={results} query={query} />
      <ActorFilter path={path} scopeKey={scopeKey} query={query} open={expanded} />
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="outline" className="rounded-full" aria-expanded={expanded} aria-controls="audit-advanced-filters" onClick={() => setExpanded(!expanded)}>
        <SlidersHorizontal className="mr-1 h-4 w-4" aria-hidden /> Mais filtros{advancedCount > 0 && ` (${advancedCount})`}
      </Button>
      <Button type="submit" size="sm" className="rounded-full">Filtrar</Button>
      {[...query].length > 0 && <Button type="button" size="sm" variant="ghost" onClick={() => { setError(""); onChange(new URLSearchParams()); }}>Limpar</Button>}
    </div>
  </form>;
}
