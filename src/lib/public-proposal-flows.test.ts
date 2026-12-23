import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { matchesPublicRoute } from "./public-routes";

describe("fluxos públicos fora do recorte de PII, pessoas e programação", () => {
  it("formulário, avaliação, apresentação, regras e links da casa continuam públicos", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain('path="/venue/:id/form"');
    expect(app).toContain('path="/avaliacao/:token"');
    expect(app).toContain('path="/espaco/:id/apresentacao"');
    expect(app).toContain('path="/espaco/:id/regras"');
    expect(app).toContain('path="/espaco/:id/links"');
    expect(matchesPublicRoute("/venue/AR756/form")).toBe(true);
    expect(matchesPublicRoute("/avaliacao/token-de-avaliacao")).toBe(true);
    expect(matchesPublicRoute("/espaco/AR756/apresentacao")).toBe(true);
    expect(matchesPublicRoute("/espaco/AR756/regras")).toBe(true);
    expect(matchesPublicRoute("/espaco/AR756/links")).toBe(true);
  });
});
