import { describe, expect, it } from "vitest";
import {
  attendanceCountLabel,
  attendanceFilterOf,
  attendanceListId,
  attendanceSummary,
  attendanceView,
} from "./attendance-list";

const people = [
  { name: "Adriana", attendance: true },
  { name: "Bruno", attendance: false },
  { name: "Carla", attendance: true },
];

describe("resumo e recorte da lista de presença", () => {
  it("conta a lista inteira", () => {
    expect(attendanceSummary(people)).toEqual({ total: 3, confirmed: 2, pending: 1 });
    expect(attendanceSummary([])).toEqual({ total: 0, confirmed: 0, pending: 0 });
  });

  it("busca e presença juntas recortam sem alterar o resumo da lista", () => {
    const shown = attendanceView(people, "a", "confirmed");
    expect(shown.map((person) => person.name)).toEqual(["Adriana", "Carla"]);
    expect(attendanceSummary(people)).toEqual({ total: 3, confirmed: 2, pending: 1 });
    expect(attendanceSummary(shown)).not.toEqual(attendanceSummary(people));
  });

  it("pendente com busca sem nome devolve lista vazia", () => {
    expect(attendanceView(people, "adri", "pending")).toEqual([]);
  });

  it("cada aba tem o próprio filtro e valor desconhecido volta para todas", () => {
    expect(attendanceListId("GUEST")).toBe("convidados");
    expect(attendanceListId("WORKER")).toBe("colaboradores");
    expect(attendanceFilterOf("pending")).toBe("pending");
    expect(attendanceFilterOf("qualquer")).toBe("all");
    expect(attendanceFilterOf(undefined)).toBe("all");
  });

  it("conta uma pessoa no singular", () => {
    expect(attendanceCountLabel(1)).toBe("1 pessoa");
    expect(attendanceCountLabel(0)).toBe("0 pessoas");
    expect(attendanceCountLabel(40)).toBe("40 pessoas");
  });
});
