import { useQuery } from "@tanstack/react-query";
import { type MarketApi } from "@/lib/seller-marketplace";

export function usePendingSellerApplications(
  marketKey: readonly string[],
  api: MarketApi,
  applicationsPath: string,
  enabled: boolean,
) {
  const query = useQuery({
    queryKey: [...marketKey, "application-pending-count"],
    queryFn: ({ signal }) => api<{ count: number }>(`${applicationsPath}/pending-count`, { signal }),
    enabled,
    retry: false,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  return enabled ? query.data?.count ?? 0 : 0;
}
