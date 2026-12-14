import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useDebounce } from "use-debounce";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useListFilterState } from "@/hooks/useListFilterState";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { venueAccessService, type VenueAccessUser } from "@/services/venue-access.service";
import { permissionFunctionService } from "@/services/permission-function.service";
import { PermissionFunctionSelect, type PermissionFunctionOption } from "@/components/permissions/PermissionFunctionSelect";
import { omittedPermissionMessage } from "@/lib/permission-grant";
import { useVenueStore } from "@/store/venueStore";
import { useUserStore } from "@/store/userStore";
import { venueEditPermissions, venueViewPermissions, proposalEditPermissions, proposalViewPermissions } from "@/types/permissions";

type Action = { kind: "grant" } | { kind: "edit" | "revoke"; user: VenueAccessUser };

const permissionLabels = new Map(
  [...venueEditPermissions, ...venueViewPermissions, ...proposalEditPermissions, ...proposalViewPermissions]
    .map((option) => [option.enum as string, option.display] as const),
);

function permissionLabel(key: string) {
  const label = permissionLabels.get(key);
  if (!label) return key;
  if (key.startsWith("EDIT_")) return `Editar ${label}`;
  if (key.startsWith("VIEW_")) return `Ver ${label}`;
  return label;
}

function AccessDialog({ action, venueId, actorId, venueName, delegable, functions, pending, onClose, onConfirm }: {
  action: Action;
  venueId: string;
  actorId: string;
  venueName: string;
  delegable: string[];
  functions: PermissionFunctionOption[];
  pending: boolean;
  onClose: () => void;
  onConfirm: (values: { userId: string; permissions: string[]; functionId?: string }) => void;
}) {
  const [target, setTarget] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debounced] = useDebounce(search.trim(), 250);
  const [functionChoice, setFunctionChoice] = useState("custom");
  const [permissions, setPermissions] = useState(() => action.kind === "edit"
    ? action.user.permissions.filter((permission) => delegable.includes(permission))
    : []);
  const candidates = useInfiniteQuery({
    queryKey: ["venue-access", venueId, "candidates", actorId, debounced],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => venueAccessService.candidates(venueId, debounced, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor,
    enabled: action.kind === "grant",
  });
  const username = action.kind === "grant" ? "" : action.user.name;
  const revoking = action.kind === "revoke";
  const usingFunction = functionChoice !== "custom";
  const submittingGrant = action.kind === "grant" && (!target || (!usingFunction && !permissions.length));
  const title = action.kind === "grant" ? "Conceder acesso" : revoking ? "Revogar acesso" : "Editar permissões";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!pending && !submittingGrant) {
      onConfirm({
        userId: action.kind === "grant" ? target! : action.user.userId,
        permissions,
        functionId: usingFunction ? functionChoice : undefined,
      });
    }
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {action.kind === "grant" ? <>Selecione um usuário da organização para acessar <strong>{venueName}</strong>.</>
              : revoking ? <><strong>{username}</strong> perderá o acesso à casa <strong>{venueName}</strong>.</>
              : <>Selecione as permissões de <strong>{username}</strong> em <strong>{venueName}</strong>.</>}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          {action.kind === "grant" && (
            <fieldset className="space-y-2" disabled={pending}>
              <legend className="mb-2 text-sm font-medium">Usuário</legend>
              <Input aria-label="Buscar usuário da organização" placeholder="Buscar por nome" maxLength={100} value={search}
                onChange={(event) => { setSearch(event.target.value); setTarget(null); }} />
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border p-2">
                {candidates.isLoading && <Skeleton className="h-8" />}
                {candidates.isError && <Button type="button" variant="outline" onClick={() => void candidates.refetch()}>Tentar carregar usuários novamente</Button>}
                {candidates.data?.pages.flatMap((page) => page.users).map((user) => (
                  <label key={user.userId} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                    <input type="radio" name="access-user" checked={target === user.userId} onChange={() => setTarget(user.userId)} />
                    {user.name}
                  </label>
                ))}
                {candidates.isSuccess && !candidates.data.pages.some((page) => page.users.length)
                  && <p className="text-sm text-muted-foreground">Nenhum usuário disponível.</p>}
              </div>
              {candidates.hasNextPage && <Button type="button" variant="outline" size="sm" disabled={candidates.isFetchingNextPage}
                onClick={() => void candidates.fetchNextPage()}>Mais usuários</Button>}
            </fieldset>
          )}
          {!revoking && (
            <PermissionFunctionSelect functions={functions} value={functionChoice} onChange={setFunctionChoice} />
          )}
          {!revoking && (
            <fieldset className="space-y-2" disabled={pending || usingFunction}>
              <legend className="mb-2 text-sm font-medium">Permissões disponíveis</legend>
              <div className="grid max-h-60 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
                {delegable.map((permission) => (
                  <label key={permission} className="flex min-h-8 items-center gap-2 text-sm">
                    <Checkbox checked={permissions.includes(permission)} disabled={pending} onCheckedChange={(checked) => {
                      setPermissions((current) => checked === true
                        ? [...current, permission] : current.filter((value) => value !== permission));
                    }} />
                    {permissionLabel(permission)}
                  </label>
                ))}
                {delegable.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma permissão disponível para concessão.</p>}
              </div>
            </fieldset>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancelar</Button>
            <Button type="submit" variant={revoking ? "destructive" : "default"} disabled={pending || submittingGrant}>
              {pending ? "Salvando…" : revoking || action.kind === "grant" ? title : "Salvar permissões"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function VenueAccessContent({ venueId, actorId }: { venueId: string; actorId: string }) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useListFilterState("usuarios-e-acessos", { search: "" });
  const [search] = useDebounce(filter.search.trim(), 250);
  const [action, setAction] = useState<Action | null>(null);
  const key = ["venue-access", venueId] as const;
  const list = useInfiniteQuery({
    queryKey: [...key, "list", actorId, search],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => venueAccessService.list(venueId, search, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor,
    retry: false,
  });
  const selectedVenue = useVenueStore((state) => state.selectedVenue);
  const organizationId = selectedVenue?.id === venueId ? selectedVenue.organizationId : "";
  const functionsQuery = useQuery({
    queryKey: ["permission-function", organizationId],
    queryFn: () => permissionFunctionService.list(organizationId),
    enabled: Boolean(organizationId),
  });
  const functions = functionsQuery.data ?? [];
  const mutation = useMutation({
    mutationFn: async ({ selected, userId, permissions, functionId }: { selected: Action; userId: string; permissions: string[]; functionId?: string }) => {
      if (functionId) {
        const revision = selected.kind === "edit" ? selected.user.revision : undefined;
        return permissionFunctionService.apply(venueId, userId, functionId, "venue", revision);
      }
      if (selected.kind === "grant") await venueAccessService.grant(venueId, userId, permissions);
      else if (selected.kind === "edit") await venueAccessService.edit(venueId, selected.user, permissions);
      else await venueAccessService.revoke(venueId, selected.user);
      return { omitted: [] as string[] };
    },
    onSuccess: async (result, input) => {
      setAction(null);
      await queryClient.invalidateQueries({ queryKey: key });
      notifySuccess({
        title: input.selected.kind === "revoke" ? "Acesso revogado" : "Acesso atualizado",
        description: omittedPermissionMessage(result?.omitted ?? []),
      });
    },
    onError: async (error) => {
      notifyError(error, { fallback: "Não foi possível atualizar o acesso. Tente novamente." });
      setAction(null);
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const first = list.data?.pages[0];
  const users = list.data?.pages.flatMap((page) => page.users) ?? [];
  return (
    <DashboardLayout title="Usuários e acessos" subtitle={first?.venue.name}>
      <section aria-label="Usuários com acesso à casa" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" aria-label="Buscar usuários com acesso" placeholder="Buscar por nome" maxLength={100}
              value={filter.search} onChange={(event) => setFilter({ search: event.target.value })} />
          </div>
          {first && !list.isError && <Button onClick={() => setAction({ kind: "grant" })}>Conceder acesso</Button>}
        </div>
        {list.isLoading && <Skeleton className="h-36 w-full rounded-md" />}
        {list.isError && (
          <div className="space-y-2 rounded-md border bg-background p-4" role="alert">
            <p>Não foi possível carregar os acessos da casa.</p>
            <Button variant="outline" onClick={() => void list.refetch()}>Tentar novamente</Button>
          </div>
        )}
        {list.isSuccess && users.length === 0 && (
          <p className="rounded-md border bg-background p-4 text-sm text-muted-foreground">
            {search ? "Nenhum usuário encontrado para essa busca." : "Nenhum usuário com acesso à casa."}
          </p>
        )}
        {list.isSuccess && users.length > 0 && (
          <div className="rounded-md border bg-background">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Usuário</TableHead><TableHead>Permissões</TableHead><TableHead>Ações</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.userId}>
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell className="min-w-40 max-w-lg text-sm text-muted-foreground">
                      {user.permissions.length ? user.permissions.map(permissionLabel).join(", ") : "Sem permissões atribuídas"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {user.canEdit && <Button size="sm" variant="outline" onClick={() => setAction({ kind: "edit", user })}>Editar</Button>}
                        {user.canRevoke && <Button size="sm" variant="ghost" className="text-destructive"
                          onClick={() => setAction({ kind: "revoke", user })}>Revogar acesso</Button>}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {list.hasNextPage && <Button variant="outline" disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}>Mais usuários</Button>}
      </section>
      {action && first && !list.isError && (
        <AccessDialog action={action} venueId={venueId} actorId={actorId} venueName={first.venue.name}
          delegable={first.delegablePermissions} functions={functions} pending={mutation.isPending}
          onClose={() => setAction(null)}
          onConfirm={(values) => mutation.mutate({ selected: action, ...values })} />
      )}
    </DashboardLayout>
  );
}

export default function VenueAccessUsers() {
  const { id } = useParams();
  const actorId = useUserStore((state) => state.user?.id);
  return id && actorId ? <VenueAccessContent key={`${id}:${actorId}`} venueId={id} actorId={actorId} /> : null;
}
