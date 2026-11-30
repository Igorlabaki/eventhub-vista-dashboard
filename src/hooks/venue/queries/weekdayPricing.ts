import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { venueService } from "@/services/venue.service";

export const weekdayPricingKey = (venueId: string) => ["weekdayPricing", venueId] as const;

export function useWeekdayPricing(venueId: string, userId: string) {
  return useQuery({
    queryKey: [...weekdayPricingKey(venueId), userId],
    queryFn: ({ signal }) => venueService.getWeekdayPricing(venueId, signal),
    enabled: Boolean(venueId && userId),
    refetchOnMount: "always",
    retry: (failures, error) => {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      return failures < 2 && (status === undefined || status >= 500);
    },
  });
}
