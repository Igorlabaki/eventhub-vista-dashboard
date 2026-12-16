import { useParams } from "react-router-dom";
import { VenueSellerIncentives } from "@/components/sellers/SellerCommissionSettings";
import { SellerMarketFrame, useSellerMarketScope } from "@/components/sellers/seller-market-scope";

export default function VenueSellerIncentivesPage() {
  const { id: venueId = "" } = useParams();
  const scope = useSellerMarketScope("VENUE");
  return (
    <SellerMarketFrame side="VENUE" title="Incentivos" subtitle="Gerencie ofertas de comissão do espaço">
      <VenueSellerIncentives key={venueId} venueId={venueId} canManage={scope.canManage} />
    </SellerMarketFrame>
  );
}
