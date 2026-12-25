import { Permissions } from "@/types/permissions";

export const permissionFunctionCopy = {
  list: "Atalho opcional. Crie um pacote quando for repetir os mesmos acessos, e aplique em quem precisar.",
  empty: "Nenhum atalho. Você pode marcar os acessos de cada pessoa na hora.",
  intro: "Este atalho guarda os acessos marcados abaixo. Na hora de liberar alguém, escolha o nome em vez de marcar item por item.",
  nameHelp: "O trabalho da pessoa. Ex.: Recepção, Segurança, Financeiro.",
  selector: "Personalizado marca um a um. Uma função aplica de uma vez o pacote que você criou.",
} as const;

export function functionChosenCopy(name: string) {
  return `Estes acessos vêm de ${name}. Para mudar só esta pessoa, volte para Personalizado.`;
}

export function accessCountLabel(count: number) {
  return count === 1 ? "1 acesso neste pacote" : `${count} acessos neste pacote`;
}

export function canCreateFunction(name: string, permissions: string[]) {
  return name.trim().length > 0 && permissions.length > 0;
}

type AccessKind = "see" | "change" | "send" | "confirm";

export type PermissionAccess = {
  key: string;
  label: string;
  detail: string;
  short: string;
  kind: AccessKind;
};

export type PermissionAccessGroup = {
  id: string;
  title: string;
  description: string;
  items: PermissionAccess[];
};

const screen = "Altera essa tela da casa.";
const proposalPart = "Altera essa parte do orçamento.";

export const permissionFunctionGroups: PermissionAccessGroup[] = [
  {
    id: "venue-see",
    title: "O que esta função vê no espaço",
    description: "Abre as telas da casa. Ver não permite alterar.",
    items: [
      { key: Permissions.VIEW_VENUE_SITES, label: "Site", detail: "Página pública do espaço.", short: "site", kind: "see" },
      { key: Permissions.VIEW_VENUE_INFO, label: "Informações", detail: "Dados cadastrais da casa.", short: "informações", kind: "see" },
      { key: Permissions.VIEW_VENUE_PRICES, label: "Preços", detail: "Tabelas e valores de locação.", short: "preços", kind: "see" },
      { key: Permissions.VIEW_VENUE_CALENDAR, label: "Agenda", detail: "Datas ocupadas e livres.", short: "agenda", kind: "see" },
      { key: Permissions.VIEW_VENUE_EVENTS, label: "Eventos", detail: "Festas já marcadas.", short: "eventos", kind: "see" },
      { key: Permissions.VIEW_VENUE_PROPOSALS, label: "Orçamentos", detail: "Propostas em andamento.", short: "orçamentos", kind: "see" },
      { key: Permissions.VIEW_VENUE_LOGS, label: "Logs do espaço", detail: "Histórico de alterações nas áreas que a pessoa pode consultar.", short: "logs", kind: "see" },
      { key: Permissions.VIEW_VENUE_EXPENSES, label: "Despesas", detail: "Gastos lançados.", short: "despesas", kind: "see" },
      { key: Permissions.VIEW_VENUE_TASKS, label: "Tarefas", detail: "O que a equipe tem para fazer.", short: "tarefas", kind: "see" },
      { key: Permissions.VIEW_VENUE_DOCUMENTATION, label: "Ver Documentação", detail: "Consulta e baixa arquivos acessíveis.", short: "documentação", kind: "see" },
      { key: Permissions.EDIT_VENUE_DOCUMENTATION, label: "Organizar Documentação", detail: "Cria pastas e adiciona ou organiza arquivos.", short: "organizar documentos", kind: "change" },
      { key: Permissions.MANAGE_VENUE_DOCUMENTATION, label: "Gerenciar Documentação", detail: "Gerencia pastas restritas, exclusões e restaurações.", short: "gerenciar documentos", kind: "change" },
      { key: Permissions.VIEW_VENUE_SERVICES, label: "Serviços", detail: "Itens vendidos com o espaço.", short: "serviços", kind: "see" },
      { key: Permissions.VIEW_VENUE_RULES, label: "Regras", detail: "O que o cliente precisa cumprir.", short: "regras", kind: "see" },
      { key: Permissions.VIEW_VENUE_AMENITIES, label: "Características", detail: "Diferenciais do espaço.", short: "características", kind: "see" },
      { key: Permissions.VIEW_VENUE_PHOTOS, label: "Fotos", detail: "Galeria.", short: "fotos", kind: "see" },
      { key: Permissions.VIEW_VENUE_CONTACTS, label: "Contatos", detail: "Pessoas ligadas à casa.", short: "contatos", kind: "see" },
      { key: Permissions.VIEW_VENUE_ANALYSIS, label: "Análise", detail: "Números e desempenho da casa.", short: "análise", kind: "see" },
      { key: Permissions.VIEW_VENUE_NOTIFICATIONS, label: "Notificações", detail: "Avisos do sistema.", short: "notificações", kind: "see" },
      { key: Permissions.VIEW_VENUE_SELLERS, label: "Vendedores", detail: "Quem vende este espaço.", short: "vendedores", kind: "see" },
      { key: Permissions.VIEW_SELLER_ORIGIN, label: "Origem do vendedor", detail: "De onde veio cada venda.", short: "origem do vendedor", kind: "see" },
      { key: Permissions.VIEW_SELLER_COMMISSIONS, label: "Comissões de vendedores", detail: "Quanto cada vendedor tem a receber.", short: "comissões", kind: "see" },
      { key: Permissions.VIEW_PARTNER_ORIGIN, label: "Origem do parceiro", detail: "Quem indicou o evento.", short: "origem do parceiro", kind: "see" },
    ],
  },
  {
    id: "venue-change",
    title: "O que esta função altera no espaço",
    description: "Muda o que estiver marcado. Se marcar edição, marque também a visualização da mesma tela.",
    items: [
      { key: Permissions.EDIT_VENUE_SITE, label: "Site", detail: screen, short: "site", kind: "change" },
      { key: Permissions.EDIT_VENUE_PRICES, label: "Preços", detail: screen, short: "preços", kind: "change" },
      { key: Permissions.EDIT_VENUE_EVENTS, label: "Eventos", detail: screen, short: "eventos", kind: "change" },
      { key: Permissions.EDIT_VENUE_INFO, label: "Informações", detail: screen, short: "informações", kind: "change" },
      { key: Permissions.EDIT_VENUE_TASKS, label: "Tarefas", detail: screen, short: "tarefas", kind: "change" },
      { key: Permissions.EDIT_VENUE_EXPENSES, label: "Despesas", detail: screen, short: "despesas", kind: "change" },
      { key: Permissions.EDIT_VENUE_SERVICES, label: "Serviços", detail: screen, short: "serviços", kind: "change" },
      { key: Permissions.EDIT_VENUE_RULES, label: "Regras", detail: screen, short: "regras", kind: "change" },
      { key: Permissions.EDIT_VENUE_AMENITIES, label: "Características", detail: screen, short: "características", kind: "change" },
      { key: Permissions.EDIT_VENUE_PHOTOS, label: "Fotos", detail: screen, short: "fotos", kind: "change" },
      { key: Permissions.EDIT_VENUE_CONTACTS, label: "Contatos", detail: screen, short: "contatos", kind: "change" },
      { key: Permissions.EDIT_VENUE_CALENDAR, label: "Agenda", detail: screen, short: "agenda", kind: "change" },
      { key: Permissions.EDIT_VENUE_PROPOSALS, label: "Orçamentos", detail: screen, short: "orçamentos", kind: "change" },
      { key: Permissions.MANAGE_VENUE_ACCESS, label: "Gerenciar acessos", detail: "Inclui ou tira pessoas desta casa.", short: "acessos", kind: "change" },
      { key: Permissions.USE_MCP, label: "Consultar via MCP", detail: "Exige consentimento e permissões de origem.", short: "MCP", kind: "see" },
      { key: Permissions.VIEW_MCP_FINANCE, label: "Financeiro via MCP", detail: "Exige acesso a pagamentos e análises.", short: "financeiro MCP", kind: "see" },
      { key: Permissions.VIEW_MCP_RECORDS, label: "Amostras protegidas via MCP", detail: "Requer liberação adicional de privacidade.", short: "amostras MCP", kind: "see" },
      { key: Permissions.MANAGE_PARTNERS, label: "Parceiros", detail: "Cadastra e altera parceiros.", short: "parceiros", kind: "change" },
      { key: Permissions.MANAGE_VENUE_SELLERS, label: "Gerir vendedores", detail: "Inclui e edita vendedores.", short: "vendedores", kind: "change" },
      { key: Permissions.PAY_SELLER_COMMISSION, label: "Dar baixa de vendedor", detail: "Registra que a comissão foi paga.", short: "baixa de vendedor", kind: "change" },
      { key: Permissions.CORRECT_SELLER_COMMISSION, label: "Corrigir baixa de vendedor", detail: "Desfaz ou ajusta uma baixa já feita.", short: "correção de vendedor", kind: "change" },
      { key: Permissions.PAY_PARTNER_COMMISSION, label: "Baixa de comissão", detail: "Registra o pagamento da comissão do parceiro.", short: "baixa de parceiro", kind: "change" },
      { key: Permissions.CORRECT_PARTNER_COMMISSION, label: "Correção de comissão", detail: "Ajusta uma baixa de parceiro já feita.", short: "correção de parceiro", kind: "change" },
    ],
  },
  {
    id: "proposal-see",
    title: "O que esta função vê no orçamento",
    description: "Dentro de cada evento: datas, cliente, pagamento, documentos e quem confirmou presença.",
    items: [
      { key: Permissions.VIEW_PROPOSAL_DATES, label: "Datas", detail: "Quando o evento acontece.", short: "datas", kind: "see" },
      { key: Permissions.VIEW_PROPOSAL_INFO, label: "Informações do evento", detail: "Nome, tipo e detalhes da festa.", short: "informações do evento", kind: "see" },
      { key: Permissions.VIEW_PROPOSAL_PERSONAL_INFO, label: "Informações pessoais", detail: "Dados do contratante.", short: "informações pessoais", kind: "see" },
      { key: Permissions.VIEW_PROPOSAL_HISTORY, label: "Histórico", detail: "O que já aconteceu neste orçamento.", short: "histórico", kind: "see" },
      { key: Permissions.VIEW_PROPOSAL_PAYMENTS, label: "Pagamento", detail: "Parcelas e o que já foi pago.", short: "pagamento", kind: "see" },
      { key: Permissions.VIEW_PROPOSAL_DOCUMENTS, label: "Documentos", detail: "Contratos e anexos.", short: "documentos", kind: "see" },
      { key: Permissions.VIEW_PROPOSAL_SCHEDULE, label: "Programação do evento", detail: "Roteiro do dia.", short: "programação", kind: "see" },
      { key: Permissions.VIEW_PROPOSAL_ATTENDANCE_LIST, label: "Lista de presença", detail: "Quem foi convidado.", short: "lista de presença", kind: "see" },
    ],
  },
  {
    id: "proposal-do",
    title: "O que esta função faz no orçamento",
    description: "Altera o evento e fala com o cliente.",
    items: [
      { key: Permissions.EDIT_PROPOSAL_INFO, label: "Informações", detail: proposalPart, short: "informações", kind: "change" },
      { key: Permissions.EDIT_PROPOSAL_DATES, label: "Datas", detail: proposalPart, short: "datas", kind: "change" },
      { key: Permissions.EDIT_PROPOSAL_PAYMENTS, label: "Pagamento", detail: proposalPart, short: "pagamento", kind: "change" },
      { key: Permissions.EDIT_PROPOSAL_DOCUMENTS, label: "Documentos", detail: proposalPart, short: "documentos", kind: "change" },
      { key: Permissions.EDIT_PROPOSAL_SCHEDULE, label: "Programação", detail: proposalPart, short: "programação", kind: "change" },
      { key: Permissions.EDIT_PROPOSAL_ATTENDANCE_LIST, label: "Lista de presença", detail: "Inclui e tira convidados.", short: "lista de presença", kind: "change" },
      { key: Permissions.CONFIRM_PROPOSAL_ATTENDANCE_LIST, label: "Confirmar ou cancelar presença", detail: "Marca quem veio.", short: "confirma presença", kind: "confirm" },
      { key: Permissions.SEND_PROPOSAL_INFO, label: "Enviar orçamento", detail: "Manda a proposta ao cliente.", short: "orçamento", kind: "send" },
      { key: Permissions.SEND_PROPOSAL_TEXT, label: "Enviar mensagem", detail: "Manda um texto ao cliente.", short: "mensagem", kind: "send" },
      { key: Permissions.SEND_PROPOSAL_LINKS, label: "Enviar links", detail: "Manda os links do evento.", short: "links", kind: "send" },
      { key: Permissions.SEND_PROPOSAL_DOCUMENTS, label: "Enviar documentos", detail: "Manda contrato ou anexo.", short: "documentos", kind: "send" },
    ],
  },
];

const accessByKey = new Map(permissionFunctionGroups.flatMap((group) => group.items.map((item) => [item.key, item] as const)));

export function permissionFunctionKeys() {
  return permissionFunctionGroups.flatMap((group) => group.items.map((item) => item.key));
}

export function withGroup(selected: string[], keys: string[], on: boolean) {
  const drop = new Set(keys);
  const rest = selected.filter((key) => !drop.has(key));
  return on ? [...rest, ...keys] : rest;
}

function joinPt(items: string[]) {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} e ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

function prefixList(verb: string, items: string[]) {
  const shown = items.slice(0, 3);
  const rest = items.length - shown.length;
  if (rest > 0) return `${verb} ${shown.join(", ")} e mais ${rest}`;
  return `${verb} ${joinPt(shown)}`;
}

export function functionPackageSummary(permissions: string[]) {
  const sees: string[] = [];
  const changes: string[] = [];
  const sends: string[] = [];
  const confirms: string[] = [];
  for (const item of accessByKey.values()) {
    if (!permissions.includes(item.key)) continue;
    if (item.kind === "see") sees.push(item.short);
    else if (item.kind === "change") changes.push(item.short);
    else if (item.kind === "send") sends.push(item.short);
    else confirms.push(item.short);
  }
  const parts = [
    sees.length ? prefixList("vê", sees) : "",
    confirms.join(", "),
    sends.length ? prefixList("envia", sends) : "",
    changes.length ? prefixList("altera", changes) : "",
  ].filter(Boolean);
  return parts.join(", ");
}

export function functionPackagePhrase(name: string, permissions: string[]) {
  const summary = functionPackageSummary(permissions);
  return summary ? `${name} · ${summary}` : name;
}
