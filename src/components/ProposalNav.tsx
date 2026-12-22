import { useEffect, useState } from "react";
import type { ElementType } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Calendar,
  Clipboard,
  ClipboardCheck,
  ClipboardList,
  Clock,
  DollarSign,
  Edit,
  FileText,
  Ham,
  LayoutDashboard,
  Link2,
  List,
  MessageCircle,
  Send,
  Users,
} from "lucide-react";
import { ContactMessageDialog } from "@/components/proposal/ContactMessageDialog";
import { SendProposalDialog } from "@/components/proposal/SendProposalDialog";
import { proposalEventLinksUrl } from "@/lib/event-link";
import { useVenueStore } from "@/store/venueStore";
import { Proposal } from "@/types/proposal";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { Permissions } from "@/types/permissions";
import { SectionedNav } from "@/components/sidebar/SectionedNav";
import {
  flatNavItems,
  internalItemHref,
  presentNavItems,
  proposalSections,
  visibleSections,
  type SidebarDialog,
} from "@/components/sidebar/sidebar-nav-model";
import { preparationNavItems } from "@/lib/event-preparation-nav";
import { useEventPreparationStore } from "@/store/eventPreparationStore";
import { useProposalReview } from "@/components/event-review/api";

interface ProposalNavProps {
  isCollapsed: boolean;
  onNavItemClick: () => void;
  onDialog?: (dialog: SidebarDialog) => void;
  proposal: Proposal;
  hold?: boolean;
}

const proposalIcons: Record<string, ElementType> = {
  "Visão Geral": LayoutDashboard,
  Editar: Edit,
  "Ver Histórico": Clock,
  "Entrar em contato": MessageCircle,
  "Enviar Orçamento": Send,
  "Link do evento": Link2,
  "Indicar parceiros": Ham,
  "Gerar Contrato": FileText,
  "Agendar Data": Calendar,
  "Efetuar Pagamento": DollarSign,
  "Lista de Presença": Users,
  Programação: List,
  Documentos: Clipboard,
};

export function ProposalNav({
  isCollapsed,
  onNavItemClick,
  onDialog,
  proposal,
  hold = false,
}: ProposalNavProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUserVenuePermission } = useUserVenuePermissionStore();
  const permissions = currentUserVenuePermission?.permissions;
  const review = useProposalReview(proposal?.id ?? "", proposal?.venueId ?? "");
  const base = `/proposal/${proposal?.id}`;
  const { selectedVenue } = useVenueStore();
  const [clientDialog, setClientDialog] = useState<SidebarDialog | null>(null);
  const preparation = useEventPreparationStore((state) => proposal?.id ? state.byProposal[proposal.id] : undefined);
  const loadPreparation = useEventPreparationStore((state) => state.load);

  useEffect(() => {
    if (proposal?.approved && proposal.id) void loadPreparation(proposal.id);
  }, [proposal?.approved, proposal?.id, loadPreparation]);

  const canSee = (permission?: Permissions) => {
    if (!permission) return true;
    if (!permissions) return false;
    return permissions.includes(permission);
  };

  const sections = visibleSections(proposalSections, canSee);
  const preparationItems = preparationNavItems({
    approved: Boolean(proposal?.approved),
    services: preparation?.services ?? [],
  }).map((item) => ({
    title: item.title,
    href: item.disabled ? `${base}/preparacao` : `${base}${item.path}`,
    icon: ClipboardList,
    pending: item.pending,
    disabled: item.disabled,
  }));

  useEffect(() => {
    if (hold || !proposal?.id) return;
    if (location.pathname === `${base}/preparacao` || location.pathname.startsWith(`${base}/preparacao/`)) return;

    const allowed = flatNavItems(
      visibleSections(proposalSections, (permission) => {
        if (!permission) return true;
        if (!permissions) return false;
        return permissions.includes(permission);
      }),
    );
    const current = allowed.find((item) => internalItemHref(base, item) === location.pathname);
    if (!current) {
      const next = allowed
        .map((item) => internalItemHref(base, item))
        .find((href): href is string => typeof href === "string");
      if (next) navigate(next);
    }
  }, [hold, location.pathname, permissions, proposal?.id, base, navigate]);

  if (!proposal) {
    return null;
  }

  return (
    <>
    <SectionedNav
      heading={proposal.completeClientName}
      sections={sections.flatMap((section) => {
        const presented = {
          ...section,
          items: presentNavItems(section.items, base, proposalIcons, (item) =>
            item.opensExternalUrl && proposal.id
              ? proposalEventLinksUrl({
                  proposalId: proposal.id,
                  venueName: selectedVenue?.name,
                  clientName: proposal.completeClientName,
                  publicCode: proposal.publicCode,
                })
              : null,
          ),
        };
        if (section.id === "falar-com-o-cliente" && review.data?.visible && review.data.canSend) {
          const contactIndex = presented.items.findIndex((item) => item.title === "Entrar em contato");
          presented.items.splice(contactIndex + 1, 0, {
            title: review.data.status === "PREPARED" ? "Reabrir avaliação" : "Enviar avaliação",
            href: `${base}?avaliacao=enviar`, icon: ClipboardCheck,
          });
        }
        if (section.id !== "falar-com-o-cliente" || !canSee(Permissions.VIEW_PROPOSAL_INFO)) return [presented];
        return [{
          id: "preparacao",
          title: "Preparação de serviços",
          alwaysOpen: true,
          items: preparationItems,
        }, presented];
      })}
      isCollapsed={isCollapsed}
      collapsedMode="always-open"
      isActive={(href) => location.pathname === href}
      onNavigate={onNavItemClick}
      onDialog={onDialog ?? setClientDialog}
    />
    {!onDialog && (
      <>
        <ContactMessageDialog
          open={clientDialog === "contact"}
          onOpenChange={(open) => {
            if (!open) setClientDialog(null);
          }}
        />
        <SendProposalDialog
          open={clientDialog === "proposal"}
          onOpenChange={(open) => {
            if (!open) setClientDialog(null);
          }}
        />
      </>
    )}
    </>
  );
}

export default ProposalNav;
