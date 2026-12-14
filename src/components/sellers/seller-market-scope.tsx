import { useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { SellerMarketplaceLayout } from "./SellerMarketplaceLayout";
import { readSellerAccount, vendorMarketApi, venueMarketApi, type MarketApi, type MarketNoticePage, type MarketSide, type VenueRecruitment } from "@/lib/seller-marketplace";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { Permissions } from "@/types/permissions";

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

export function VenueSellerMarketTabs({ compact = false }: { compact?: boolean }) {
  const { id: venueId = "" } = useParams();
  const scope = useSellerMarketScope("VENUE");
  const location = useLocation();
  const feature = useQuery({
    queryKey: [...scope.key, "publication"], queryFn: ({ signal }) => scope.api<VenueRecruitment>("/seller-recruitment", { signal }),
    enabled: Boolean(venueId), retry: false,
  });
  const notices = useQuery({
    queryKey: [...scope.key, "notice-count"], queryFn: ({ signal }) => scope.api<MarketNoticePage>(`${scope.noticesPath}?limit=1`, { signal }),
    enabled: feature.isSuccess, retry: false,
  });
  if (compact && !feature.isSuccess) return null;
  const links = [
    { url: `/venue/${venueId}/sellers`, label: "Vendedores" },
    { url: scope.discoveryUrl, label: "Procurar vendedores" },
    { url: scope.inboxUrl, label: "Solicitações", count: notices.data?.unreadCount },
    ...(scope.canManage ? [{ url: scope.settingsUrl, label: "Preferências" }] : []),
  ];
  return (
    <nav aria-label="Área de vendedores" className="mb-4 flex flex-wrap gap-2 border-b pb-3">
      {links.map(({ url, label, count }) => {
        const active = location.pathname === url || (url !== links[0].url && location.pathname.startsWith(`${url}/`));
        return <Link key={url} to={url} aria-current={active ? "page" : undefined}
          className={`rounded-lg px-3 py-2 text-sm font-medium ${active ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-100"}`}>
          {label} {Boolean(count) && <span className="ml-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs">{count}</span>}
        </Link>;
      })}
    </nav>
  );
}

export function SellerMarketFrame({ side, title, subtitle, children }: { side: MarketSide; title: string; subtitle?: string; children: ReactNode }) {
  if (side === "SELLER") return <SellerMarketplaceLayout title={title} subtitle={subtitle}>{children}</SellerMarketplaceLayout>;
  return <DashboardLayout title={title} subtitle={subtitle}><VenueSellerMarketTabs />{children}</DashboardLayout>;
}
