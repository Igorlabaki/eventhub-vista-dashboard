import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { useCallback, useEffect, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import AccessDenied from "@/components/accessDenied";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { api } from "@/lib/axios";

type Entry = { id: string; createdAt: string | null };
type Venue = Entry & { name: string; organizationName: string };
type User = Entry & { username: string; email: string };
type Page<T> = { total: number; items: T[]; hasNextPage: boolean };
type Search = { q: string; page: number };

const date = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

interface RegistryProps<T extends Entry> {
  userId: string;
  kind: "venues" | "users";
  title: string;
  label: string;
  empty: string;
  noResults: string;
  columns: [string, string];
  fields: (item: T) => [string, string];
  onDenied: () => void;
  load: (search: Search, signal: AbortSignal) => Promise<Page<T>>;
}

function Registry<T extends Entry>({
  userId, kind, title, label, empty, noResults, columns, fields, onDenied, load,
}: RegistryProps<T>) {
  const inputId = useId();
  const [lastTotal, setLastTotal] = useState<number>();
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState<Search>({ q: "", page: 1 });
  const query = useQuery({
    queryKey: ["platform-admin", userId, kind, search],
    queryFn: ({ signal }) => load(search, signal),
    gcTime: 0,
    retry: false,
  });

  const status = isAxiosError(query.error) ? query.error.response?.status : undefined;
  const denied = status === 401 || status === 403;
  useEffect(() => {
    if (denied) onDenied();
  }, [denied, onDenied]);

  const data = query.isError ? undefined : query.data;
  const total = data?.total;
  useEffect(() => {
    if (total !== undefined) setLastTotal(total);
  }, [total]);

  return (
    <section aria-label={title} className="min-w-0 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
          <p className="text-3xl font-semibold tabular-nums">{(query.isError ? undefined : total ?? lastTotal) ?? "—"}</p>
        </CardHeader>
      </Card>
      <Card>
        <CardContent className="space-y-4 pt-6">
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch({ q: draft.trim(), page: 1 });
            }}
          >
            <label htmlFor={inputId} className="text-sm font-medium">{label}</label>
            <div className="flex flex-wrap items-center gap-2">
              <Input id={inputId} className="min-w-0 basis-40 grow" maxLength={254} value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (!event.target.value) setSearch({ q: "", page: 1 });
                }} />
              <Button type="submit">Buscar</Button>
              {(draft || search.q) && (
                <Button type="button" variant="ghost" onClick={() => {
                  setDraft("");
                  setSearch({ q: "", page: 1 });
                }}>Limpar</Button>
              )}
            </div>
          </form>
          {query.isPending && (
            <div role="status" aria-busy="true" className="space-y-2">
              <span className="sr-only">Carregando cadastros…</span>
              {[0, 1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-8 motion-reduce:animate-none" />)}
            </div>
          )}
          {query.isError && !denied && (
            <ErrorFeedback error={query.error} fallback="Não foi possível carregar os cadastros." onRetry={() => void query.refetch()} />
          )}
          {data && data.items.length === 0 && (
            <p role="status">{data.total === 0 ? empty : search.q && search.page === 1 ? noResults : "Nenhum cadastro nesta página."}</p>
          )}
          {data && data.items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm" aria-label={title}>
                <thead>
                  <tr className="border-b">
                    {columns.map((column) => <th key={column} scope="col" className="p-2">{column}</th>)}
                    <th scope="col" className="p-2">Data de cadastro</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => {
                    const [first, second] = fields(item);
                    return (
                      <tr key={item.id} className="border-b last:border-0">
                        <td className="break-all p-2">{first}</td>
                        <td className="break-all p-2">{second}</td>
                        <td className="whitespace-nowrap p-2">{item.createdAt ? date.format(new Date(item.createdAt)) : "Indisponível"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {data && (data.hasNextPage || search.page > 1) && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="outline" disabled={search.page === 1}
                onClick={() => setSearch({ ...search, page: search.page - 1 })}>Anterior</Button>
              <span className="text-sm">Página {search.page}</span>
              <Button variant="outline" disabled={!data.hasNextPage}
                onClick={() => setSearch({ ...search, page: search.page + 1 })}>Próxima</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function AdminRegistries({ userId }: { userId: string }) {
  const [denied, setDenied] = useState(false);
  const deny = useCallback(() => setDenied(true), []);
  if (denied) return <AccessDenied />;

  return (
    <DashboardLayout title="Administração geral" subtitle="Cadastros do EventHub">
      <div className="grid gap-6 xl:grid-cols-2">
        <Registry<Venue> userId={userId} kind="venues" title="Espaços cadastrados"
          label="Buscar por espaço ou organização" empty="Nenhum espaço cadastrado"
          noResults="Nenhum espaço encontrado" columns={["Espaço", "Organização"]}
          fields={(item) => [item.name, item.organizationName]} onDenied={deny}
          load={async (params, signal) => (await api.get<Page<Venue>>("/admin/venues", { params, signal })).data} />
        <Registry<User> userId={userId} kind="users" title="Usuários cadastrados"
          label="Buscar por nome de usuário ou e-mail" empty="Nenhum usuário cadastrado"
          noResults="Nenhum usuário encontrado" columns={["Nome de usuário", "E-mail"]}
          fields={(item) => [item.username, item.email]} onDenied={deny}
          load={async (search, signal) => (await api.post<Page<User>>("/admin/users/search", search, { signal })).data} />
      </div>
    </DashboardLayout>
  );
}

export default function AdminDashboard() {
  const { userId, access } = useAdminAccess();
  if (access.data === false) return <AccessDenied />;
  if (userId && access.data === true && !access.isError) return <AdminRegistries key={userId} userId={userId} />;

  return (
    <DashboardLayout title="Administração geral">
      {access.isError ? (
        <div role="alert" className="space-y-2">
          <ErrorFeedback error={access.error} fallback="Não foi possível verificar o acesso." />
          <Button onClick={() => void access.refetch()}>Tentar novamente</Button>
        </div>
      ) : <ContentSkeleton label="Verificando acesso…" blocks={["h-7 w-48","h-20","h-10","h-12","h-12"]} />}
    </DashboardLayout>
  );
}
