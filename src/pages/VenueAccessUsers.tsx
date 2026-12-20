import { useState } from "react";
import { useForm } from "react-hook-form";
import { useParams } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Search, UserPlus, Users } from "lucide-react";
import { isAxiosError } from "axios";
import { useDebounce } from "use-debounce";
import { DashboardLayout } from "@/components/DashboardLayout";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { FormLayout } from "@/components/ui/form-layout";
import { PageTabs } from "@/components/ui/page-header";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useListFilterState } from "@/hooks/useListFilterState";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { venueAccessService, type TeamChoice, type VenueAccessUser } from "@/services/venue-access.service";
import { TeamAccessChoice } from "@/components/permissions/TeamAccessChoice";
import { permissionFunctionService } from "@/services/permission-function.service";
import { PermissionFunctionForm } from "@/components/permissions/PermissionFunctionForm";
import { PermissionFunctionPanel } from "@/components/permissions/PermissionFunctionPanel";
import { PermissionFunctionSelect, type PermissionFunctionOption } from "@/components/permissions/PermissionFunctionSelect";
import { omittedPermissionMessage } from "@/lib/permission-grant";
import { accessCountLabel, permissionFunctionGroups, permissionFunctionKeys, withGroup } from "@/lib/permission-function-form";
import { useUserStore } from "@/store/userStore";
import { generalPermissions, venueEditPermissions, venueViewPermissions, proposalEditPermissions, proposalViewPermissions } from "@/types/permissions";

type Action = { kind: "grant" } | { kind: "details"; user: VenueAccessUser } | { kind: "revoke"; user: VenueAccessUser };

type EditorAction = Exclude<Action, { kind: "revoke" }>;

const accessTabs = [
  { value: "users", label: "Usuários" },
  { value: "functions", label: "Funções" },
];

const permissionLabels = new Map(
  [...generalPermissions, ...venueEditPermissions, ...venueViewPermissions, ...proposalEditPermissions, ...proposalViewPermissions]
    .map((option) => [option.enum as string, option.display] as const),
);

function permissionLabel(key: string) {
  const label = permissionLabels.get(key);
  if (!label) return key;
  if (key.startsWith("EDIT_")) return `Editar ${label}`;
  if (key.startsWith("VIEW_")) return `Ver ${label}`;
  return label;
}

function AccessSwitchRow({ label, detail, checked, disabled, ariaLabel, onCheckedChange }: {
  label: string;
  detail?: string;
  checked: boolean;
  disabled: boolean;
  ariaLabel: string;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
      </div>
      <Switch checked={checked} disabled={disabled} aria-label={ariaLabel} onCheckedChange={(value) => onCheckedChange(value === true)} />
    </li>
  );
}

export function AccessForm({ action, venueId, actorId, venueName, delegable, functions, pending, onClose, onRevoke, onConfirm }: {
  action: EditorAction;
  venueId: string;
  actorId: string;
  venueName: string;
  delegable: string[];
  functions: PermissionFunctionOption[];
  pending: boolean;
  onClose: () => void;
  onRevoke: () => void;
  onConfirm: (values: { userId: string; permissions: string[]; functionId?: string; team?: TeamChoice }) => void;
}) {
  const [target, setTarget] = useState<string | null>(null);
  const [team, setTeam] = useState<TeamChoice>();
  const [search, setSearch] = useState("");
  const [debounced] = useDebounce(search.trim(), 250);
  const [functionChoice, setFunctionChoice] = useState("custom");
  const [permissions, setPermissions] = useState(() => action.kind === "details"
    ? action.user.permissions.filter((permission) => delegable.includes(permission))
    : []);
  const candidates = useInfiniteQuery({
    queryKey: ["venue-access", venueId, "candidates", actorId, debounced],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => venueAccessService.candidates(venueId, debounced, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor,
    enabled: action.kind === "grant",
  });
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const form = useForm({ defaultValues: {} });
  const username = action.kind === "grant" ? "" : action.user.name;
  const canEdit = action.kind === "grant" || action.user.canEdit;
  const canRevoke = action.kind === "details" && action.user.canRevoke;
  const chosenFunction = functions.find((item) => item.id === functionChoice);
  const usingFunction = Boolean(chosenFunction);
  const partialFunction = chosenFunction?.permissions.some((permission) => !delegable.includes(permission));
  const retained = action.kind === "details"
    ? action.user.permissions.filter((permission) => !canEdit || !delegable.includes(permission))
    : [];
  const shownPermissions = canEdit ? delegable : [];
  const checkedPermissions = chosenFunction?.permissions ?? permissions;
  const submittingGrant = action.kind === "grant" && (!target || !team || (!usingFunction && !permissions.length));
  const unavailableFunction = functionChoice !== "custom" && !chosenFunction;
  const canSubmit = !pending && !submittingGrant && !unavailableFunction && canEdit;
  const title = action.kind === "grant" ? "Conceder acesso" : username;
  const catalog = new Set(permissionFunctionKeys());
  const extraShown = shownPermissions.filter((permission) => !catalog.has(permission));
  const extraRetained = retained.filter((permission) => !catalog.has(permission));
  const locked = pending || usingFunction;
  const toggle = (keys: string[], on: boolean) => setPermissions((current) => withGroup(current, keys, on));
  const submit = () => {
    if (!canSubmit) return;
    onConfirm({
      userId: action.kind === "grant" ? target! : action.user.userId,
      permissions,
      functionId: usingFunction ? functionChoice : undefined,
      team: action.kind === "grant" ? team : undefined,
    });
  };
  const groupSections = permissionFunctionGroups.map((group) => {
    const editable = group.items.filter((item) => shownPermissions.includes(item.key));
    const held = group.items.filter((item) => retained.includes(item.key));
    if (!editable.length && !held.length) return null;
    const keys = editable.map((item) => item.key);
    return (
      <section key={group.id} aria-label={group.title} className="space-y-3 border-t pt-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <h3 className="text-base font-semibold">{group.title}</h3>
            <p className="text-sm text-muted-foreground">{group.description}</p>
          </div>
          {canEdit && !usingFunction && keys.length > 0 && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => toggle(keys, true)}>Marcar todos</Button>
              <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => toggle(keys, false)}>Limpar</Button>
            </div>
          )}
        </div>
        {editable.length > 0 && (
          <ul className="divide-y">
            {editable.map((item) => (
              <AccessSwitchRow
                key={item.key}
                label={item.label}
                detail={item.detail}
                checked={checkedPermissions.includes(item.key)}
                disabled={locked}
                ariaLabel={`${group.title}: ${item.label}`}
                onCheckedChange={(checked) => toggle([item.key], checked)}
              />
            ))}
          </ul>
        )}
        {held.length > 0 && (
          <div className="space-y-2">
            {canEdit && <p className="text-sm text-muted-foreground">Permissões sem edição pelo seu perfil</p>}
            <ul className="divide-y">
              {held.map((item) => (
                <li key={item.key} className="py-3">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-sm text-muted-foreground">{item.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  });
  return (
    <>
      <FormLayout
        form={form}
        title={title}
        onSubmit={submit}
        onCancel={() => { if (!pending) onClose(); }}
        isSubmitting={pending}
        hideActions={!canEdit && !canRevoke}
        customSubmitButton={
          <>
            {canRevoke && (
              <Button type="button" variant="ghost" className="mr-auto text-destructive" disabled={pending} onClick={() => setConfirmRevoke(true)}>
                Revogar acesso
              </Button>
            )}
            {canEdit && (
              <Button type="submit" disabled={!canSubmit}>
                {pending ? "Salvando…" : action.kind === "grant" ? "Conceder acesso" : "Salvar permissões"}
              </Button>
            )}
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          {action.kind === "grant"
            ? <>Selecione um usuário da organização para acessar <strong>{venueName}</strong>.</>
            : <>Permissões em <strong>{venueName}</strong>{action.user.role ? <> · Função atual: <strong>{action.user.role}</strong></> : null}</>}
        </p>
        {action.kind === "grant" && (
          <fieldset className="space-y-2" disabled={pending}>
            <legend className="mb-2 text-sm font-medium">Usuário</legend>
            <Input aria-label="Buscar usuário da organização" placeholder="Buscar por nome" maxLength={100} value={search}
              onChange={(event) => { setSearch(event.target.value); setTarget(null); setTeam(undefined); }} />
            <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border p-2">
              {candidates.isLoading && <Skeleton className="h-8" />}
              {candidates.isError && <Button type="button" variant="outline" onClick={() => void candidates.refetch()}>Tentar carregar usuários novamente</Button>}
              {candidates.data?.pages.flatMap((page) => page.users).map((user) => (
                <label key={user.userId} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                  <input type="radio" name="access-user" checked={target === user.userId}
                    onChange={() => { setTarget(user.userId); setTeam(undefined); }} />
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
        {action.kind === "grant" && target && (
          <TeamAccessChoice key={target} venueId={venueId} userId={target} mode="venue" value={team} onChange={setTeam} />
        )}
        {action.kind === "details" && action.user.teamContact && (
          <p className="text-sm">Equipe: {action.user.teamContact.name}</p>
        )}
        {canEdit && (functions.length > 0 || unavailableFunction) && (
          <PermissionFunctionSelect functions={functions} value={functionChoice} onChange={setFunctionChoice} />
        )}
        {partialFunction && (
          <p className="text-sm text-muted-foreground">Serão aplicadas as permissões da função que seu perfil pode conceder.</p>
        )}
        {unavailableFunction && (
          <div>
            <p role="alert" className="text-sm text-destructive">A função selecionada ficou indisponível.</p>
            <Button type="button" variant="link" className="h-auto px-0" onClick={() => setFunctionChoice("custom")}>
              Voltar para Personalizado
            </Button>
          </div>
        )}
        {shownPermissions.length + retained.length > 0 ? groupSections : <p className="text-sm text-muted-foreground">Nenhuma permissão disponível.</p>}
        {(extraShown.length > 0 || extraRetained.length > 0) && (
          <section aria-label="Outros acessos" className="space-y-3 border-t pt-4">
            <h3 className="text-base font-semibold">Outros acessos</h3>
            {extraShown.length > 0 && (
              <ul className="divide-y">
                {extraShown.map((permission) => (
                  <AccessSwitchRow
                    key={permission}
                    label={permissionLabel(permission)}
                    checked={checkedPermissions.includes(permission)}
                    disabled={locked}
                    ariaLabel={`Outros acessos: ${permissionLabel(permission)}`}
                    onCheckedChange={(checked) => toggle([permission], checked)}
                  />
                ))}
              </ul>
            )}
            {extraRetained.length > 0 && (
              <div className="space-y-2">
                {canEdit && <p className="text-sm text-muted-foreground">Permissões sem edição pelo seu perfil</p>}
                <ul className="divide-y">
                  {extraRetained.map((permission) => (
                    <li key={permission} className="py-3 text-sm font-medium">{permissionLabel(permission)}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
        {canEdit && <p className="text-sm font-medium">{accessCountLabel(shownPermissions.filter((permission) => checkedPermissions.includes(permission)).length)}</p>}
      </FormLayout>
      {confirmRevoke && action.kind === "details" && (
        <Dialog open onOpenChange={(open) => { if (!open && !pending) setConfirmRevoke(false); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Revogar acesso</DialogTitle>
              <DialogDescription>
                <strong>{username}</strong> perderá o acesso à casa <strong>{venueName}</strong>.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:space-x-0">
              <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirmRevoke(false)}>Cancelar</Button>
              <Button type="button" variant="destructive" disabled={pending} onClick={onRevoke}>
                {pending ? "Salvando…" : "Revogar acesso"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function VenueAccessContent({ venueId, actorId }: { venueId: string; actorId: string }) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useListFilterState("usuarios-e-acessos", { search: "" });
  const [search] = useDebounce(filter.search.trim(), 250);
  const [action, setAction] = useState<Action | null>(null);
  const [activeTab, setActiveTab] = useState("users");
  const [creatingFunction, setCreatingFunction] = useState(false);
  const key = ["venue-access", venueId] as const;
  const list = useInfiniteQuery({
    queryKey: [...key, "list", actorId, search],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => venueAccessService.list(venueId, search, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor,
    retry: false,
  });
  const first = list.data?.pages[0];
  const visibleTab = first?.canViewFunctions ? activeTab : "users";
  const organizationId = first?.venue.organizationId ?? "";
  const functionsQuery = useQuery({
    queryKey: ["permission-function", organizationId],
    queryFn: () => permissionFunctionService.list(organizationId),
    enabled: Boolean(organizationId && first?.canViewFunctions),
  });
  const functions = first?.canViewFunctions ? (functionsQuery.data ?? []).filter((item) =>
    item.permissions.some((permission) => first.delegablePermissions.includes(permission))) : [];
  const mutation = useMutation({
    mutationFn: async ({ selected, userId, permissions, functionId, team }: {
      selected: Action; userId: string; permissions: string[]; functionId?: string; team?: TeamChoice;
    }) => {
      if (functionId) {
        const revision = selected.kind === "details" ? selected.user.revision : undefined;
        return permissionFunctionService.apply(venueId, userId, functionId, "venue", revision, team);
      }
      if (selected.kind === "grant") await venueAccessService.grant(venueId, userId, permissions, team);
      else if (selected.kind === "details") await venueAccessService.edit(venueId, selected.user, permissions);
      else await venueAccessService.revoke(venueId, selected.user);
      return { omitted: [] as string[] };
    },
    onSuccess: async (result, input) => {
      setAction(null);
      await queryClient.invalidateQueries({ queryKey: ["venue-access", venueId] });
      notifySuccess({
        title: input.selected.kind === "revoke" ? "Acesso revogado" : "Acesso atualizado",
        description: omittedPermissionMessage(result?.omitted ?? []),
      });
    },
    onError: async (error) => {
      notifyError(error, { fallback: "Não foi possível atualizar o acesso. Tente novamente." });
      if (isAxiosError(error) && [403, 404, 409].includes(error.response?.status ?? 0)) setAction(null);
      await queryClient.invalidateQueries({ queryKey: ["venue-access", venueId] });
    },
  });
  const users = list.data?.pages.flatMap((page) => page.users) ?? [];
  const editor = action && action.kind !== "revoke" ? action : null;
  return (
    <DashboardLayout title="Usuários e acessos" subtitle={first?.venue.name}>
      <Tabs value={visibleTab} onValueChange={setActiveTab} className="space-y-4">
        {first?.canViewFunctions && (
          <PageTabs tabs={accessTabs} activeTab={visibleTab} aria-label="Usuários e funções" className="w-fit" />
        )}
        <TabsContent value="users" className="space-y-4">
          {editor && first && !list.isError ? (
            <AccessForm key={editor.kind === "grant" ? "grant" : editor.user.userId} action={editor} venueId={venueId} actorId={actorId}
              venueName={first.venue.name} delegable={first.delegablePermissions} functions={functions} pending={mutation.isPending}
              onClose={() => setAction(null)}
              onRevoke={() => {
                if (editor.kind !== "details") return;
                mutation.mutate({ selected: { kind: "revoke", user: editor.user }, userId: editor.user.userId, permissions: [] });
              }}
              onConfirm={(values) => mutation.mutate({ selected: editor, ...values })} />
          ) : <>
          <div className="flex flex-col gap-3 rounded-3xl border bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="h-10 rounded-full bg-white pl-9" aria-label="Buscar usuários com acesso"
                placeholder="Buscar por nome..." maxLength={100} value={filter.search}
                onChange={(event) => setFilter({ search: event.target.value })} />
            </div>
            {first && !list.isError && (
              <Button className="h-10 shrink-0 rounded-full bg-eventhub-primary hover:bg-indigo-600"
                onClick={() => setAction({ kind: "grant" })}>
                <UserPlus className="h-4 w-4" /> Conceder acesso
              </Button>
            )}
          </div>
          {list.isLoading && <Skeleton className="h-36 w-full rounded-2xl" />}
          {list.isError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
              <p>Não foi possível carregar os acessos da casa.</p>
              <Button variant="outline" size="sm" onClick={() => void list.refetch()}>Tentar novamente</Button>
            </div>
          )}
          {list.isSuccess && users.length === 0 && (
            <EmptyState
              title={search ? "Nenhum usuário encontrado para essa busca." : "Nenhum usuário com acesso à casa."}
              hasEditPermission={Boolean(search)}
              actionText="Limpar busca"
              onAction={() => setFilter({ search: "" })}
            />
          )}
          {users.length > 0 && (
            <ul aria-label="Usuários com acesso à casa" className="divide-y rounded-2xl border bg-white p-1 shadow-sm">
              {users.map((user) => (
                <li key={user.userId}>
                  <button type="button"
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-4"
                    onClick={() => setAction({ kind: "details", user })}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Users aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
                      <span className="break-words text-sm font-medium">{user.name}</span>
                      {user.role && <Badge variant="secondary" className="ml-auto max-w-full break-words">{user.role}</Badge>}
                    </span>
                    <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {list.hasNextPage && <Button variant="outline" className="rounded-full" disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}>Mais usuários</Button>}
          </>}
        </TabsContent>
        {first?.canViewFunctions && organizationId && (
          <TabsContent value="functions">
            {creatingFunction && first.canCreateFunctions ? (
              <PermissionFunctionForm organizationId={organizationId} onCancel={() => setCreatingFunction(false)} />
            ) : (
              <PermissionFunctionPanel organizationId={organizationId} canCreate={first.canCreateFunctions}
                onCreate={() => setCreatingFunction(true)} />
            )}
          </TabsContent>
        )}
      </Tabs>
    </DashboardLayout>
  );
}

export default function VenueAccessUsers() {
  const { id } = useParams();
  const actorId = useUserStore((state) => state.user?.id);
  return id && actorId ? <VenueAccessContent key={`${id}:${actorId}`} venueId={id} actorId={actorId} /> : null;
}
