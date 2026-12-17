import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { showPublicCategoryChoiceHint } from "@/components/sellers/SellerCommissionSettings";
import { CategoryPublicSwitch } from "./rental-catalog-editor";

const hint = "ligue <strong>Mostrar no formulário público</strong> em pelo menos duas categorias, em Metas e Preços.";

function toggle(id: string, publicEnabled: boolean, canEdit = true) {
  return renderToStaticMarkup(
    <CategoryPublicSwitch category={{ id, publicEnabled }} canEdit={canEdit} saving={false} onToggle={() => undefined} />,
  );
}

describe("toggle de publicação da categoria", () => {
  it("mostra o estado da categoria selecionada e desabilita sem permissão", () => {
    const events = toggle("event", true);
    const film = toggle("film", false);
    const locked = toggle("event", true, false);
    expect(events).toContain("Mostrar no formulário público");
    expect(events).toContain('id="categoria-publica-event"');
    expect(events).toContain('aria-checked="true"');
    expect(film).toContain('id="categoria-publica-film"');
    expect(film).toContain('aria-checked="false"');
    expect(locked).toContain("disabled");
    expect(film).not.toContain("Mostrar categorias no formulário público");
  });

  it("os dois painéis gravam a categoria e o aviso deixa de citar o checkbox único", () => {
    const strip = readFileSync("src/components/goal/rental-catalog-editor.tsx", "utf8");
    const panel = readFileSync("src/components/goal/RentalCategoriesPanel.tsx", "utf8");
    const sellers = readFileSync("src/components/sellers/SellerCommissionSettings.tsx", "utf8");
    for (const source of [strip, panel]) {
      expect(source).toContain("CategoryPublicSwitch");
      expect(source).toContain("publicEnabled: enabled");
      expect(source).not.toContain("rentalCategoriesService.publicEnabled");
      expect(source).not.toContain("Mostrar categorias no formulário público");
    }
    expect(sellers).toContain(hint);
    expect(sellers).not.toContain("ative <strong>Mostrar categorias no formulário público</strong>");
    expect(showPublicCategoryChoiceHint(2, false)).toBe(true);
    expect(showPublicCategoryChoiceHint(2, true)).toBe(false);
    expect(showPublicCategoryChoiceHint(1, false)).toBe(false);
  });

  it("a faixa mostra o erro do toggle quando nenhum formulário está aberto", () => {
    const strip = readFileSync("src/components/goal/rental-catalog-editor.tsx", "utf8");
    const list = strip.slice(strip.indexOf("function RentalCategoryStrip"), strip.indexOf("function RuleEditor"));
    const marker = '{error && !catalog.editor && <p className="text-sm text-destructive" role="alert">{error}</p>}';
    expect(list).toContain(marker);
    expect(list.indexOf(marker)).toBeLessThan(list.indexOf("<CategoryPublicSwitch"));
  });
});
