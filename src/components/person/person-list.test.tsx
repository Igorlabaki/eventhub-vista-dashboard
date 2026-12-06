import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { attendanceListId } from "@/lib/attendance-list";
import { listFilterKey, useListFilterStore } from "@/store/listFilterStore";
import { Person, PersonType } from "@/types/person";

const permission = vi.hoisted(() => ({
  value: "SEND_PROPOSAL_LINKS EDIT_PROPOSAL_ATTENDANCE_LIST CONFIRM_PROPOSAL_ATTENDANCE_LIST" as string | null,
}));

vi.mock("@/store/userVenuePermissionStore", () => ({
  useUserVenuePermissionStore: () => ({
    currentUserVenuePermission: permission.value ? { permissions: permission.value } : null,
  }),
}));

import { PersonList } from "@/components/person/person-list";

const people: Person[] = [
  { id: "1", name: "Adriana", attendance: true, type: PersonType.GUEST, confirmAttendanceEmail: false, proposalId: "p1" },
  { id: "2", name: "Bruno", attendance: false, type: PersonType.GUEST, confirmAttendanceEmail: false, proposalId: "p1" },
  { id: "3", name: "Carla", attendance: true, type: PersonType.GUEST, confirmAttendanceEmail: false, proposalId: "p1" },
];

function renderList(persons: Person[], type = PersonType.GUEST) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={["/proposal/p1/attendance-list"]}>
      <PersonList
        persons={persons}
        onCreateClick={() => undefined}
        onEditClick={() => undefined}
        proposalId="p1"
        type={type}
        whatsapp="11999999999"
      />
    </MemoryRouter>,
  );
}

describe("lista de presença", () => {
  beforeEach(() => {
    useListFilterStore.setState({ snapshots: {} });
    permission.value = "SEND_PROPOSAL_LINKS EDIT_PROPOSAL_ATTENDANCE_LIST CONFIRM_PROPOSAL_ATTENDANCE_LIST";
  });

  it("mostra cards da aba inteira, a busca, o filtro e o link", () => {
    const html = renderList(people);
    expect(html).toContain(">Total<");
    expect(html).toContain(">3<");
    expect(html).toContain(">Confirmadas<");
    expect(html).toContain(">2<");
    expect(html).toContain(">Pendentes<");
    expect(html).toContain(">1<");
    expect(html).toContain('aria-label="Buscar pessoa"');
    expect(html).toContain('aria-label="Presença"');
    expect(html).toContain('role="group"');
    expect(html).not.toContain("<select");
    expect(html).toContain(">Todas<");
    expect(html).toContain(">Confirmadas<");
    expect(html).toContain(">Pendentes<");
    expect(html).toContain("Enviar link para o cliente");
    expect(html).toContain(">Adriana<");
    expect(html).toContain(">Bruno<");
    expect(html).not.toContain("Presenças confirmadas");
    expect(html).not.toContain("Eviar");
    expect(html).toContain(">3 pessoas<");
  });

  it("filtro pendente recorta a tabela e deixa os cards na lista inteira", () => {
    useListFilterStore.getState().setSnapshot(
      listFilterKey("/proposal/p1/attendance-list", attendanceListId("GUEST")),
      { q: "", attendance: "pending" },
    );
    const html = renderList(people);
    expect(html).toContain(">3<");
    expect(html).toContain(">2<");
    expect(html).toContain(">1<");
    expect(html).toContain(">Bruno<");
    expect(html).not.toContain(">Adriana<");
    expect(html).not.toContain(">Carla<");
    expect(html).toContain(">1 pessoa<");
    expect(html).toMatch(/aria-pressed="true"[^>]*>Pendentes</);
  });

  it("busca e presença sem resultado não oferecem cadastrar pessoa", () => {
    useListFilterStore.getState().setSnapshot(
      listFilterKey("/proposal/p1/attendance-list", attendanceListId("GUEST")),
      { q: "adri", attendance: "pending" },
    );
    const html = renderList(people);
    expect(html).toContain("Nenhuma pessoa encontrada. Ajuste a busca ou a presença.");
    expect(html).toContain(">3<");
    expect(html).not.toContain(">Adriana<");
    expect(html).not.toContain("Nova Pessoa");
  });

  it("aba sem pessoas mantém o vazio de cadastro e os cards em zero", () => {
    const html = renderList([]);
    expect(html).toContain(">0<");
    expect(html).toContain("Nova Pessoa");
    expect(html).toContain("Enviar link para o cliente");
    expect(html).not.toContain("Ajuste a busca ou a presença.");
  });

  it("colaboradores não herdam a busca nem a presença dos convidados", () => {
    useListFilterStore.getState().setSnapshot(
      listFilterKey("/proposal/p1/attendance-list", attendanceListId("GUEST")),
      { q: "Adriana", attendance: "pending" },
    );
    const html = renderList(
      [{ id: "9", name: "Diego", attendance: false, type: PersonType.WORKER, confirmAttendanceEmail: false, proposalId: "p1" }],
      PersonType.WORKER,
    );
    expect(html).toContain('value=""');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Todas</);
    expect(html).toContain(">Diego<");
    expect(html).not.toContain("Adriana");
  });

  it("sem permissão de envio o link fica oculto", () => {
    permission.value = null;
    const html = renderList(people);
    expect(html).not.toContain("Enviar link para o cliente");
  });
});
