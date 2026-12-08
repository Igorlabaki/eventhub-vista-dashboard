import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ServiceMenu } from "@/types/service";

interface Props {
  value: ServiceMenu;
  onChange: (menu: ServiceMenu) => void;
}

export function ServiceMenuEditor({ value, onChange }: Props) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-medium">Cardápio</legend>
      {value.map((section, index) => {
        const update = (next: ServiceMenu[number]) =>
          onChange(value.map((entry, position) => position === index ? next : entry));
        const moveSectionUp = () => {
          const next = [...value];
          [next[index - 1], next[index]] = [next[index], next[index - 1]];
          onChange(next);
        };

        return (
          <div key={index} className="space-y-2 rounded-md border p-3">
            <div className="flex flex-wrap gap-2">
              <Input aria-label="Nome da seção" placeholder="Ex. Entradas" required maxLength={120}
                value={section.name} onChange={(event) => update({ ...section, name: event.target.value })} />
              <Button type="button" variant="ghost" onClick={() => onChange(value.filter((_, position) => position !== index))}>
                Remover seção
              </Button>
              {index > 0 && <Button type="button" size="sm" variant="ghost" onClick={moveSectionUp}>Subir seção</Button>}
            </div>
            {section.items.map((item, itemIndex) => {
              const updateItem = (next: typeof item) => update({
                ...section,
                items: section.items.map((entry, position) => position === itemIndex ? next : entry),
              });
              return (
                <div key={itemIndex} className="space-y-2 rounded-md bg-muted/30 p-2">
                  <Input aria-label="Nome do item" placeholder="Ex. Bruschetta" required maxLength={120}
                    value={item.name} onChange={(event) => updateItem({ ...item, name: event.target.value })} />
                  <Input aria-label="Descrição do item" placeholder="Descrição opcional" maxLength={500}
                    value={item.description ?? ""} onChange={(event) => updateItem({ ...item, description: event.target.value })} />
                  <Button type="button" size="sm" variant="ghost" onClick={() => update({
                    ...section, items: section.items.filter((_, position) => position !== itemIndex),
                  })}>Remover item</Button>
                  {itemIndex > 0 && <Button type="button" size="sm" variant="ghost" onClick={() => {
                    const items = [...section.items];
                    [items[itemIndex - 1], items[itemIndex]] = [items[itemIndex], items[itemIndex - 1]];
                    update({ ...section, items });
                  }}>Subir item</Button>}
                </div>
              );
            })}
            <Button type="button" size="sm" variant="outline" disabled={section.items.length >= 100}
              onClick={() => update({ ...section, items: [...section.items, { name: "" }] })}>
              Adicionar item
            </Button>
          </div>
        );
      })}
      <Button type="button" variant="outline" disabled={value.length >= 30}
        onClick={() => onChange([...value, { name: "", items: [] }])}>
        Adicionar seção
      </Button>
    </fieldset>
  );
}
