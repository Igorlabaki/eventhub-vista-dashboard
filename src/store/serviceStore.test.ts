import { beforeEach, describe, expect, it, vi } from "vitest";
import { serviceService } from "@/services/service.service";
import type { Service, ServiceListResponse } from "@/types/service";
import { useServiceStore } from "./serviceStore";

vi.mock("@/services/service.service", () => ({
  serviceService: {
    getServicesList: vi.fn(),
    createService: vi.fn(),
    updateService: vi.fn(),
    deleteService: vi.fn(),
  },
}));

function listResponse(venueId: string): ServiceListResponse {
  const record: Service = {
    id: venueId,
    name: venueId,
    venueId,
    price: 300,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    rpaRequired: false,
  };
  return { success: true, message: "", data: { serviceList: [record] }, count: 1, type: "" };
}

describe("carregamento do catálogo de serviços", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useServiceStore.setState({ services: [], catalog: null, error: null, isLoading: false });
  });

  it("ignora uma resposta atrasada do espaço anterior", async () => {
    let resolveOldRequest: (value: ServiceListResponse) => void;
    vi.mocked(serviceService.getServicesList)
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOldRequest = resolve; }))
      .mockResolvedValueOnce(listResponse("novo"));

    const oldRequest = useServiceStore.getState().fetchServices("anterior");
    await useServiceStore.getState().fetchServices("novo");
    resolveOldRequest(listResponse("anterior"));
    await oldRequest;

    expect(useServiceStore.getState().catalog).toEqual({ venueId: "novo", status: "ready" });
    expect(useServiceStore.getState().services.map(({ venueId }) => venueId)).toEqual(["novo"]);
  });

  it("distingue falha de consulta e preserva o catálogo após falha na exclusão", async () => {
    vi.mocked(serviceService.getServicesList)
      .mockRejectedValueOnce(new Error("Consulta indisponível"))
      .mockResolvedValueOnce(listResponse("espaço"));
    vi.mocked(serviceService.deleteService).mockRejectedValueOnce(new Error("Exclusão indisponível"));

    await useServiceStore.getState().fetchServices("espaço");
    expect(useServiceStore.getState().catalog?.status).toBe("error");

    await useServiceStore.getState().fetchServices("espaço");
    await expect(useServiceStore.getState().deleteService("espaço")).rejects.toThrow("Exclusão indisponível");
    expect(useServiceStore.getState().catalog?.status).toBe("ready");
    expect(useServiceStore.getState().services).toHaveLength(1);
  });

  it("reflete criação, edição e exclusão no catálogo carregado", async () => {
    const initial = listResponse("espaço");
    const created: Service = { ...initial.data.serviceList[0], id: "novo", name: "Painel de LED" };
    const edited: Service = { ...created, pricingType: "PER_HOUR", imageUrl: "/painel.jpg" };
    const reply = { success: true as const, message: "", count: 1, type: "" };
    vi.mocked(serviceService.getServicesList).mockResolvedValueOnce(initial);
    vi.mocked(serviceService.createService).mockResolvedValueOnce({ ...reply, data: created });
    vi.mocked(serviceService.updateService).mockResolvedValueOnce({ ...reply, data: edited });
    vi.mocked(serviceService.deleteService).mockResolvedValueOnce({ ...reply, data: edited });

    const store = useServiceStore.getState();
    await store.fetchServices("espaço");
    await store.createService({ venueId: "espaço", name: created.name, price: created.price });
    expect(useServiceStore.getState().services).toContainEqual(created);

    await store.updateService({ serviceId: created.id, data: { pricingType: "PER_HOUR" } });
    expect(useServiceStore.getState().services).toContainEqual(edited);

    await store.deleteService(created.id);
    expect(useServiceStore.getState().services).toEqual(initial.data.serviceList);
  });
});
