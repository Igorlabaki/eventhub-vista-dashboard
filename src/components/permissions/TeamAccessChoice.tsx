import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { useEffect, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { venueAccessService, type TeamChoice } from "@/services/venue-access.service";

type Props = {
  venueId: string;
  userId: string;
  mode: "venue" | "organization";
  value?: TeamChoice;
  onChange: (choice: TeamChoice) => void;
};

export function TeamAccessChoice({ venueId, userId, mode, value, onChange }: Props) {
  const [search, setSearch] = useState("");
  const [query] = useDebounce(search.trim(), 250);
  const candidates = useInfiniteQuery({
    queryKey: ["venue-access", venueId, "team-candidates", userId, mode, query],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => venueAccessService.teamCandidates(venueId, userId, mode, query, pageParam, signal),
    getNextPageParam: (last) => last.nextCursor,
  });
  const linked = candidates.data?.pages[0]?.teamContact;
  const linkedId = linked?.id;
  const chosenId = value?.mode === "existing" ? value.contactId : undefined;
  useEffect(() => {
    if (linkedId && chosenId !== linkedId) onChange({ mode: "existing", contactId: linkedId });
  }, [linkedId, chosenId, onChange]);

  if (linked) return <p className="text-sm">Cadastro de Equipe que será reutilizado: <strong>{linked.name}</strong></p>;
  if (candidates.isPending) return <ContentSkeleton label="Carregando Equipe…" blocks={["h-9","h-9","h-9"]} />;
  if (candidates.isError && !candidates.data) return (
    <ErrorFeedback error={candidates.error} fallback="Não foi possível carregar a equipe." onRetry={() => void candidates.refetch()} />
  );

  const contacts = candidates.data?.pages.flatMap((page) => page.contacts) ?? [];
  return (
    <fieldset className="space-y-2 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">Cadastro na Equipe</legend>
      <label className="flex items-center gap-2 text-sm">
        <input type="radio" name="access-team-contact" checked={value?.mode === "create"}
          onChange={() => onChange({ mode: "create" })} />
        Criar membro da Equipe
      </label>
      <Input aria-label="Buscar membro da Equipe" placeholder="Buscar membro existente" value={search}
        onChange={(event) => setSearch(event.target.value)} />
      {contacts.map((contact) => (
        <label key={contact.id} className="flex min-h-8 items-center gap-2 text-sm">
          <input type="radio" name="access-team-contact" checked={chosenId === contact.id}
            onChange={() => onChange({ mode: "existing", contactId: contact.id })} />
          Vincular {contact.name}
        </label>
      ))}
      {chosenId && !contacts.some(({ id }) => id === chosenId) && <p className="text-sm">Membro selecionado fora dos resultados da busca.</p>}
      {!contacts.length && <p className="text-sm text-muted-foreground">Nenhum membro disponível nesta busca.</p>}
      {candidates.hasNextPage && (
        <Button type="button" variant="outline" disabled={candidates.isFetchingNextPage}
          onClick={() => void candidates.fetchNextPage()}>Mais membros</Button>
      )}
    </fieldset>
  );
}
