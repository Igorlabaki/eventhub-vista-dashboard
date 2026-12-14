import { functionChosenCopy, functionPackagePhrase, permissionFunctionCopy } from "@/lib/permission-function-form";

export type PermissionFunctionOption = { id: string; name: string; permissions: string[] };

export function PermissionFunctionSelect({
  functions,
  value,
  onChange,
}: {
  functions: PermissionFunctionOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const picked = functions.find((item) => item.id === value);
  return (
    <div className="space-y-1 text-sm">
      <label className="flex h-10 items-center gap-2">
        Função
        <select aria-label="Função" className="h-10 rounded-md border bg-white px-2" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="custom">Personalizado</option>
          {functions.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
      </label>
      <p className="text-muted-foreground">{permissionFunctionCopy.selector}</p>
      {picked && (
        <>
          <p>{functionChosenCopy(picked.name)}</p>
          <p className="text-muted-foreground">{functionPackagePhrase(picked.name, picked.permissions)}</p>
        </>
      )}
    </div>
  );
}
