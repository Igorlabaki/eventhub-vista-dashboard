import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { FormLayout } from "@/components/ui/form-layout";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { permissionFunctionService } from "@/services/permission-function.service";
import {
  accessCountLabel,
  canCreateFunction,
  permissionFunctionCopy,
  permissionFunctionGroups,
  withGroup,
} from "@/lib/permission-function-form";

const schema = z.object({
  name: z.string().trim().min(1, "Dê um nome à função.").max(80),
});

export function PermissionFunctionForm({ organizationId, onCancel }: { organizationId: string; onCancel: () => void }) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: "" },
  });
  const name = form.watch("name");
  const create = useMutation({
    mutationFn: (values: { name: string; permissions: string[] }) => permissionFunctionService.create(organizationId, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["permission-function", organizationId] });
      notifySuccess({ title: "Função criada", description: "Ninguém foi alterado. Escolha este atalho ao liberar uma pessoa." });
      onCancel();
    },
    onError: (error) => notifyError(error, { fallback: "Não foi possível criar a função." }),
  });
  const submit = (values: z.infer<typeof schema>) => {
    if (!canCreateFunction(values.name, selected) || create.isPending) return;
    create.mutate({ name: values.name.trim(), permissions: selected });
  };
  return (
    <FormLayout
      form={form}
      title="Nova função"
      onSubmit={submit}
      onCancel={onCancel}
      isSubmitting={create.isPending}
      submitLabel="Criar"
      customSubmitButton={
        <Button type="submit" disabled={!canCreateFunction(name, selected) || create.isPending}>
          {create.isPending ? "Salvando..." : "Criar"}
        </Button>
      }
    >
      <p className="text-sm text-muted-foreground">{permissionFunctionCopy.intro}</p>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Nome da função</FormLabel>
            <FormControl>
              <Input aria-label="Nome da função" maxLength={80} placeholder="Ex.: Segurança" {...field} />
            </FormControl>
            <FormDescription>{permissionFunctionCopy.nameHelp}</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      {permissionFunctionGroups.map((group) => {
        const keys = group.items.map((item) => item.key);
        return (
          <section key={group.id} aria-label={group.title} className="space-y-3 border-t pt-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <h3 className="text-base font-semibold">{group.title}</h3>
                <p className="text-sm text-muted-foreground">{group.description}</p>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setSelected((current) => withGroup(current, keys, true))}>
                  Marcar todos
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setSelected((current) => withGroup(current, keys, false))}>
                  Limpar
                </Button>
              </div>
            </div>
            <ul className="divide-y">
              {group.items.map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{item.label}</p>
                    <p className="text-sm text-muted-foreground">{item.detail}</p>
                  </div>
                  <Switch
                    checked={selected.includes(item.key)}
                    aria-label={`${group.title}: ${item.label}`}
                    onCheckedChange={(checked) => setSelected((current) => withGroup(current, [item.key], checked === true))}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className="text-sm font-medium">{accessCountLabel(selected.length)}</p>
    </FormLayout>
  );
}
