import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import VenueLogs from "./VenueLogs";
import { auditRequestFilters } from "@/components/audit/AuditLogFilters";

const auth = vi.hoisted(() => ({
  user: { id: "user-1" },
  membership: { venueId: "venue-1", permissions: "VIEW_VENUE_LOGS,VIEW_VENUE_PROPOSALS" },
}));

vi.mock("@/components/DashboardLayout", () => ({
  DashboardLayout: ({ children, title }: { children: ReactNode; title?: string }) =>
    <main>{title && <h1>{title}</h1>}{children}</main>,
}));

vi.mock("@/store/userStore", () => ({
  useUserStore: (select: (state: { user: typeof auth.user }) => unknown) => select({ user: auth.user }),
}));

vi.mock("@/store/userVenuePermissionStore", () => ({
  useUserVenuePermissionStore: (select: (state: { currentUserVenuePermission: typeof auth.membership }) => unknown) =>
    select({ currentUserVenuePermission: auth.membership }),
}));

function renderLogs(data: unknown) {
  const filters = auditRequestFilters(new URLSearchParams());
  const scopeKey = JSON.stringify(["user-1", "venue-1", "VIEW_VENUE_LOGS,VIEW_VENUE_PROPOSALS"]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["venue-audit", scopeKey, "venue-1", filters.toString(), {}], data);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/venue/venue-1/logs"]}>
        <Routes>
          <Route path="/venue/:id/logs" element={<VenueLogs />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Logs do espaço", () => {
  it("mostra a lista vazia do período e não trata o histórico como inativo", () => {
    const html = renderLogs({
      enabled: true,
      items: [],
      nextCursor: null,
      summary: { total: 0, discountsAndCourtesies: 0, otherCommercial: 0, denied: 0 },
    });
    expect(html).toContain("Nenhum registro neste período.");
    expect(html).not.toContain("O histórico ainda não está ativo neste espaço.");
  });
});
