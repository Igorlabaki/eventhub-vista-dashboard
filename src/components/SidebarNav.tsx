import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Building, ChevronRight, Menu, House, Shield } from "lucide-react";
import { OrganizationNav } from "@/components/organization/OrganizationNav";
import { VenueNav } from "@/components/venue/VenueNav";
import { WebsiteNav } from "@/components/website/WebsiteNav";
import { OrganizationWebsiteNav } from "@/components/website/OrganizationWebsiteNav";
import { useOrganizationStore } from "@/store/organizationStore";
import { useVenueStore } from "@/store/venueStore";
import { useUserStore } from "@/store/userStore";
import { useProposalStore } from "@/store/proposalStore";
import ProposalNav from "@/components/ProposalNav";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { sidebarLevel } from "@/components/sidebar/sidebar-level";
import { sellerSections, type SidebarDialog } from "@/components/sidebar/sidebar-nav-model";
import { VenueContext } from "./sidebar/VenueContext";
import "./sidebar/venue-sidebar.css";
import { EventHubMark, EventHubSymbol } from "@/components/EventHubMark";

export function SidebarNav({
  showOnMobile = false,
  onClose,
  onProposalDialog,
}: {
  showOnMobile?: boolean;
  onClose?: () => void;
  onProposalDialog?: (dialog: SidebarDialog) => void;
}) {
  const location = useLocation();
  const params = useParams();
  const { access } = useAdminAccess();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const { currentOrganization, fetchOrganizationById } = useOrganizationStore();

  // Determine if we're in a venue section
  const isInVenue = location.pathname.startsWith("/venue");

  // Determine if we're in an organization section
  const isInOrg = location.pathname.includes("/organization/");

  // Determine if we're in a website section
  const isInWebsite = location.pathname.includes("/website");

  // Determine if we're in an organization website section
  const isInOrgWebsite = isInOrg && isInWebsite;

  const venueId = params.id; // venueId vem de /venue/:id/...
  const organizationId = params.id; // organizationId vem de /organization/:id/...

  const toggleSidebar = () => {
    setIsCollapsed(!isCollapsed);
  };

  const handleNavItemClick = () => {
    if (showOnMobile && onClose) {
      onClose();
    }
  };

  const user = useUserStore((state) => state.user);
  const { selectedVenue, fetchVenueById } = useVenueStore();
  useEffect(() => {
    if (venueId && user?.id && isInVenue) {
      fetchVenueById(venueId, user.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venueId, user?.id, isInVenue]);

  const isInProposal = location.pathname.includes("/proposal/");
  const { currentProposal, fetchProposalById } = useProposalStore();
  const level = sidebarLevel({
    pathname: location.pathname,
    selectedVenueId: selectedVenue?.id ?? null,
    currentProposalId: currentProposal?.id ?? null,
    currentOrganizationId: currentOrganization?.id ?? null,
  });
  const sectionedNav = level.kind === "organization" || level.kind === "venue" || level.kind === "proposal";
  const venueMode = level.kind === "venue" && !!selectedVenue;
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const proposalId = params.id; // pode ser id de proposal ou venue, depende da rota

  useEffect(() => {
    if (proposalId && isInProposal) {
      fetchProposalById(proposalId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposalId, isInProposal]);

  useEffect(() => {
    if (organizationId && isInOrg) {
      fetchOrganizationById(organizationId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId, isInOrg]);

  return (
    <div
      data-mobile-nav={showOnMobile ? "true" : undefined}
      data-venue-sidebar={venueMode ? (isCollapsed ? "compact" : "full") : undefined}
      onTouchStart={showOnMobile && venueMode ? (event) => {
        const touch = event.touches[0];
        swipe.current = event.touches.length === 1 && touch.clientX > 24 && event.currentTarget.contains(event.target as Node)
          ? { x: touch.clientX, y: touch.clientY } : null;
      } : undefined}
      onTouchEnd={showOnMobile && venueMode ? (event) => {
        const start = swipe.current;
        swipe.current = null;
        const touch = event.changedTouches[0];
        if (start && start.x - touch.clientX > 68 && Math.abs(start.y - touch.clientY) < 38) onClose?.();
      } : undefined}
      className={cn(
        "flex min-h-0 flex-col border-r bg-white",
        showOnMobile
          ? "h-full w-full [&_a]:min-h-11 [&_button]:min-h-11 [&_button]:min-w-11"
          : "h-screen w-64 animate-slide-out-right transition-all duration-300 hidden md:flex md:animate-none",
        !showOnMobile && isCollapsed && "w-16"
      )}
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b px-4">
        <div className="flex min-w-0 items-center">
          {isCollapsed ? (
            <EventHubSymbol className="size-8" label="EventHub" />
          ) : (
            <EventHubMark symbolClassName="size-8" wordClassName="text-xl" />
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="md:flex hidden"
          onClick={toggleSidebar}
          aria-label={isCollapsed ? "Expandir menu" : "Recolher menu"}
          aria-expanded={!isCollapsed}
        >
          <ChevronRight
            className={cn(
              "h-4 w-4 transition-transform",
              isCollapsed ? "" : "rotate-180"
            )}
          />
        </Button>
        {showOnMobile && onClose && (
          <Button variant="ghost" size="icon" aria-label="Fechar menu" className="min-h-11 min-w-11" onClick={onClose}>
            <Menu className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden py-4">
        <div className="shrink-0 space-y-1 px-2">
          {level.kind === "seller" && params.venueId && (
            <nav aria-label="Painel do vendedor" className="mt-4 space-y-1">
              {!isCollapsed && <p className="px-3 text-xs font-semibold uppercase text-gray-500">{sellerSections[0].title}</p>}
              {sellerSections[0].items.map((item) => {
                const to = `/vendedor/${params.venueId}${item.path}`;
                const current = item.path === ""
                  ? location.pathname === `/vendedor/${params.venueId}`
                  : location.pathname.startsWith(to);
                return (
                <Link
                  key={item.title}
                  to={to}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex items-center rounded-md px-3 py-2 text-sm font-medium text-eventhub-primary",
                    current ? "bg-eventhub-tertiary/30" : "hover:bg-eventhub-tertiary/20",
                  )}
                  onClick={handleNavItemClick}
                >
                  {!isCollapsed && <span>{item.title}</span>}
                </Link>
                );
              })}
            </nav>
          )}
          {level.kind !== "seller" && access.data === true && !access.isError && (
            <Link
              to="/admin"
              aria-label="Administração geral"
              aria-current={location.pathname === "/admin" ? "page" : undefined}
              className={cn(
                "flex items-center px-3 py-2 text-sm font-medium rounded-md hover:bg-eventhub-tertiary/20 hover:text-eventhub-primary",
                location.pathname === "/admin"
                  ? "bg-eventhub-tertiary/30 text-eventhub-primary"
                  : "text-gray-700"
              )}
              onClick={handleNavItemClick}
            >
              <Shield className="h-5 w-5 shrink-0 mr-2" aria-hidden="true" />
              {!isCollapsed && <span>Administração geral</span>}
            </Link>
          )}
          {venueMode && !level.hold && !isCollapsed && selectedVenue && (
            <VenueContext
              key={selectedVenue.id}
              venueName={selectedVenue.name}
              organizationId={selectedVenue.organizationId}
              organizationName={selectedVenue.organizationId === currentOrganization?.id ? currentOrganization?.name : undefined}
              mobile={showOnMobile}
              onNavigate={handleNavItemClick}
            />
          )}
          {level.kind !== "seller" && (!venueMode || isCollapsed || level.hold) && <Link
            to="/dashboard"
            aria-label="Organizações"
            className={cn(
              "flex items-center px-3 py-2 text-sm font-medium rounded-md hover:bg-eventhub-tertiary/20 hover:text-eventhub-primary",
              location.pathname === "/dashboard"
                ? "bg-eventhub-tertiary/30 text-eventhub-primary"
                : "text-gray-700"
            )}
            onClick={handleNavItemClick}
          >
            <Building className="h-5 w-5 mr-2" />
            {!isCollapsed && <span>Organizações</span>}
          </Link>}

          {isInOrgWebsite && currentOrganization && (
            <Link
              to={`/organization/${currentOrganization.id}/venues`}
              className={cn(
                "ml-3 mt-4 flex items-center rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:bg-eventhub-tertiary/20 hover:text-eventhub-primary"
              )}
              onClick={handleNavItemClick}
            >
              <Building className="h-5 w-5 mr-2" />
              {!isCollapsed && <span>{currentOrganization.name}</span>}
            </Link>
          )}

          {isInVenue && selectedVenue && currentOrganization && !venueMode && (
            <Link
              to={`/organization/${currentOrganization.id}/venues`}
              className="ml-3 mt-4 flex items-center rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:bg-eventhub-tertiary/20 hover:text-eventhub-primary"
              onClick={handleNavItemClick}
            >
              <Building className="h-5 w-5 mr-2" />
              {!isCollapsed && <span>{currentOrganization.name}</span>}
            </Link>
          )}

          {venueMode && isCollapsed && !level.hold && selectedVenue?.organizationId && (
            <Link to={`/organization/${selectedVenue.organizationId}/venues`} aria-label="Painel da organização"
              title="Painel da organização" className="flex rounded-md px-3 py-2 text-gray-700 hover:bg-indigo-50" onClick={handleNavItemClick}>
              <Building className="h-5 w-5" />
            </Link>
          )}
          {selectedVenue && isInProposal ? (
            <Link
              to={`/venue/${selectedVenue.id}`}
              className="ml-3 mt-4 flex items-center rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:bg-eventhub-tertiary/20 hover:text-eventhub-primary"
              onClick={handleNavItemClick}
            >
              <House className="h-5 w-5 mr-2" />
              {!isCollapsed && <span>{selectedVenue.name}</span>}
            </Link>
          ) : null}

          {isInWebsite && selectedVenue && !isInOrgWebsite ? (
            <Link
              to={`/venue/${selectedVenue.id}/notifications`}
              className="ml-3 mt-4 flex items-center rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:bg-eventhub-tertiary/20 hover:text-eventhub-primary"
              onClick={handleNavItemClick}
            >
              <House className="h-5 w-5 mr-2" />
              {!isCollapsed && <span>{selectedVenue.name}</span>}
            </Link>
          ) : null}
        </div>

        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col px-2",
            !sectionedNav && "scrollbar-eventhub overflow-y-auto overflow-x-hidden overscroll-y-contain",
            !sectionedNav && !isCollapsed && "[scrollbar-gutter:stable]"
          )}
        >
          {level.kind === "organization" && (
            <OrganizationNav
              organizationName={currentOrganization?.name || ""}
              organizationId={currentOrganization?.id}
              isCollapsed={isCollapsed}
              onNavItemClick={handleNavItemClick}
            />
          )}

          {level.kind === "venue" && selectedVenue && (
            <VenueNav
              hold={level.hold}
              isCollapsed={isCollapsed}
              onNavItemClick={handleNavItemClick}
              venue={selectedVenue}
            />
          )}

          {level.kind === "website" && selectedVenue && (
            <WebsiteNav
              isCollapsed={isCollapsed}
              onNavItemClick={handleNavItemClick}
              venueId={selectedVenue.id}
            />
          )}

          {level.kind === "org-website" && (currentOrganization?.id || organizationId) && (
            <OrganizationWebsiteNav
              isCollapsed={isCollapsed}
              onNavItemClick={handleNavItemClick}
              organizationId={currentOrganization?.id || organizationId || ""}
            />
          )}

          {level.kind === "proposal" && currentProposal && (
            <ProposalNav
              hold={level.hold}
              isCollapsed={isCollapsed}
              onNavItemClick={handleNavItemClick}
              onDialog={onProposalDialog}
              proposal={currentProposal}
            />
          )}
        </div>
      </div>
    </div>
  );
}
