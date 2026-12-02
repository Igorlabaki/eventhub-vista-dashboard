import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { cn } from "@/lib/utils";
import { SidebarNav } from "@/components/SidebarNav";
import { mobileSidebarSheetClassName } from "./mobile-sidebar-sheet";


const useAdminAccess = vi.hoisted(() => vi.fn(() => ({
  access: { data: false, isError: false },
})));

vi.mock("@/hooks/useAdminAccess", () => ({ useAdminAccess }));

function classOf(html: string, attr: string) {
  const tag = html.match(new RegExp(`<div[^>]*${attr}[^>]*>`))?.[0] ?? "";
  return tag.match(/class="([^"]*)"/)?.[1] ?? "";
}

function nav(showOnMobile: boolean) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <SidebarNav showOnMobile={showOnMobile} onClose={() => undefined} />
    </MemoryRouter>,
  );
}

describe("sidebar mobile", () => {
  it("mantem a coluna flex no celular e a altura da tela no desktop", () => {
    const mobile = classOf(nav(true), 'data-mobile-nav="true"');
    expect(mobile).toContain("flex");
    expect(mobile).toContain("h-full");
    expect(mobile).toContain("min-h-0");
    expect(mobile).not.toMatch(/(^|\s)block(\s|$)/);
    expect(mobile).not.toContain("h-screen");
    expect(mobile).toContain("min-h-11");

    const mobileHtml = nav(true);
    expect(mobileHtml).toContain("overflow-y-auto");
    expect(mobileHtml).toContain("overscroll-y-contain");
    expect(mobileHtml).toContain("min-h-11");
    expect(mobileHtml).toContain("min-w-11");

    const desktop = nav(false);
    const desktopClass = classOf(desktop, 'class="');
    expect(desktop).toContain("h-screen");
    expect(desktop).toContain("hidden");
    expect(desktop).toContain("md:flex");
    expect(desktop).not.toContain("min-h-11");
    expect(desktop).not.toContain("h-dvh");
    expect(desktopClass).not.toContain("data-mobile-nav");
  });

  it("coloca Administração geral acima de Organizações apenas para admins globais", () => {
    for (const mobile of [true, false]) {
      expect(nav(mobile)).not.toContain('href="/admin"');
      useAdminAccess.mockReturnValueOnce({ access: { data: true, isError: false } });
      const html = nav(mobile);
      const admin = html.indexOf('href="/admin"');
      expect(admin).toBeGreaterThan(-1);
      expect(admin).toBeLessThan(html.indexOf('href="/dashboard"'));
    }
  });

  it("a folha usa a altura visivel, deixa faixa para fechar e nao duplica o botao", () => {
    const merged = cn(
      "inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm p-6 gap-4",
      mobileSidebarSheetClassName,
    );
    expect(merged).toContain("h-dvh");
    expect(merged).toContain("max-h-dvh");
    expect(merged).toContain("!bottom-auto");
    expect(merged).not.toMatch(/(^|\s)h-full(\s|$)/);
    expect(merged).not.toContain("sm:max-w-sm");
    expect(merged).toContain("max-w-[calc(100vw-3rem)]");
    expect(merged).toContain("p-0");
    expect(merged).not.toMatch(/(^|\s)p-6(\s|$)/);
    expect(merged).toContain("motion-reduce:animate-none");
    expect(merged).toContain("pb-[env(safe-area-inset-bottom)]");
    expect(merged).toContain("bg-white");
  });
});
