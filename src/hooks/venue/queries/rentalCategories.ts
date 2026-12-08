import { useQuery } from "@tanstack/react-query";
import { rentalCatalogKey, rentalCategoriesService } from "@/services/rental-categories.service";

export function useRentalChoices(venueId: string | undefined, isPublic: boolean, enabled = true) {
  return useQuery({
    queryKey: [...rentalCatalogKey(venueId ?? ""), isPublic ? "public" : "choices"],
    queryFn: () => rentalCategoriesService.choices(venueId!, isPublic),
    enabled: Boolean(venueId && enabled),
  });
}
