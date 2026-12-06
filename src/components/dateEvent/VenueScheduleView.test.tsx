import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { useIsMobile } from "@/hooks/use-mobile";
import { VenueScheduleView } from "./VenueScheduleView";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: vi.fn() }));

describe("Carregamento da Agenda", () => {
  it.each([
    { mobile: false, layoutClass: "grid-cols-7" },
    { mobile: true, layoutClass: "max-w-52" },
  ])("exibe o skeleton da visão inicial com mobile=$mobile", ({ mobile, layoutClass }) => {
    vi.mocked(useIsMobile).mockReturnValue(mobile);

    const html = renderToStaticMarkup(
      <VenueScheduleView
        localizer={{} as Parameters<typeof VenueScheduleView>[0]["localizer"]}
        events={[]}
        loading
        error={null}
        hasInvalidEvents={false}
        onRetry={() => {}}
        onOpenEvent={() => {}}
      />
    );

    expect(html).toContain(layoutClass);
    expect(html).toContain("animate-pulse");
    expect(html).toContain("Carregando agenda");
    expect(html).not.toContain("Nenhum compromisso neste mês");
  });
});
