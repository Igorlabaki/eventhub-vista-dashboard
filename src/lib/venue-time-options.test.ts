import { expect, it } from "vitest";
import { EMPTY_VENUE_WINDOW_MESSAGE, venueTimeOptions, venueWindowLabel, withSavedClock } from "./venue-time-options";

it("casa 10:00-22:00 inclui as pontas e exclui meia hora fora", () => {
  const options = venueTimeOptions("10:00", "22:00");
  expect(options).toContain("10:00");
  expect(options).toContain("22:00");
  expect(options).not.toContain("09:30");
  expect(options).not.toContain("22:30");
  expect(venueWindowLabel("10:00", "22:00")).toBe("Horário disponível: 10:00 - 22:00");
});

it("sem abertura e sem fechamento lista o dia de 00:00 a 23:30", () => {
  const options = venueTimeOptions(null, null);
  expect(options[0]).toBe("00:00");
  expect(options.at(-1)).toBe("23:30");
  expect(options).toHaveLength(48);
});

it("fechamento anterior a abertura nao oferece horario", () => {
  expect(venueTimeOptions("18:00", "02:00")).toEqual([]);
  expect(venueWindowLabel("18:00", "02:00")).toBeNull();
  expect(EMPTY_VENUE_WINDOW_MESSAGE).toContain("fale com a equipe");
});

it("mantem o relogio gravado quando ele esta fora da faixa", () => {
  expect(withSavedClock(venueTimeOptions("10:00", "22:00"), "08:00")).toContain("08:00");
});
