import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function source(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

describe("leitura de notificacoes no painel", () => {
  it("a lista nao filtra no navegador e o botao nao depende do card", () => {
    const page = source("src/pages/VenueNotifications.tsx");
    expect(page).not.toContain("FilterList");
    expect(page).toContain("summary: true");
    expect(page).toContain("Marcar todas como lidas");
    expect(page).not.toContain("summary?.unread");
    expect(page).toContain("!notification.isRead");
    expect(page).toContain("NotificationDateTag");
    expect(page).toContain("PartnerOriginSeal");
    expect(page).toContain('aria-label="Vendedor"');
    expect(page).toContain("VIEW_SELLER_ORIGIN");
    expect(page).toContain("sellerId: canSeeOrigin && sellerId ? sellerId : undefined");
    expect(source("src/services/notification.service.ts")).toContain("sellerId: query.sellerId");
  });

  it("so o detalhe do painel marca o orcamento como lido", () => {
    const details = source("src/pages/ProposalDetails.tsx");
    const eventLink = source("src/pages/ProposalEventLink.tsx");
    const presentation = source("src/pages/ProposalView.tsx");
    expect(details).toContain("markReadByProposal");
    expect(details).toContain(".catch(() => undefined)");
    expect(eventLink).not.toContain("markReadByProposal");
    expect(eventLink).not.toContain("notificationService");
    expect(presentation).not.toContain("markReadByProposal");
    expect(presentation).not.toContain("notificationService");
  });

  it("mostra solicitações na central do espaço com destino e leitura próprios", () => {
    const page = source("src/pages/VenueNotifications.tsx");
    const nav = source("src/components/venue/VenueNav.tsx");
    const tabs = source("src/components/sellers/seller-market-scope.tsx");
    const applications = source("src/pages/SellerApplications.tsx");
    const route = source("src/App.tsx");
    const query = source("src/hooks/notification/queries/list.ts");
    expect(page).toContain('label: "Solicitação de vendedor"');
    expect(page).toContain("/sellers/solicitacoes/${encodeURIComponent(notification.applicationId)}");
    expect(page).toContain("markSellerApplicationRead(venueId, notification.id)");
    expect(nav).toContain("includeSellerApplications: canSee(Permissions.VIEW_VENUE_SELLERS)");
    expect(query).toContain('["notifications", venueId, userId, query]');
    expect(tabs).not.toContain("notice-count");
    expect(applications).not.toContain("VenueApplicationNotices");
    expect(route).toContain('path="/venue/:id/notifications" element={<ProtectedRoute requiredPermission="VIEW_VENUE_NOTIFICATIONS">');
  });
});
