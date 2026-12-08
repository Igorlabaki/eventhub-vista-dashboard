import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dateEventService } from "@/services/dateEvent.service";
import { DateEventType } from "@/types/dateEvent";
import { ProposalType, type Proposal } from "@/types/proposal";

const bookingTypes = new Set([
  DateEventType.EVENT, DateEventType.PRODUCTION, DateEventType.BARTER, DateEventType.OVERNIGHT,
]);

export type ProposalDateDetails = Pick<Proposal, "id" | "venueId" | "approved" | "type" | "optionSet"> & {
  startDate?: string | Date | null;
  endDate?: string | Date | null;
};

export function ProposalDateConflict({ proposal, canEditOptions = false, className }: {
  proposal: ProposalDateDetails;
  canEditOptions?: boolean;
  className?: string;
}) {
  const { venueId, startDate, endDate } = proposal;
  const start = startDate ? new Date(startDate).getTime() : NaN;
  const end = endDate ? new Date(endDate).getTime() : NaN;
  const calendar = useQuery({
    queryKey: ["venue-date-events", venueId],
    queryFn: async () => (await dateEventService.getAllDateEvents(venueId)).data.dateEventList,
    enabled: Boolean(venueId) && start < end,
  });
  const isDateOccupied = start < end && calendar.isSuccess && calendar.data.some((event) =>
    event.venueId === venueId &&
    !(event.proposalId === proposal.id && bookingTypes.has(event.type)) &&
    new Date(event.startDate).getTime() < end && new Date(event.endDate).getTime() > start,
  );

  if (!isDateOccupied) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Badge variant="destructive" role="status">Data ocupada</Badge>
      {canEditOptions && !proposal.approved && proposal.type !== ProposalType.BARTER && (
        <Button asChild variant="outline" size="sm">
          <Link to={`/proposal/${proposal.id}/edit?opcoes=1`}>
            {proposal.optionSet ? "Gerenciar opções" : "Montar opções"}
          </Link>
        </Button>
      )}
    </div>
  );
}
