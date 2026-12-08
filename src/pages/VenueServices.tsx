import { DashboardLayout } from "@/components/DashboardLayout";
import { ServiceSection } from "@/components/service/service-section";
import { useVenueStore } from "@/store/venueStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";

export default function VenueServices() {
  const venueId = useVenueStore((state) => state.selectedVenue?.id);
  const canEdit = useUserVenuePermissionStore((state) =>
    state.currentUserVenuePermission?.permissions?.includes("EDIT_VENUE_SERVICES") ?? false,
  );

  return (
    <DashboardLayout title="Serviços" subtitle="Gerencie os serviços do seu espaço">
      {venueId && <ServiceSection key={venueId} venueId={venueId} canEdit={canEdit} />}
    </DashboardLayout>
  );
}
