import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  applySharePreview,
  classifySharePath,
  institutionalPreview,
  loadVenuePreview,
  venuePreviewFromPublic,
} from "../../share-preview.mjs";

const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

describe("prévia de compartilhamento", () => {
  it("personaliza apresentação e links e mantém proposta, evento e rota inválida na capa institucional", () => {
    expect(classifySharePath("/espaco/AR756/apresentacao").kind).toBe("venue");
    expect(classifySharePath("/venue/AR756/links").venueKey).toBe("AR756");
    expect(classifySharePath("/links", "casa.example").hostShort).toBe(true);
    expect(classifySharePath("/links", "event-hub-dashboard.vercel.app").kind).toBe("institutional");
    expect(classifySharePath("/espaco/AR756/orcamento/abc").kind).toBe("institutional");
    expect(classifySharePath("/espaco/AR756/orcamento/abc/evento").kind).toBe("institutional");
    expect(classifySharePath("/%E0%A4%A").kind).toBe("institutional");
  });

  it("usa nome e foto pública e descarta preço, endereço e dado de cliente", () => {
    const preview = venuePreviewFromPublic({
      name: "Casa <Bela>",
      slogan: "Vista para o mar",
      street: "Rua Secreta",
      whatsappNumber: "11999999999",
      pricing: { amount: 1000 },
      images: [{ imageUrl: "https://cdn.example/foto.jpg" }, { imageUrl: "/privada.png" }],
    }, "https://event-hub-dashboard.vercel.app/espaco/Casa/apresentacao?token=segredo");
    expect(preview.title).toBe("Casa <Bela> · EventHub");
    expect(preview.description).toBe("Vista para o mar");
    expect(preview.image).toBe("https://cdn.example/foto.jpg");
    expect(preview.canonical).not.toContain("token");
    expect(JSON.stringify(preview)).not.toContain("Rua Secreta");
    expect(JSON.stringify(preview)).not.toContain("11999999999");
    expect(JSON.stringify(preview)).not.toContain("1000");
    const rendered = applySharePreview(html, preview);
    expect(rendered).toContain("Casa &lt;Bela&gt;");
    expect(rendered).toContain("https://cdn.example/foto.jpg");
    expect(rendered).not.toContain("Rua Secreta");
  });

  it("cai na capa institucional sem foto https, sem API ou com espaço inexistente", async () => {
    const missingPhoto = venuePreviewFromPublic({ name: "Casa" }, "https://event-hub-dashboard.vercel.app/espaco/Casa/links");
    expect(missingPhoto.image).toContain("/brand/eventhub-social-20261215.jpg");
    const offline = await loadVenuePreview({
      apiBase: "",
      venueKey: "Casa",
      pageUrl: "https://event-hub-dashboard.vercel.app/espaco/Casa/apresentacao",
    });
    expect(offline.title).toBe(institutionalPreview().title);
    const missing = await loadVenuePreview({
      apiBase: "https://api.example",
      venueKey: "Sumiu",
      pageUrl: "https://event-hub-dashboard.vercel.app/espaco/Sumiu/apresentacao",
      fetchImpl: async () => ({ ok: false, json: async () => ({}) }),
    });
    expect(missing.image).toContain("eventhub-social-20261215.jpg");
    expect(applySharePreview("<html></html>", institutionalPreview())).toBe("<html></html>");
  });
});
