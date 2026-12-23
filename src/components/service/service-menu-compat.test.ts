import { describe, expect, it } from "vitest";
import { identifyMenu, removeUnavailableMenuPhotos } from "./ServiceMenuEditor";
import type { ServiceArtwork, ServiceMenu } from "@/types/service";

const photoId = "18075b20-55f1-4b66-bbf4-4132150971bd";
const sectionId = "b4ea7023-966b-4890-a65a-3be8b9907681";
const itemId = "ba8a467c-fc64-4e50-8e3e-6a5cb278b6d3";

const legacy: ServiceMenu = JSON.parse(JSON.stringify([
  { name: "Entradas", items: [{ name: "Croquete" }] },
]));

const enriched: ServiceMenu = JSON.parse(JSON.stringify([
  {
    id: sectionId,
    name: "Entradas",
    items: [{ id: itemId, name: "Croquete", description: "Casquinha", photoArtworkId: photoId }],
  },
]));

describe("leitores de cardápio", () => {
  it("lê o registro antigo sem IDs e o novo com campos aditivos", () => {
    expect(legacy[0].id).toBeUndefined();
    expect(legacy[0].items[0]).toEqual({ name: "Croquete" });
    expect(enriched[0].id).toBe(sectionId);
    expect(enriched[0].items[0].photoArtworkId).toBe(photoId);
  });

  it("regrava o cardápio preservando IDs, descrição e foto", () => {
    const identified = identifyMenu(legacy);
    expect(identified[0].id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(identified[0].items[0].id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(identified[0].items[0].name).toBe("Croquete");

    const rewritten = JSON.parse(JSON.stringify(identifyMenu(enriched))) as ServiceMenu;
    expect(rewritten).toEqual(enriched);
    expect(identifyMenu(rewritten, true)[0].id).not.toBe(sectionId);
    expect(identifyMenu(rewritten, true)[0].items[0].photoArtworkId).toBe(photoId);
  });

  it("retira foto de PDF ou arte removida e conserva a imagem válida", () => {
    const gallery: ServiceArtwork[] = [
      { id: photoId, mimeType: "image/webp", caption: "Croquete", isPublic: false },
      { id: "41cc4833-49b1-4395-80e8-d7bb44ad20c7", mimeType: "application/pdf", caption: "PDF", isPublic: true },
    ];
    expect(removeUnavailableMenuPhotos(enriched, gallery)[0].items[0].photoArtworkId).toBe(photoId);
    expect(removeUnavailableMenuPhotos(enriched, gallery.slice(1))[0].items[0].photoArtworkId).toBeUndefined();
  });
});
