import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { ServiceForm } from "@/components/service/service-form";
import { ProposalServiceMenu } from "@/components/proposal/ProposalServiceMenu";
import { useUserStore } from "@/store/userStore";
import { useVenueStore } from "@/store/venueStore";
import type { ServiceMenu } from "@/types/service";
import "./src/index.css";

useUserStore.setState({ user: { id: "fixture-user" } as never });
useVenueStore.setState({ selectedVenue: { id: "fixture-venue" } as never });
const initial: ServiceMenu = [{ name: "Entradas", items: [{ name: "Croquete de costela" }] }];
function Fixture() {
  const [show, setShow] = useState(true);
  const [composition, setComposition] = useState({ menu: initial, gallery: [] });
  return <main><div id="catalog-fixture">{show
    ? <ServiceForm onSubmit={async (data) => {
      document.body.dataset.catalogSaved = data.menu[0]?.items[0]?.name ?? "";
      setShow(false);
      return true;
    }} onCancel={() => setShow(false)} />
    : <button onClick={() => setShow(true)}>Reabrir cadastro</button>}
  </div><div id="budget-fixture">
    <ProposalServiceMenu serviceName="Buffet Essencial" optionName="Essencial" value={composition} catalog={{ menu: initial, gallery: [] }}
      venueId="fixture-venue" proposalId="fixture-proposal" onApply={(value) => setComposition({ menu: value.menu, gallery: [] })} />
    <p id="own-menu">{composition.menu[0].items[0].name}</p><p id="catalog-original">{initial[0].items[0].name}</p>
  </div></main>;
}
api.defaults.adapter = async (config) => ({
  data: { data: { capabilities: { edit: false } } }, status: 200, statusText: "OK", headers: {}, config,
});
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient()}><Fixture /></QueryClientProvider>);
const pause = () => new Promise((resolve) => setTimeout(resolve, 70));
const find = (label: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll("button")).find((button) => button.textContent?.trim() === label && !button.disabled);
const area = () => {
  const dialogs = document.querySelectorAll('[role="dialog"]');
  return dialogs[dialogs.length - 1]!;
};
function ensure(condition: unknown, message: string) { if (!condition) throw Error(message); }
async function click(label: string, root?: ParentNode) {
  const scope = () => root ?? document;
  for (let attempt = 0; attempt < 30 && !find(label, scope()); attempt++) await pause();
  const button = find(label, scope());
  if (!button) throw Error("Ação ausente: " + label);
  button.click();
  await pause();
}
async function set(field: HTMLInputElement | null, value: string) {
  if (!field) throw Error("Campo ausente");
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  await pause();
}
async function run() {
  for (let attempt = 0; attempt < 20 && !find("1. Dados"); attempt++) await pause();
  await set(document.querySelector("input[name=name]"), "Buffet de teste");
  await set(document.querySelector("input[inputmode=numeric]"), "14500");
  await click("2. Cardápio");
  await click("Adicionar seção");
  await set(document.querySelector('input[placeholder="Ex. Entradas"]'), "Entradas");
  await click("Adicionar item");
  await set(area().querySelector('input'), "Bruschetta");
  await click("Salvar prato", area());
  await click("Ver como cliente");
  ensure(area().textContent?.includes("Bruschetta"), "Prévia de catálogo");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await pause();
  await click("Salvar rascunho");
  await click("Reabrir cadastro");
  await click("Retomar rascunho");
  ensure(document.querySelector('input[name=name]')?.getAttribute("value") === "Buffet de teste", "Retomada do rascunho");
  await click("Salvar no catálogo");
  ensure(document.body.dataset.catalogSaved === "Bruschetta", "Gravação do cardápio");

  await click("Reabrir cadastro");
  await set(document.querySelector("input[name=name]"), "Serviço sem cardápio");
  await set(document.querySelector("input[inputmode=numeric]"), "5000");
  await click("Salvar no catálogo");
  ensure(document.body.dataset.catalogSaved === "", "Salvar vazio");

  await click("Reabrir cadastro");
  await click("2. Cardápio");
  await click("Usar seções de buffet");
  ensure(document.body.textContent?.includes("Pratos principais"), "Modelo de buffet");
  await click("Adicionar item");
  await set(area().querySelector("input"), "Croquete");
  await click("Salvar prato", area());
  await click("Adicionar item");
  await set(area().querySelector("input"), "Bruschetta");
  await click("Salvar prato", area());
  const moveDown = document.querySelector('button[aria-label="Mover Croquete para baixo"]') as HTMLButtonElement | null;
  ensure(moveDown, "Mover prato");
  moveDown!.click();
  await pause();
  const items = Array.from(document.querySelectorAll("li p.font-medium")).map((node) => node.textContent);
  ensure(items[0] === "Bruschetta" && items[1] === "Croquete", "Ordem após mover");
  await click("Remover seção");
  await click("Remover seção", area());
  ensure(!document.getElementById("catalog-fixture")?.textContent?.includes("Croquete"), "Seção removida");
  const addSection = find("Adicionar seção");
  ensure(addSection, "Foco após remover");

  await click("Personalizar para este evento");
  for (let attempt = 0; attempt < 30 && !document.querySelector('[role="dialog"]'); attempt++) await pause();
  await click("Substituir", area());
  const dialogs = document.querySelectorAll('[role="dialog"]');
  const itemDialog = dialogs[dialogs.length - 1];
  await set(itemDialog.querySelector('input'), "Mini quiche de alho-poró");
  await click("Salvar prato", itemDialog);
  await click("Cancelar", area());
  ensure(document.getElementById("own-menu")?.textContent === "Croquete de costela", "Cancelar preserva a opção");

  await click("Personalizar para este evento");
  for (let attempt = 0; attempt < 30 && !document.querySelector('[role="dialog"]'); attempt++) await pause();
  await click("Substituir", area());
  const secondDialogs = document.querySelectorAll('[role="dialog"]');
  const secondItem = secondDialogs[secondDialogs.length-1];
  await set(secondItem.querySelector('input'), "Mini quiche de alho-poró");
  await click("Salvar prato", secondItem);
  await click("Aplicar nesta opção", area());
  ensure(document.getElementById("own-menu")?.textContent === "Mini quiche de alho-poró", "Personalização aplicada");
  ensure(document.getElementById("catalog-original")?.textContent === "Croquete de costela", "Catálogo preservado");
}
run().then(() => { document.getElementById("result")!.textContent = "PASS cardápios " + innerWidth; })
  .catch((error) => { document.getElementById("result")!.textContent = "FAIL " + error.message; });
