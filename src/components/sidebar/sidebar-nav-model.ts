import type { ElementType } from "react";
import { Permissions } from "@/types/permissions";

export type CollapsedNavMode = "always-open" | "all";

export type SidebarDialog = "contact" | "proposal";

export interface SidebarNavItemModel {
  title: string;
  path: string;
  permission?: Permissions;
  opensExternalUrl?: boolean;
  opensDialog?: SidebarDialog;
  matchesDescendants?: boolean;
  pinToEnd?: boolean;
  afterTitle?: string;
}

export interface SidebarNavSectionModel {
  id: string;
  title: string;
  alwaysOpen: boolean;
  items: SidebarNavItemModel[];
}

export const sellerSections: SidebarNavSectionModel[] = [
  {
    id: "dia-a-dia",
    title: "Dia a dia",
    alwaysOpen: true,
    items: [
      { title: "Visão geral", path: "" },
      { title: "Relatórios", path: "/relatorios" },
      { title: "Notificações", path: "/notificacoes" },
    ],
  },
];

export const venueSections: SidebarNavSectionModel[] = [
  {
    id: "dia-a-dia",
    title: "Dia a dia",
    alwaysOpen: true,
    items: [
      { title: "Visão Geral", path: "", permission: Permissions.VIEW_VENUE_INFO },
      { title: "Orçamentos", path: "/budgets", permission: Permissions.VIEW_VENUE_PROPOSALS },
      { title: "Vendedores", path: "/sellers", permission: Permissions.VIEW_VENUE_SELLERS, matchesDescendants: true },
      { title: "Agenda", path: "/schedule", permission: Permissions.VIEW_VENUE_CALENDAR },
      { title: "Tarefas", path: "/tasks", permission: Permissions.VIEW_VENUE_TASKS },
      { title: "Eventos", path: "/events", permission: Permissions.VIEW_VENUE_EVENTS },
      { title: "Documentação", path: "/documentation", permission: Permissions.VIEW_VENUE_DOCUMENTATION, matchesDescendants: true, afterTitle: "Eventos" },
      { title: "Notificações", path: "/notifications", permission: Permissions.VIEW_VENUE_NOTIFICATIONS },
      { title: "Logs", path: "/logs", permission: Permissions.VIEW_VENUE_LOGS, pinToEnd: true },
    ],
  },
  {
    id: "comercial",
    title: "Comercial",
    alwaysOpen: false,
    items: [
      { title: "Metas/Preços", path: "/goals", permission: Permissions.VIEW_VENUE_PRICES },
      { title: "Serviços", path: "/services", permission: Permissions.VIEW_VENUE_SERVICES },
      { title: "Despesas", path: "/expenses", permission: Permissions.VIEW_VENUE_EXPENSES },
      { title: "Relatórios", path: "/reports", permission: Permissions.VIEW_VENUE_ANALYSIS },
      { title: "Contatos", path: "/contacts", permission: Permissions.VIEW_VENUE_CONTACTS },
    ],
  },
  {
    id: "a-casa",
    title: "A casa",
    alwaysOpen: false,
    items: [
      { title: "Site", path: "/website", permission: Permissions.VIEW_VENUE_SITES },
      { title: "Regras", path: "/rules", permission: Permissions.VIEW_VENUE_RULES },
      { title: "Características", path: "/amenities", permission: Permissions.VIEW_VENUE_AMENITIES },
      { title: "Fotos", path: "/photos", permission: Permissions.VIEW_VENUE_PHOTOS },
      { title: "Apresentação", path: "/apresentacao", permission: Permissions.VIEW_VENUE_SITES, opensExternalUrl: true },
      { title: "Link tree", path: "/link-tree", permission: Permissions.VIEW_VENUE_SITES },
      { title: "Usuários e acessos", path: "/access-users", permission: Permissions.MANAGE_VENUE_ACCESS },
    ],
  },
];

export const venueSettingsItem: SidebarNavItemModel = {
  title: "Configurações",
  path: "/settings",
  permission: Permissions.VIEW_VENUE_CONFIG,
};

export const proposalSections: SidebarNavSectionModel[] = [
  {
    id: "orcamento",
    title: "Orçamento",
    alwaysOpen: true,
    items: [
      { title: "Visão Geral", path: "", permission: Permissions.VIEW_PROPOSAL_INFO },
      { title: "Editar", path: "/edit", permission: Permissions.EDIT_VENUE_PROPOSALS },
      { title: "Ver Histórico", path: "/history", permission: Permissions.VIEW_PROPOSAL_HISTORY },
    ],
  },
  {
    id: "falar-com-o-cliente",
    title: "Falar com o cliente",
    alwaysOpen: false,
    items: [
      { title: "Entrar em contato", path: "", permission: Permissions.SEND_PROPOSAL_TEXT, opensDialog: "contact" },
      { title: "Enviar Orçamento", path: "", permission: Permissions.SEND_PROPOSAL_INFO, opensDialog: "proposal" },
      { title: "Link do evento", path: "/event-link", permission: Permissions.SEND_PROPOSAL_INFO, opensExternalUrl: true },
      { title: "Indicar parceiros", path: "/send-suppliers", permission: Permissions.SEND_PROPOSAL_INFO },
    ],
  },
  {
    id: "fechar",
    title: "Fechar",
    alwaysOpen: false,
    items: [
      { title: "Gerar Contrato", path: "/contract", permission: Permissions.SEND_PROPOSAL_DOCUMENTS },
      { title: "Agendar Data", path: "/dates", permission: Permissions.VIEW_PROPOSAL_DATES },
      { title: "Efetuar Pagamento", path: "/payment", permission: Permissions.VIEW_PROPOSAL_PAYMENTS },
    ],
  },
  {
    id: "no-dia",
    title: "No dia",
    alwaysOpen: false,
    items: [
      { title: "Lista de Presença", path: "/attendance-list", permission: Permissions.VIEW_PROPOSAL_ATTENDANCE_LIST },
      { title: "Programação", path: "/schedule", permission: Permissions.VIEW_PROPOSAL_SCHEDULE },
      { title: "Documentos", path: "/documents", permission: Permissions.VIEW_PROPOSAL_DOCUMENTS },
    ],
  },
];

export const organizationSections: SidebarNavSectionModel[] = [
  {
    id: "operacao",
    title: "Operação",
    alwaysOpen: true,
    items: [
      { title: "Espaços", path: "/venues", permission: Permissions.VIEW_ORG_VENUES },
    ],
  },
  {
    id: "marca",
    title: "Marca",
    alwaysOpen: true,
    items: [
      { title: "Site", path: "/website", permission: Permissions.VIEW_ORG_SITE },
      { title: "Contratos", path: "/contracts", permission: Permissions.VIEW_ORG_CONTRACTS },
    ],
  },
  {
    id: "acesso",
    title: "Acesso",
    alwaysOpen: true,
    items: [
      { title: "Permissões", path: "/permissions", permission: Permissions.VIEW_ORG_PERMISSIONS },
      { title: "Proprietários", path: "/owners", permission: Permissions.VIEW_ORG_OWNERS },
    ],
  },
];

export const organizationSettingsItem: SidebarNavItemModel = {
  title: "Configurações",
  path: "/settings",
  permission: Permissions.VIEW_ORG_INFO,
};

export function itemHref(base: string, path: string): string {
  return `${base}${path}`;
}

export function internalItemHref(base: string, item: SidebarNavItemModel): string | null {
  if (item.opensExternalUrl || item.opensDialog) return null;
  return itemHref(base, item.path);
}

export function matchesInternalItem(base: string, item: SidebarNavItemModel, pathname: string): boolean {
  const href = internalItemHref(base, item);
  if (!href) return false;
  return pathname === href || (item.matchesDescendants === true && pathname.startsWith(`${href}/`));
}

export interface PresentedNavItem {
  title: string;
  href: string;
  icon: ElementType;
  external?: boolean;
  dialog?: SidebarDialog;
  /** Contador exibido ao lado do item. */
  badge?: number;
  badgeDescription?: string;
  pending?: boolean;
  disabled?: boolean;
  pinToEnd?: boolean;
  afterTitle?: string;
}

export function presentNavItems(
  items: SidebarNavItemModel[],
  base: string,
  icons: Record<string, ElementType>,
  externalHref?: (item: SidebarNavItemModel) => string | null,
): PresentedNavItem[] {
  return items.flatMap<PresentedNavItem>((item) => {
    const icon = icons[item.title];
    if (!icon) {
      throw new Error(`Icone ausente para o item ${item.title}`);
    }
    if (item.opensDialog) {
      return [{ title: item.title, href: item.opensDialog, icon, dialog: item.opensDialog }];
    }
    if (item.opensExternalUrl) {
      const href = externalHref?.(item) ?? null;
      if (!href) return [];
      return [{ title: item.title, href, icon, external: true }];
    }
    return [{ title: item.title, href: itemHref(base, item.path), icon, ...(item.pinToEnd && { pinToEnd: true }), ...(item.afterTitle && { afterTitle: item.afterTitle }) }];
  });
}

export function visibleSections(
  sections: SidebarNavSectionModel[],
  canSee: (permission?: Permissions) => boolean,
): SidebarNavSectionModel[] {
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => canSee(item.permission)),
    }))
    .filter((section) => section.items.length > 0);
}

export function flatNavItems(
  sections: SidebarNavSectionModel[],
  settings?: SidebarNavItemModel | null,
): SidebarNavItemModel[] {
  const items = sections.flatMap((section) => section.items);
  return settings ? [...items, settings] : items;
}

export function itemsWhenCollapsed<U>(
  sections: { alwaysOpen: boolean; items: U[] }[],
  mode: CollapsedNavMode,
): U[] {
  const source = mode === "all" ? sections : sections.filter((section) => section.alwaysOpen);
  return source.flatMap((section) => section.items);
}
