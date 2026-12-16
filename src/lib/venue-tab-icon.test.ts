import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EVENTHUB_TAB_ICON, applyVenueTabIcon, venueTabIconHref } from "./venue-tab-icon";

const pages = [
  "../pages/ProposalView.tsx",
  "../pages/VenuePresentation.tsx",
  "../pages/VenueLinks.tsx",
  "../components/proposal/PublicVenueListShell.tsx",
  "../pages/VenueDashboard.tsx",
  "../pages/ProposalForm.tsx",
];

describe("icone da aba", () => {
  it("usa a URL do espaco e volta o favicon do EventHub quando nao ha icone", () => {
    expect(venueTabIconHref(" https://cdn.example/icone.png ")).toBe("https://cdn.example/icone.png");
    expect(venueTabIconHref(null)).toBe(EVENTHUB_TAB_ICON);
    expect(venueTabIconHref("")).toBe(EVENTHUB_TAB_ICON);
    expect(venueTabIconHref("   ")).toBe(EVENTHUB_TAB_ICON);
  });

  it("as telas que trocam o titulo tambem trocam o icone e nao criam outro tipo de icone", () => {
    for (const page of pages) {
      const source = readFileSync(new URL(page, import.meta.url), "utf8");
      expect(source).toContain("applyVenueTabIcon(");
      expect(source).not.toContain("apple-touch-icon");
      expect(source).not.toContain("manifest");
    }
  });

  it("esconde os icones institucionais enquanto o espaco tem favicon e restaura o conjunto ao sair", () => {
    type IconLink = {
      rel: string;
      href: string | null;
      attrs: Record<string, string>;
      setAttribute: (name: string, value: string) => void;
      getAttribute: (name: string) => string | null;
      removeAttribute: (name: string) => void;
      remove: () => void;
    };
    const links: IconLink[] = [];
    const make = (href: string | null, marker: string): IconLink => {
      const link = {
        rel: "icon",
        href,
        attrs: marker ? { "data-eventhub-icon": marker } : {},
        setAttribute(name: string, value: string) {
          this.attrs[name] = value;
          if (name === "href") this.href = value;
        },
        getAttribute(name: string) {
          if (name === "href") return this.href;
          return this.attrs[name] ?? null;
        },
        removeAttribute(name: string) {
          if (name === "href") this.href = null;
          delete this.attrs[name];
        },
        remove() {
          const index = links.indexOf(this);
          if (index >= 0) links.splice(index, 1);
        },
      };
      return link;
    };
    links.push(make("/favicon.ico", "default"), make("/favicon.svg", "default"));
    const doc = {
      head: {
        querySelectorAll: (selector: string) => selector.includes("default")
          ? links.filter((link) => link.attrs["data-eventhub-icon"] === "default")
          : [],
        querySelector: (selector: string) => selector.includes("venue")
          ? links.find((link) => link.attrs["data-eventhub-icon"] === "venue") ?? null
          : null,
        appendChild: (link: IconLink) => { links.push(link); },
      },
      createElement: () => make(null, ""),
    };
    const restore = applyVenueTabIcon("https://cdn.example/icone.png", doc as unknown as Document);
    expect(links.find((link) => link.attrs["data-eventhub-icon"] === "venue")?.href).toBe("https://cdn.example/icone.png");
    expect(links.filter((link) => link.attrs["data-eventhub-icon"] === "default").every((link) => link.href === null)).toBe(true);
    restore();
    expect(links.some((link) => link.attrs["data-eventhub-icon"] === "venue")).toBe(false);
    expect(links.map((link) => link.href)).toEqual(["/favicon.ico", "/favicon.svg"]);
  });
});
