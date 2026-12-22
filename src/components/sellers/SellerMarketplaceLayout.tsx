import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Bell, Building2, ChartNoAxesColumnIncreasing, LayoutDashboard, Link2, LogOut, Mail, Menu, Search, Wallet } from "lucide-react";
import { EventHubMark, EventHubSymbol } from "@/components/EventHubMark";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SectionedNav } from "@/components/sidebar/SectionedNav";
import { SellerLoadError } from "./seller-panel-chrome";
import { SellerPanelSkeleton } from "./seller-loading";
import { accountRequest, clearSellerAccount, readSellerAccount, sellerLoginTarget, SellerMarketRequestError, vendorMarketApi, type MarketNoticePage, type SellerAccountSession, type SellerSpaceLink } from "@/lib/seller-marketplace";
import { clearSellerSession, defaultSellerNoticeQuery, loadSellerNotices, sellerNoticeKey, sellerSpaceAccess } from "@/lib/seller-session";
import { notificationBadgeLabel } from "@/components/sidebar/notification-nav-badge";
import { usePendingSellerApplications } from "@/hooks/usePendingSellerApplications";

function sellerSpaceKey(accountId: string, venueId: string) {
  return ["seller-market", accountId, "space", venueId] as const;
}

export function useSellerSpace(venueId = "") {
  const account = readSellerAccount();
  return useQuery({
    queryKey: sellerSpaceKey(account?.account.id ?? "", venueId),
    enabled: Boolean(account && venueId),
    retry: false,
    queryFn: ({ signal }) => accountRequest<SellerSpaceLink>(`/spaces/${encodeURIComponent(venueId)}/link`, account?.session, { signal }),
  });
}

export function SellerAreaGuard({ allowLegacy = false }: { allowLegacy?: boolean }) {
  const account = readSellerAccount();
  const { venueId } = useParams();
  const location = useLocation();
  const space = useSellerSpace(venueId);
  const me = useQuery({
    queryKey: ["seller-market", account?.account.id, "me"],
    enabled: Boolean(account && !venueId),
    retry: false,
    queryFn: ({ signal }) => accountRequest<Pick<SellerAccountSession, "account" | "capabilities">>("/me", account?.session, { signal }),
  });
  const target = sellerLoginTarget(location.pathname + location.search);
  if (!account) return allowLegacy ? <Outlet key={venueId ?? "legacy"} /> : <Navigate to={target} replace />;
  const query = venueId ? space : me;
  if (query.isPending) return <SellerPanelSkeleton />;
  if (query.error instanceof SellerMarketRequestError && query.error.status === 401) {
    return <Navigate to={target} replace />;
  }
  if (venueId && space.error instanceof SellerMarketRequestError && space.error.status === 404) {
    return <Navigate to="/vendedor" replace state={{ unavailableSpace: true }} />;
  }
  if (query.isError) {
    return <main className="p-6"><SellerLoadError message="Não foi possível abrir o painel." onRetry={() => void query.refetch()} /></main>;
  }
  if (me.data && !me.data.capabilities.discovery && /^\/vendedor\/(?:procurar-espacos|solicitacoes|notificacoes|perfil)(?:\/|$)/.test(location.pathname)) {
    return <Navigate to="/vendedor" replace />;
  }
  return <Outlet key={venueId ?? "account"} />;
}

export function SellerMarketplaceLayout({ children, title, subtitle, action }: { children: ReactNode; title: string; subtitle?: string; action?: ReactNode }) {
  const account = readSellerAccount();
  const { venueId } = useParams();
  const space = useSellerSpace(venueId);
  const location = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const me = client.getQueryData<Pick<SellerAccountSession, "account" | "capabilities">>(["seller-market", account?.account.id, "me"]);
  const discovery = (me?.capabilities ?? account?.capabilities)?.discovery;
  const pendingApplications = usePendingSellerApplications(
    ["seller-market", account?.account.id ?? ""],
    vendorMarketApi(account?.session ?? ""),
    "/applications",
    Boolean(account && discovery && !venueId),
  );
  const alerts = useQuery({
    queryKey: ["seller-market", account?.account.id, "notice-count"],
    enabled: Boolean(account && discovery && !venueId),
    retry: false,
    queryFn: ({ signal }) => accountRequest<MarketNoticePage>("/application-notices?limit=1", account?.session, { signal }),
  });
  const access = venueId ? sellerSpaceAccess(venueId) : null;
  const spaceAlerts = useQuery({
    queryKey: [...sellerNoticeKey(access), defaultSellerNoticeQuery],
    enabled: Boolean(access),
    retry: false,
    queryFn: () => access ? loadSellerNotices(access, defaultSellerNoticeQuery) : null,
  });
  const unread = typeof spaceAlerts.data === "object" ? spaceAlerts.data?.summary.unread ?? 0 : 0;
  const prefix = venueId ? `/vendedor/${encodeURIComponent(venueId)}` : "/vendedor";
  const heading = space.data?.venue.name;
  const items = venueId ? [
    { title: "Visão geral", href: prefix, icon: LayoutDashboard },
    { title: "Comissões", href: `${prefix}/comissoes`, icon: Wallet },
    { title: "Notificações", href: `${prefix}/notificacoes`, icon: Bell, badge: unread },
    { title: "Link de indicação", href: `${prefix}/link`, icon: Link2 },
    { title: "Relatórios", href: `${prefix}/relatorios`, icon: ChartNoAxesColumnIncreasing },
    { title: "Voltar para Espaços", href: "/vendedor", icon: ArrowLeft },
  ] : [
    { title: "Espaços", href: "/vendedor", icon: Building2 },
    ...(discovery ? [
      { title: "Procurar espaços", href: "/vendedor/procurar-espacos", icon: Search },
      { title: "Solicitações", href: "/vendedor/solicitacoes", icon: Mail, badge: pendingApplications, badgeDescription: pendingApplications === 1 ? "pendente" : "pendentes" },
      { title: "Notificações", href: "/vendedor/notificacoes", icon: Bell, badge: alerts.data?.unreadCount },
    ] : []),
  ];

  function nav(isCollapsed: boolean) {
    return (
      <nav aria-label={heading ? `Menu de ${heading}` : "Menu do vendedor"} className="flex min-h-0 flex-1 flex-col px-2">
        <SectionedNav heading={heading} sections={[{ id: "seller", title: venueId ? "Dia a dia" : "Meu painel", alwaysOpen: true, items }]}
          isCollapsed={isCollapsed} collapsedMode="all"
          isActive={(href) => location.pathname === href || (href !== "/vendedor" && href !== prefix && location.pathname.startsWith(`${href}/`))}
          onNavigate={() => setDrawer(false)} />
      </nav>
    );
  }

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    setLogoutError("");
    try {
      if (account) await accountRequest("/logout", account.session, { method: "POST" });
      clearSellerAccount();
      clearSellerSession();
      sessionStorage.removeItem("@EventHub:sellerSelection");
      client.removeQueries({ queryKey: ["seller-market"] });
      navigate("/vendedor/entrar", { replace: true });
    } catch {
      setLogoutError("Não foi possível encerrar sua sessão. Tente novamente.");
      setSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-eventhub-background">
      <aside className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r bg-white transition-[width] lg:flex ${collapsed ? "w-16" : "w-60"}`}>
        <div className="flex h-16 items-center justify-between gap-2 border-b px-3">
          {collapsed ? (
            <Link to="/vendedor" aria-label="EventHub" className="grid place-items-center"><EventHubSymbol className="size-8" /></Link>
          ) : (
            <Link to="/vendedor"><EventHubMark symbolClassName="size-7" wordClassName="text-lg" /></Link>
          )}
          <Button variant="ghost" size="icon" aria-label={collapsed ? "Expandir menu" : "Recolher menu"} onClick={() => setCollapsed(!collapsed)}>
            <Menu size={20} aria-hidden="true" />
          </Button>
        </div>
        {nav(collapsed)}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-2 sm:px-6">
          <div className="flex items-center gap-3">
            <Sheet open={drawer} onOpenChange={setDrawer}>
              <SheetTrigger asChild><Button variant="ghost" size="icon" aria-label="Abrir menu" className="lg:hidden"><Menu size={22} /></Button></SheetTrigger>
              <SheetContent side="left" className="flex flex-col p-0">
                <SheetTitle className="border-b px-4 py-5"><EventHubMark symbolClassName="size-8" wordClassName="text-xl" /></SheetTitle>
                {nav(false)}
              </SheetContent>
            </Sheet>
            <div><h1 className="text-lg font-semibold">{title}</h1>{subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}</div>
          </div>
          <div className="flex items-center gap-1">
            {action}
            {venueId && (
              <Button asChild variant="ghost" size="icon" className="relative">
                <Link to={`${prefix}/notificacoes`} aria-label={unread > 0 ? `Notificações do espaço, ${unread > 99 ? "mais de 99" : unread} não lidas` : "Notificações do espaço"}>
                  <Bell size={20} aria-hidden="true" />
                  {unread > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 rounded-full bg-violet-700 px-1 text-[10px] leading-4 text-white">{notificationBadgeLabel(unread)}</span>}
                </Link>
              </Button>
            )}
            <Button variant="ghost" size="sm" type="button" disabled={signingOut} onClick={() => void logout()}><LogOut size={16} className="mr-2" /> Sair</Button>
          </div>
          {logoutError && <ErrorFeedback fallback={logoutError} />}
        </header>
        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
