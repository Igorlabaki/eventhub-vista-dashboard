export enum Permissions {
    /* Proposal */

        /* VIEW */
            VIEW_PROPOSAL_INFO = "VIEW_PROPOSAL_INFO",
            VIEW_PROPOSAL_DATES = "VIEW_PROPOSAL_DATES",
            VIEW_PROPOSAL_HISTORY = "VIEW_PROPOSAL_HISTORY",
            VIEW_PROPOSAL_SCHEDULE = "VIEW_PROPOSAL_SCHEDULE",
            VIEW_PROPOSAL_PAYMENTS = "VIEW_PROPOSAL_PAYMENTS",
            VIEW_PROPOSAL_DOCUMENTS = "VIEW_PROPOSAL_DOCUMENTS",
            VIEW_PROPOSAL_PERSONAL_INFO = "VIEW_PROPOSAL_PERSONAL_INFO",
            VIEW_PROPOSAL_ATTENDANCE_LIST = "VIEW_PROPOSAL_ATTENDANCE_LIST",
        /* SEND */
            SEND_PROPOSAL_INFO = "SEND_PROPOSAL_INFO",
            SEND_PROPOSAL_TEXT = "SEND_PROPOSAL_TEXT",
            SEND_PROPOSAL_LINKS = "SEND_PROPOSAL_LINKS",
            SEND_PROPOSAL_DOCUMENTS = "SEND_PROPOSAL_DOCUMENTS",
        /* EDIT */
            EDIT_PROPOSAL_INFO = "EDIT_PROPOSAL_INFO",
            EDIT_PROPOSAL_DATES = "EDIT_PROPOSAL_DATES",
            EDIT_PROPOSAL_SCHEDULE = "EDIT_PROPOSAL_SCHEDULE",
            EDIT_PROPOSAL_PAYMENTS = "EDIT_PROPOSAL_PAYMENTS",
            EDIT_PROPOSAL_DOCUMENTS = "EDIT_PROPOSAL_DOCUMENTS",
            EDIT_PROPOSAL_ATTENDANCE_LIST = "EDIT_PROPOSAL_ATTENDANCE_LIST",
        /* CONFIRM */
            CONFIRM_PROPOSAL_ATTENDANCE_LIST = "CONFIRM_PROPOSAL_ATTENDANCE_LIST",

    /* Venue */

        /* VIEW */
            VIEW_VENUE_INFO = "VIEW_VENUE_INFO",
            VIEW_VENUE_SITES = "VIEW_VENUE_SITES",
            VIEW_VENUE_PRICES = "VIEW_VENUE_PRICES",
            VIEW_VENUE_EVENTS = "VIEW_VENUE_EVENTS",
            VIEW_VENUE_ANALYSIS = "VIEW_VENUE_ANALYSIS",
            VIEW_VENUE_CALENDAR = "VIEW_VENUE_CALENDAR",
            VIEW_VENUE_CONTACTS = "VIEW_VENUE_CONTACTS",
            VIEW_VENUE_SERVICES = "VIEW_VENUE_SERVICES",
            VIEW_VENUE_RULES = "VIEW_VENUE_RULES",
            VIEW_VENUE_AMENITIES = "VIEW_VENUE_AMENITIES",
            VIEW_VENUE_PHOTOS = "VIEW_VENUE_PHOTOS",
            VIEW_VENUE_TASKS = "VIEW_VENUE_TASKS",
            VIEW_VENUE_DOCUMENTATION = "VIEW_VENUE_DOCUMENTATION",
            VIEW_VENUE_LOGS = "VIEW_VENUE_LOGS",
            VIEW_VENUE_EXPENSES = "VIEW_VENUE_EXPENSES",
            VIEW_VENUE_PROPOSALS = "VIEW_VENUE_PROPOSALS",
            VIEW_VENUE_PERMISSIONS = "VIEW_VENUE_PERMISSIONS",
            MANAGE_VENUE_ACCESS = "MANAGE_VENUE_ACCESS",
            USE_MCP = "USE_MCP",
            VIEW_MCP_FINANCE = "VIEW_MCP_FINANCE",
            VIEW_MCP_RECORDS = "VIEW_MCP_RECORDS",
            VIEW_VENUE_NOTIFICATIONS = "VIEW_VENUE_NOTIFICATIONS",
            VIEW_VENUE_CONFIG = "VIEW_VENUE_CONFIG",

        /* EDIT */
            EDIT_VENUE_INFO = "EDIT_VENUE_INFO",
            EDIT_VENUE_SITE = "EDIT_VENUE_SITE",
            EDIT_VENUE_EVENTS = "EDIT_VENUE_EVENTS",
            EDIT_VENUE_PRICES = "EDIT_VENUE_PRICES",
            EDIT_VENUE_CALENDAR = "EDIT_VENUE_CALENDAR",
            EDIT_VENUE_TASKS = "EDIT_VENUE_TASKS",
            EDIT_VENUE_DOCUMENTATION = "EDIT_VENUE_DOCUMENTATION",
            MANAGE_VENUE_DOCUMENTATION = "MANAGE_VENUE_DOCUMENTATION",
            EDIT_VENUE_EXPENSES = "EDIT_VENUE_EXPENSES",
            EDIT_VENUE_SERVICES = "EDIT_VENUE_SERVICES",
            EDIT_VENUE_RULES = "EDIT_VENUE_RULES",
            EDIT_VENUE_AMENITIES = "EDIT_VENUE_AMENITIES",
            EDIT_VENUE_PHOTOS = "EDIT_VENUE_PHOTOS",
            EDIT_VENUE_CONTACTS = "EDIT_VENUE_CONTACTS",
            EDIT_VENUE_PROPOSALS = "EDIT_VENUE_PROPOSALS",
            MANAGE_PARTNERS = "MANAGE_PARTNERS",
            VIEW_VENUE_SELLERS = "VIEW_VENUE_SELLERS",
            MANAGE_VENUE_SELLERS = "MANAGE_VENUE_SELLERS",
            VIEW_SELLER_ORIGIN = "VIEW_SELLER_ORIGIN",
            VIEW_SELLER_COMMISSIONS = "VIEW_SELLER_COMMISSIONS",
            PAY_SELLER_COMMISSION = "PAY_SELLER_COMMISSION",
            CORRECT_SELLER_COMMISSION = "CORRECT_SELLER_COMMISSION",
            VIEW_PARTNER_ORIGIN = "VIEW_PARTNER_ORIGIN",
            PAY_PARTNER_COMMISSION = "PAY_PARTNER_COMMISSION",
            CORRECT_PARTNER_COMMISSION = "CORRECT_PARTNER_COMMISSION",
    
    /* Organization */

        /* VIEW */
            VIEW_ORG_INFO = "VIEW_ORG_INFO",
            VIEW_ORG_SITE = "VIEW_ORG_SITE",
            VIEW_ORG_VENUES = "VIEW_ORG_VENUES",
            VIEW_ORG_OWNERS = "VIEW_ORG_OWNERS",
            VIEW_ORG_CONTRACTS = "VIEW_ORG_CONTRACTS",
            VIEW_ORG_PERMISSIONS = "VIEW_ORG_PERMISSIONS",
        /* EDIT */
            EDIT_ORG_INFO = "EDIT_ORG_INFO",
            EDIT_ORG_SITE = "EDIT_ORG_SITE",
            EDIT_ORG_VENUES = "EDIT_ORG_VENUES",
            EDIT_ORG_OWNERS = "EDIT_ORG_OWNERS",
            EDIT_ORG_CONTRACTS = "EDIT_ORG_CONTRACTS",
            EDIT_ORG_PERMISSIONS = "EDIT_ORG_PERMISSIONS",

    /* General */

        /* VIEW */
            VIEW_AMOUNTS = "VIEW_AMOUNTS",

}

export type PermissionItem = {
    enum: Permissions;
    display: string;
}

export const organizationViewPermissions: PermissionItem[] = [
    { enum: Permissions.VIEW_ORG_SITE, display: "Site" },
    { enum: Permissions.VIEW_ORG_VENUES, display: "Espaços" },
    { enum: Permissions.VIEW_ORG_INFO, display: "Informações" },
    { enum: Permissions.VIEW_ORG_CONTRACTS, display: "Contratos" },
    { enum: Permissions.VIEW_ORG_OWNERS, display: "Proprietários" },
    { enum: Permissions.VIEW_ORG_PERMISSIONS, display: "Permissões" },
];

export const organizationEditPermissions: PermissionItem[] = [
    { enum: Permissions.EDIT_ORG_SITE, display: "Site" },
    { enum: Permissions.EDIT_ORG_VENUES, display: "Espaços" },
    { enum: Permissions.EDIT_ORG_OWNERS, display: "Proprietários" },
    { enum: Permissions.EDIT_ORG_CONTRACTS, display: "Contratos" },
    { enum: Permissions.EDIT_ORG_PERMISSIONS, display: "Permissões" },
];

export const venueViewPermissions: PermissionItem[] = [
    { enum: Permissions.VIEW_VENUE_SITES, display: "Site" },
    { enum: Permissions.VIEW_VENUE_PRICES, display: "Preços" },
    { enum: Permissions.VIEW_VENUE_INFO, display: "Informacoes" },
    { enum: Permissions.VIEW_VENUE_TASKS, display: "Tarefas" },
    { enum: Permissions.VIEW_VENUE_DOCUMENTATION, display: "Ver Documentação" },
    { enum: Permissions.EDIT_VENUE_DOCUMENTATION, display: "Organizar Documentação" },
    { enum: Permissions.MANAGE_VENUE_DOCUMENTATION, display: "Gerenciar Documentação" },
    { enum: Permissions.VIEW_VENUE_LOGS, display: "Logs do espaço" },
    { enum: Permissions.VIEW_VENUE_EXPENSES, display: "Despesas" },
    { enum: Permissions.VIEW_VENUE_SERVICES, display: "Serviços" },
    { enum: Permissions.VIEW_VENUE_RULES, display: "Regras" },
    { enum: Permissions.VIEW_VENUE_AMENITIES, display: "Características" },
    { enum: Permissions.VIEW_VENUE_PHOTOS, display: "Fotos" },
    { enum: Permissions.VIEW_VENUE_CONTACTS, display: "Contatos" },
    { enum: Permissions.VIEW_PARTNER_ORIGIN, display: "Origem do parceiro" },
    { enum: Permissions.VIEW_VENUE_SELLERS, display: "Vendedores" },
    { enum: Permissions.VIEW_SELLER_ORIGIN, display: "Origem do vendedor" },
    { enum: Permissions.VIEW_SELLER_COMMISSIONS, display: "Comissões de vendedores" },
    { enum: Permissions.VIEW_VENUE_PROPOSALS, display: "Orcamentos" },
    { enum: Permissions.VIEW_VENUE_NOTIFICATIONS, display: "Notificacoes" },
    { enum: Permissions.VIEW_VENUE_CALENDAR, display: "Calendario" },
    { enum: Permissions.VIEW_VENUE_EVENTS, display: "Eventos" },
    { enum: Permissions.VIEW_VENUE_ANALYSIS, display: "Analise" },
    { enum: Permissions.VIEW_VENUE_CONFIG, display: "Configuracoes" },
];
export const venueEditPermissions: PermissionItem[] = [
    { enum: Permissions.EDIT_VENUE_SITE, display: "Site" },
    { enum: Permissions.EDIT_VENUE_PRICES, display: "Preços" },
    { enum: Permissions.EDIT_VENUE_EVENTS, display: "Eventos" },
    { enum: Permissions.EDIT_VENUE_INFO, display: "Informacoes" },
    { enum: Permissions.EDIT_VENUE_TASKS, display: "Tarefas" },
    { enum: Permissions.EDIT_VENUE_EXPENSES, display: "Despesas" },
    { enum: Permissions.EDIT_VENUE_SERVICES, display: "Serviços" },
    { enum: Permissions.EDIT_VENUE_RULES, display: "Regras" },
    { enum: Permissions.EDIT_VENUE_AMENITIES, display: "Características" },
    { enum: Permissions.EDIT_VENUE_PHOTOS, display: "Fotos" },
    { enum: Permissions.EDIT_VENUE_CONTACTS, display: "Contatos" },
    { enum: Permissions.MANAGE_VENUE_ACCESS, display: "Gerenciar acessos" },
    { enum: Permissions.USE_MCP, display: "Consultar via MCP" },
    { enum: Permissions.VIEW_MCP_FINANCE, display: "Financeiro via MCP" },
    { enum: Permissions.VIEW_MCP_RECORDS, display: "Amostras protegidas via MCP" },
    { enum: Permissions.MANAGE_PARTNERS, display: "Parceiros" },
    { enum: Permissions.MANAGE_VENUE_SELLERS, display: "Gerir vendedores" },
    { enum: Permissions.PAY_SELLER_COMMISSION, display: "Dar baixa de vendedor" },
    { enum: Permissions.CORRECT_SELLER_COMMISSION, display: "Corrigir baixa de vendedor" },
    { enum: Permissions.PAY_PARTNER_COMMISSION, display: "Baixa de comissão" },
    { enum: Permissions.CORRECT_PARTNER_COMMISSION, display: "Correção de comissão" },
    { enum: Permissions.EDIT_VENUE_CALENDAR, display: "Calendário" },
    { enum: Permissions.EDIT_VENUE_PROPOSALS, display: "Orcamentos" },
];

export const proposalViewPermissions: PermissionItem[] = [
    { enum: Permissions.VIEW_PROPOSAL_DATES, display: "Datas" },
    { enum: Permissions.VIEW_PROPOSAL_INFO, display: "Informacoes do Evento" },
    { enum: Permissions.VIEW_PROPOSAL_PERSONAL_INFO, display: "Informacoes do Pessoais" },
    { enum: Permissions.VIEW_PROPOSAL_HISTORY, display: "Historico" },
    { enum: Permissions.VIEW_PROPOSAL_PAYMENTS, display: "Pagamento" },
    { enum: Permissions.VIEW_PROPOSAL_DOCUMENTS, display: "Documentos" },
    { enum: Permissions.VIEW_PROPOSAL_SCHEDULE, display: "Programacao do evento" },
    { enum: Permissions.VIEW_PROPOSAL_ATTENDANCE_LIST, display: "Lista de presenca" },
    { enum: Permissions.SEND_PROPOSAL_DOCUMENTS, display: "Enviar Documentos" },
    { enum: Permissions.SEND_PROPOSAL_LINKS, display: "Enviar Links" },
    { enum: Permissions.SEND_PROPOSAL_TEXT, display: "Enviar Mensagem" },
    { enum: Permissions.SEND_PROPOSAL_INFO, display: "Enviar Orcamento" },
];

export const proposalEditPermissions: PermissionItem[] = [
    { enum: Permissions.EDIT_PROPOSAL_INFO, display: "Informacoes" },
    { enum: Permissions.EDIT_PROPOSAL_DATES, display: "Datas" },
    { enum: Permissions.EDIT_PROPOSAL_PAYMENTS, display: "Pagamento" },
    { enum: Permissions.EDIT_PROPOSAL_DOCUMENTS, display: "Documentos" },
    { enum: Permissions.EDIT_PROPOSAL_SCHEDULE, display: "Programacao do evento" },
    { enum: Permissions.EDIT_PROPOSAL_ATTENDANCE_LIST, display: "Lista de presenca" },
    { enum: Permissions.CONFIRM_PROPOSAL_ATTENDANCE_LIST, display: "Confirmar/Cancelar presenca" },
];

export const generalPermissions: PermissionItem[] = [
    { enum: Permissions.VIEW_AMOUNTS, display: "Valores" },
]
