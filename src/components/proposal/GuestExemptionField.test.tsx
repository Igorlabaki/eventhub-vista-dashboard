import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HalfGuestField, GuestExemptionField, guestSplitError, guestSplitHelp, showsGuestSplit } from "./GuestExemptionField";

const text = (node: ReactElement) => renderToStaticMarkup(node).replace(/\u00a0/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("convidados meia", () => {
  it("mostra o campo só na locação por pessoa", () => {
    expect(showsGuestSplit("PER_PERSON", false)).toBe(true);
    expect(showsGuestSplit("PER_PERSON_HOUR", false)).toBe(true);
    expect(showsGuestSplit("PER_DAY", false)).toBe(false);
    expect(showsGuestSplit("PER_PERSON_DAY", false)).toBe(false);
    expect(showsGuestSplit("PER_PERSON", true)).toBe(false);
  });

  it("meia zero mantém o texto de pagantes", () => {
    expect(guestSplitHelp(80, 70, 0)).toBe("10 de 80 convidados pagantes na locação");
    expect(text(<GuestExemptionField value="70" guests={80} onChange={() => undefined} />)).toContain("10 de 80 convidados pagantes na locação");
    expect(text(<HalfGuestField value="" exempt="70" guests={80} onChange={() => undefined} />)).not.toContain("inteira");
  });

  it("mostra inteira, meia e isentos e esconde o texto antigo", () => {
    expect(guestSplitHelp(80, 70, 4)).toBe("6 inteira · 4 meia · 70 isentos");
    const half = text(<HalfGuestField value="4" exempt="70" guests={80} onChange={() => undefined} />);
    expect(half).toContain("Convidados meia");
    expect(half).toContain("6 inteira · 4 meia · 70 isentos");
    expect(text(<GuestExemptionField value="70" guests={80} half={4} onChange={() => undefined} />)).not.toContain("pagantes na locação");
  });

  it("soma acima do total é erro e o valor digitado permanece", () => {
    expect(guestSplitError("70", "11", 80)).toBe("Isentos e meia, somados, não passam do total de convidados.");
    const html = renderToStaticMarkup(<HalfGuestField value="11" exempt="70" guests={80} onChange={() => undefined} />);
    expect(html).toContain("não passam do total de convidados");
    expect(html).toContain('value="11"');
  });
});
