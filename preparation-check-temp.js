import React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { EventPreparationServicePage } from "/src/pages/EventPreparation.tsx";
import { Toaster } from "/src/components/ui/toaster.tsx";
import { TooltipProvider } from "/src/components/ui/tooltip.tsx";
import { useProposalStore } from "/src/store/proposalStore.ts";
import { useUserVenuePermissionStore } from "/src/store/userVenuePermissionStore.ts";
import { api } from "/src/lib/axios.ts";
import "/src/index.css";

const h = React.createElement;
const contacts = [{ id: "ana", name: "Ana", type: "TEAM_MEMBER" }, { id: "bia", name: "Bia", type: "SUPPLIER" }];
const dates = ["sexta", "sabado"].map((dateEventId, index) => ({
  dateEventId, startDate: `2026-12-${18 + index}T14:00:00.000Z`,
  endDate: `2026-12-${18 + index}T16:00:00.000Z`, contactIds: [], version: 0, confirmed: false,
}));
const view = () => {
  const confirmedDates = dates.filter(date => date.confirmed).length;
  return { enabled: true, services: [{
    serviceId: "limpeza", name: "Limpeza", pending: confirmedDates < 2, applicableDates: 2, confirmedDates,
    dates: dates.map(date => ({ ...date, contacts: contacts.filter(person => date.contactIds.includes(person.id)) })),
  }] };
};
const proposal = {
  id: "evento", venueId: "casa", approved: true, completeClientName: "Evento de teste", updatedAt: "2026-12-10T10:00:00.000Z",
  proposalServices: [], services: [],
};
useProposalStore.setState({ currentProposal: proposal, fetchProposalById: async () => proposal });
useUserVenuePermissionStore.setState({ currentUserVenuePermission: { permissions: "EDIT_VENUE_PROPOSALS" } });
const requests = [];
const failures = { save: true, group: true };
const pause = (milliseconds) => new Promise(resolve => setTimeout(resolve, milliseconds));
api.defaults.adapter = async (config) => {
  const { method, url } = config;
  const ok = (data) => ({ data: { data }, status: 200, statusText: "OK", headers: {}, config });
  const error = (status, data) => ({ response: { status, data }, config });
  if (url?.endsWith("/contacts")) return ok(contacts);
  if (!url?.startsWith("/proposal/service-preparation/")) return ok(null);
  if (method === "get") return ok(view());
  const body = JSON.parse(config.data);
  requests.push({ method, body });
  await pause(220);
  if (method === "put") {
    if (failures.save) { failures.save = false; throw error(400, {}); }
    const date = dates.find(date => url.endsWith(date.dateEventId));
    if (body.version !== date.version) throw Error("Versão incorreta do rascunho.");
    Object.assign(date, { contactIds: body.contactIds, version: date.version + 1, confirmed: false });
  } else {
    if (body.saveSelection !== true) throw Error("Confirmação não pediu para salvar a seleção.");
    if (body.dateEventIds.length > 1 && failures.group) {
      failures.group = false;
      Object.assign(dates[1], { contactIds: ["bia"], version: 1 });
      throw error(409, { current: dates.map(({ dateEventId, contactIds, version }) => ({ dateEventId, contactIds, version })) });
    }
    for (const date of dates.filter(date => body.dateEventIds.includes(date.dateEventId))) {
      if (body.versions[date.dateEventId] !== date.version) throw Error("Versão incorreta da confirmação.");
      Object.assign(date, { contactIds: body.contactIds, version: date.version + 1, confirmed: true });
    }
  }
  return ok(view());
};
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
createRoot(document.getElementById("root")).render(h(QueryClientProvider, { client },
  h(TooltipProvider, null, h(MemoryRouter, { initialEntries: ["/proposal/evento/preparacao/limpeza"] },
    h(Routes, null, h(Route, { path: "/proposal/:id/preparacao/:serviceId", element: h(EventPreparationServicePage) })),
    h(Toaster),
  )),
));
const has = (value) => document.body.textContent.includes(value);
const cards = () => [...document.querySelectorAll("main section")].filter(card => card.querySelector('[role="checkbox"]'));
const buttons = (name, root = document) => [...root.querySelectorAll("button")].filter(button => button.textContent.trim() === name);
const button = (name, root) => buttons(name, root)[0];
const groupButton = () => [...document.querySelectorAll("button")].find(button => button.textContent.startsWith("Confirmar equipe para"));
const pick = (card, index) => cards()[card].querySelectorAll('[role="checkbox"]')[index];
const assert = (condition, message) => { if (!condition) throw Error(message); };
async function until(predicate, label) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (predicate()) return;
    await pause(25);
  }
  throw Error(label);
}
function result(message) {
  const output = document.createElement("output");
  output.textContent = message;
  document.body.append(output);
}
async function test() {
  await until(() => cards().length === 2, "As duas datas não carregaram.");
  pick(0, 0).click();
  await until(() => has("Alterações não salvas"), "Estado de seleção ausente.");
  button("Salvar rascunho", cards()[0]).click();
  await until(() => has("Salvando…"), "Carregamento de salvamento ausente.");
  await until(() => has("Não foi possível salvar a equipe. Tente novamente."), "Popup de falha ausente.");
  assert(pick(0, 0).getAttribute("aria-checked") === "true", "Falha limpou a seleção.");
  button("Salvar rascunho", cards()[0]).click();
  await until(() => has("Equipe salva como rascunho. Você pode confirmar depois."), "Popup de rascunho ausente.");
  assert(has("Rascunho salvo"), "Status de rascunho ausente.");
  pick(0, 1).click();
  await until(() => has("Alterações não salvas"), "Seleção alterada não refletida.");
  button("Confirmar equipe", cards()[0]).click();
  await until(() => button("Confirmando…", cards()[0])?.disabled, "Confirmação não bloqueia clique duplo.");
  await until(() => has("Equipe confirmada para 18/12/2026."), "Popup de confirmação ausente.");
  assert(requests.length === 3 && requests[2].method === "post" && requests[2].body.contactIds.length === 2, "Confirmação não gravou a seleção alterada direto.");
  pick(1, 0).click();
  pick(1, 1).click();
  await until(groupButton, "Ação do grupo ausente.");
  groupButton().click();
  await until(() => buttons("Manter minha seleção").length === 2, "Comparação de conflito ausente.");
  assert(groupButton()?.disabled && [...cards()[1].querySelectorAll('[role="checkbox"]')].every(ch => ch.getAttribute("aria-checked") === "true"), "Conflito não preservou a seleção e bloqueou o grupo.");
  assert(has("A equipe foi alterada em outra sessão."), "Popup de conflito ausente.");
  for (const review of buttons("Manter minha seleção")) review.click();
  await until(() => groupButton() && !groupButton().disabled, "Ação de grupo não liberou após revisar.");
  groupButton().click();
  await until(() => has("Equipe confirmada para 2 datas."), "Popup de confirmação do grupo ausente.");
  assert(has("2 de 2 datas confirmadas"), "Resumo do grupo incorreto.");
  const main = document.querySelector("main");
  assert(main.scrollWidth <= main.clientWidth + 1, "Tela com rolagem horizontal.");
  result(`PASS ${innerWidth}px: rascunho, erro, confirmação direta, conflito e grupo`);
}
test().catch(error => result(`FAIL ${innerWidth}px: ${error.message}`));
