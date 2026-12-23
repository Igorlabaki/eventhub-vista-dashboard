import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/axios";
import { personService } from "@/services/person.service";
import { scheduleService } from "@/services/schedule.service";
import { proposalService } from "@/services/proposal.service";
import { publicProposalAccessKey } from "@/lib/proposal-public-url";
import { PersonType } from "@/types/person";

const uuid = "7a6974ae-d08f-4b9b-97a4-ccf3998aa7e7";
const codeKey = "maria-silva-k7m2abcd";

describe("contrato de pessoas, programação e dados pessoais", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("lista pública envia a chave da URL", async () => {
    vi.stubGlobal("window", { location: { pathname: `/espaco/AR756/orcamento/${codeKey}/convidados` } });
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: { success: true, data: { personList: [] } } });

    await personService.listPersons({ proposalId: codeKey, type: PersonType.GUEST });

    expect(get).toHaveBeenCalledWith(`/person/list?proposalId=${codeKey}&type=GUEST`);
  });

  it("lista pública no link antigo por UUID continua na rota pública", async () => {
    vi.stubGlobal("window", { location: { pathname: `/proposal/${uuid}/guest-list` } });
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: { success: true, data: { personList: [] } } });

    await personService.listPersons({ proposalId: uuid, type: PersonType.GUEST });

    expect(get).toHaveBeenCalledWith(`/person/list?proposalId=${uuid}&type=GUEST`);
  });

  it("programação pública envia a chave da URL", async () => {
    vi.stubGlobal("window", { location: { pathname: `/espaco/AR756/orcamento/${codeKey}/programacao` } });
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: { success: true, data: { scheduleList: [] } } });

    await scheduleService.listSchedules({ proposalId: codeKey });

    expect(get).toHaveBeenCalledWith(`/schedule/list?proposalId=${codeKey}`);
  });

  it("contrato público grava com a chave da URL", async () => {
    vi.stubGlobal("window", { location: { pathname: `/espaco/AR756/orcamento/${codeKey}/contrato` } });
    expect(publicProposalAccessKey(uuid)).toBe(codeKey);

    const put = vi.spyOn(api, "put").mockResolvedValue({ data: { success: true } });
    await proposalService.updateProposalPersonalInfo({
      proposalId: publicProposalAccessKey(uuid),
      data: { completeClientName: "Maria Silva" },
    } as never);

    expect(put).toHaveBeenCalledWith("/proposal/updatePersonalInfo", expect.objectContaining({ proposalId: codeKey }));
  });

  it("painel de presença autenticado usa a rota privada", async () => {
    vi.stubGlobal("window", { location: { pathname: `/proposal/${uuid}/attendance-list` } });
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: { success: true, data: { personList: [] } } });
    const del = vi.spyOn(api, "delete").mockResolvedValue({ data: { success: true } });

    await personService.listPersons({ proposalId: uuid, type: PersonType.GUEST });
    await personService.deletePerson("person-a", uuid);

    expect(get).toHaveBeenCalledWith(`/person/private/list?proposalId=${uuid}&type=GUEST`);
    expect(del).toHaveBeenCalledWith(`/person/private/delete/person-a`, { params: { proposalId: uuid } });
  });

  it("painel de programação autenticado usa a rota privada", async () => {
    vi.stubGlobal("window", { location: { pathname: `/proposal/${uuid}/schedule` } });
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: { success: true, data: { scheduleList: [] } } });
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: { success: true, data: {} } });

    await scheduleService.listSchedules({ proposalId: uuid });
    await scheduleService.updateSchedule("schedule-a", uuid, { name: "Jantar", startHour: "19:00", endHour: "20:00", workerNumber: 1 });

    expect(get).toHaveBeenCalledWith(`/schedule/private/list?proposalId=${uuid}`);
    expect(put).toHaveBeenCalledWith("/schedule/private/update", expect.objectContaining({ proposalId: uuid, scheduleId: "schedule-a" }));
  });
});
