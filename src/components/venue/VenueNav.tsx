import { useTaskSummary } from "@/components/tasks/queries";
import { useEffect, useMemo } from "react";
import type { ElementType } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  BadgePercent,
  BarChart,
  Bell,
  Calendar,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Contact,
  Globe,
  LayoutDashboard,
  ListChecks,
  Receipt,
  Link2,
  Presentation,
  Settings,
  Sparkles,
  Images,
  Target,
  Users,
  Wrench,
} from "lucide-react";
import type { Venue } from "@/types/venue";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { Permissions } from "@/types/permissions";
import { useDocumentation } from "@/components/documentation/api";
import { SectionedNav } from "@/components/sidebar/SectionedNav";
import {
  venueUnreadNotificationsQuery,
  withNotificationBadge,
} from "@/components/sidebar/notification-nav-badge";
import { useGetNotificationsList } from "@/hooks/notification/queries/list";
import { usePendingSellerApplications } from "@/hooks/usePendingSellerApplications";
import { venueMarketApi } from "@/lib/seller-marketplace";
import { publicVenuePresentationShareUrl } from "@/lib/public-venue-presentation";
import { useVenueShareHost } from "@/lib/use-venue-share-host";
import {
  flatNavItems,
  internalItemHref,
  matchesInternalItem,
  presentNavItems,
  venueSections,
  venueSettingsItem,
  visibleSections,
} from "@/components/sidebar/sidebar-nav-model";

interface VenueNavProps {
  isCollapsed: boolean;
  onNavItemClick: () => void;
  venue: Pick<Venue, "id" | "name">;
  hold?: boolean;
}

const venueIcons: Record<string, ElementType> = {
  "Visão Geral": LayoutDashboard,
  "Orçamentos": ClipboardList,
  Vendedores: BadgePercent,
  Agenda: CalendarDays,
  Eventos: Calendar,
  "Documentação": ClipboardList,
  "Notificações": Bell,
  Logs: ClipboardList,
  "Metas/Preços": Target,
  Serviços: Wrench,
  Tarefas: ListChecks,
  Despesas: Receipt,
  Relatórios: BarChart,
  Contatos: Contact,
  Site: Globe,
  Regras: ListChecks,
  Características: Sparkles,
  Fotos: Images,
  Apresentação: Presentation,
  "Link tree": Link2,
  "Usuários e acessos": Users,
  "Avaliação do cliente": ClipboardCheck,
  Configurações: Settings,
};

export function VenueNav({
  isCollapsed,
  onNavItemClick,
  venue,
  hold = false,
}: VenueNavProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUserVenuePermission } = useUserVenuePermissionStore();
  const count = useTaskSummary(venue.id)?.open;
  const documentation = useDocumentation(venue.id);
  const raw = currentUserVenuePermission?.venueId === venue.id ? currentUserVenuePermission.permissions : undefined;
  const permissions = useMemo(() => {
    const keys = new Set(raw?.split(",").map((permission) => permission.trim()).filter(Boolean));
    if (keys.has("EDIT_VENUE_TASKS")) keys.add("VIEW_VENUE_TASKS");
    if (keys.has("EDIT_VENUE_EXPENSES")) keys.add("VIEW_VENUE_EXPENSES");
    if (documentation.capabilities || documentation.loading) keys.add(Permissions.VIEW_VENUE_DOCUMENTATION);
    else keys.delete(Permissions.VIEW_VENUE_DOCUMENTATION);
    if (!["VIEW_VENUE_PROPOSALS", "MANAGE_VENUE_ACCESS", "VIEW_VENUE_TASKS", "VIEW_VENUE_CALENDAR",
      "VIEW_PROPOSAL_DATES", "VIEW_VENUE_EVENTS", "VIEW_VENUE_EXPENSES", "EDIT_VENUE_INFO", "MANAGE_VENUE_DOCUMENTATION"].some((key) => keys.has(key))) {
      keys.delete("VIEW_VENUE_LOGS");
    }
    return keys;
  }, [raw, documentation.capabilities, documentation.loading]);
  const base = `/venue/${venue.id}`;
  const shareHost = useVenueShareHost(venue.name);

  const canSee = (permission?: Permissions) => {
    return Boolean(permission && permissions.has(permission));
  };
  const unreadQuery = useGetNotificationsList(
    venue.id,
    { ...venueUnreadNotificationsQuery, includeSellerApplications: canSee(Permissions.VIEW_VENUE_SELLERS) },
    canSee(Permissions.VIEW_VENUE_NOTIFICATIONS),
  );
  const unread = unreadQuery.data?.data.summary?.unread ?? 0;
  const pendingApplications = usePendingSellerApplications(
    ["venue-seller-market", venue.id],
    venueMarketApi(venue.id),
    "/seller-applications",
    canSee(Permissions.VIEW_VENUE_SELLERS),
  );

  const reviewPermission = canSee(Permissions.EDIT_VENUE_INFO) ? Permissions.EDIT_VENUE_INFO : Permissions.VIEW_VENUE_EVENTS;
  const sections = visibleSections(venueSections, canSee).map((section) => section.id === "a-casa" && canSee(reviewPermission)
    ? { ...section, items: [...section.items, { title: "Avaliação do cliente", path: "/avaliacao", permission: reviewPermission }] }
    : section);
  if (canSee(reviewPermission) && !sections.some((section) => section.id === "a-casa")) {
    sections.push({ id: "a-casa", title: "A casa", alwaysOpen: false, items: [{ title: "Avaliação do cliente", path: "/avaliacao", permission: reviewPermission }] });
  }
  const settings = canSee(venueSettingsItem.permission) ? venueSettingsItem : null;

  useEffect(() => {
    if (hold || !venue.id || !permissions.size) return;
    if (location.pathname === `${base}/avaliacao` && permissions.has(reviewPermission)) return;

    const allowed = flatNavItems(visibleSections(venueSections, (permission) => {
      if (!permission) return false;
      return permissions.has(permission);
    }), permissions.has(Permissions.VIEW_VENUE_CONFIG) ? venueSettingsItem : null);

    const current = allowed.find((item) => matchesInternalItem(base, item, location.pathname));
    if (!current) {
      const next = allowed
        .map((item) => internalItemHref(base, item))
        .find((href): href is string => typeof href === "string");
      if (next) navigate(next);
    }
  }, [hold, location.pathname, permissions, reviewPermission, venue.id, base, navigate]);

  return (
    <SectionedNav
      heading={venue.name}
      sections={sections.map((section) => ({
        ...section,
        items: withNotificationBadge(
          presentNavItems(section.items, base, venueIcons, (item) =>
            item.opensExternalUrl && item.title === "Apresentação"
              ? publicVenuePresentationShareUrl(venue.name, shareHost)
              : null,
          ),
          unread,
        ).map((item) => {
          if (item.title === "Tarefas") return { ...item, badge: count };
          if (item.title === "Vendedores") {
            return { ...item, badge: pendingApplications, badgeDescription: pendingApplications === 1 ? "solicitação pendente" : "solicitações pendentes" };
          }
          return item;
        }),
      }))}
      settings={settings ? presentNavItems([settings], base, venueIcons)[0] : null}
      isCollapsed={isCollapsed}
      collapsedMode="always-open"
      isActive={(href) => flatNavItems(sections, settings).some((item) =>
        internalItemHref(base, item) === href && matchesInternalItem(base, item, location.pathname),
      )}
      onNavigate={onNavItemClick}
    />
  );
}
