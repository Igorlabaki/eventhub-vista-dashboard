import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { functionPackageSummary, permissionFunctionCopy } from "@/lib/permission-function-form";
import { permissionFunctionService } from "@/services/permission-function.service";

export function PermissionFunctionPanel({
  organizationId,
  canCreate,
  onCreate,
}: {
  organizationId: string;
  canCreate: boolean;
  onCreate: () => void;
}) {
  const list = useQuery({
    queryKey: ["permission-function", organizationId],
    queryFn: () => permissionFunctionService.list(organizationId),
  });
  return (
    <section aria-label="Funções" className="mb-6 space-y-3">
      {canCreate && <PageHeader isFormOpen={false} onCreateClick={onCreate} createButtonText="Nova função" />}
      <p className="text-sm text-muted-foreground">{permissionFunctionCopy.list}</p>
      {list.isError && <p className="text-sm text-muted-foreground">Não foi possível carregar os atalhos.</p>}
      {list.isSuccess && list.data.length === 0 && <p className="text-sm text-muted-foreground">{permissionFunctionCopy.empty}</p>}
      {list.data && list.data.length > 0 && (
        <ul className="space-y-2">
          {list.data.map((item) => {
            const summary = functionPackageSummary(item.permissions);
            return (
              <li key={item.id} className="rounded-md border bg-white px-4 py-3">
                <p className="text-sm font-medium">{item.name}</p>
                {summary && <p className="text-sm text-muted-foreground">{summary}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
