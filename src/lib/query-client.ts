import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient();
export const scheduleOpportunityKey = "schedule-opportunities";
let rankingRevision = 0;
const rankingListeners = new Set<() => void>();

export function scheduleOpportunityRevision() {
  return rankingRevision;
}

export function subscribeToScheduleOpportunities(listener: () => void) {
  rankingListeners.add(listener);
  return () => { rankingListeners.delete(listener); };
}

export function invalidateScheduleOpportunities(clear = false) {
  const filter = { queryKey: [scheduleOpportunityKey] };
  if (clear) queryClient.removeQueries(filter);
  else void queryClient.invalidateQueries({ ...filter, refetchType: "none" });
  rankingRevision++;
  for (const listener of rankingListeners) listener();
}
