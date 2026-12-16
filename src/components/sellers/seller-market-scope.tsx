import { useMemo, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Inbox, Percent, Search, Settings, Users } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { SellerMarketplaceLayout } from "./SellerMarketplaceLayout";
import { readSellerAccount, vendorMarketApi, venueMarketApi, type MarketApi, type MarketSide } from "@/lib/seller-marketplace";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { Permissions } from "@/types/permissions";
import { usePendingSellerApplications } from "@/hooks/usePendingSellerApplications";
import { notificationBadgeLabel } from "@/components/sidebar/notification-nav-badge";

export type MarketplaceScope = {
  key: string[];
  side: MarketSide;
  api: MarketApi;
  canManage: boolean;
  discoveryPath: string;
  applicationsPath: string;
  noticesPath: string;
  discoveryUrl: string;
  inboxUrl: string;
  settingsUrl: string;
};

export function useSellerMarketScope(side: MarketSide): MarketplaceScope {
  const { id: venueId = "" } = useParams();
  const account = readSellerAccount();
  const association = useUserVenuePermissionStore((state) => state.currentUserVenuePermission);
  const session = account?.session ?? "";
  return useMemo(() => side === "VENUE" ? {
    key: ["venue-seller-market", venueId], side, api: venueMarketApi(venueId),
    canManage: association?.venueId === venueId && association.permissions.split(",").map((permission) => permission.trim()).includes(Permissions.MANAGE_VENUE_SELLERS),
    discoveryPath: "/seller-discovery", applicationsPath: "/seller-applications", noticesPath: "/seller-application-notices",
    discoveryUrl: `/venue/${venueId}/sellers/procurar`, inboxUrl: `/venue/${venueId}/sellers/solicitacoes`,
    settingsUrl: `/venue/${venueId}/sellers/preferencias`,
  } : {
    key: ["seller-market", account?.account.id ?? ""], side, api: vendorMarketApi(session),
    canManage: true, discoveryPath: "/discovery", applicationsPath: "/applications", noticesPath: "/application-notices",
    discoveryUrl: "/vendedor/procurar-espacos", inboxUrl: "/vendedor/solicitacoes", settingsUrl: "/vendedor/perfil",
  }, [account?.account.id, association, session, side, venueId]);
}

export function VenueSellerMarketTabs() {
  const { id: venueId = "" } = useParams();
  const scope = useSellerMarketScope("VENUE");
  const pendingApplications = usePendingSellerApplications(scope.key, scope.api, scope.applicationsPath, Boolean(venueId));
  const location = useLocation();
  const base = `/venue/${venueId}/sellers`;
  const links = [
    { url: base, label: "Vendedores", icon: Users },
    { url: `${base}/incentivos`, label: "Incentivos", icon: Percent },
    { url: scope.discoveryUrl, label: "Procurar vendedores", icon: Search },
    { url: scope.inboxUrl, label: "Solicitações", icon: Inbox, badge: pendingApplications },
    ...(scope.canManage ? [{ url: scope.settingsUrl, label: "Preferências", icon: Settings }] : []),
  ];
  const pathname = location.pathname.replace(/\/$/, "");
  const activeUrl = links.slice(1).find(({ url }) => pathname === url || pathname.startsWith(`${url}/`))?.url ?? base;
  return (
    <nav aria-label="Área de vendedores" className="mb-4 flex w-fit max-w-full flex-wrap gap-1 rounded-lg border bg-white/80 p-1 shadow-sm">
      {links.map(({ url, label, icon: Icon, badge = 0 }) => {
        const active = url === activeUrl;
        return <Link key={url} to={url} aria-current={active ? "page" : undefined}
          aria-label={badge > 0 ? `${label}, ${badge > 99 ? "mais de 99" : badge} ${badge === 1 ? "pendente" : "pendentes"}` : undefined}
          className={`inline-flex min-h-10 items-center gap-2 rounded-md border-b-4 px-3 pb-1 pt-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "border-violet-500 bg-violet-100 text-violet-700 shadow-sm" : "border-transparent hover:bg-slate-100"}`}>
          <Icon size={16} className="shrink-0" aria-hidden="true" /> {label}
          {badge > 0 && <span aria-hidden="true" className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold leading-none text-white">{notificationBadgeLabel(badge)}</span>}
        </Link>;
      })}
    </nav>
  );
}

export function SellerMarketFrame({ side, title, subtitle, children }: { side: MarketSide; title: string; subtitle?: string; children: ReactNode }) {
  if (side === "SELLER") return <SellerMarketplaceLayout title={title} subtitle={subtitle}>{children}</SellerMarketplaceLayout>;
  return <DashboardLayout title={title} subtitle={subtitle}><VenueSellerMarketTabs />{children}</DashboardLayout>;
}
