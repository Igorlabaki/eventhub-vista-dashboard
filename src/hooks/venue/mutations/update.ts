import { useQueryClient } from '@tanstack/react-query';
import { venueService } from '@/services/venue.service';
import { CreateVenueDTO } from '@/types/venue';
import { useMutationWithError } from '@/hooks/useMutationWithError';
import { weekdayPricingKey } from '../queries/weekdayPricing';

export const useUpdateVenueMutations = (userId: string) => {
  const queryClient = useQueryClient();

  const updateVenue = useMutationWithError<unknown, { venueId: string; data: Partial<CreateVenueDTO> }>(
    ({ venueId, data }) => venueService.updateVenue(venueId, data),
    {
      onSuccess: (_, { venueId }) => {
        queryClient.invalidateQueries({ queryKey: ['venues', userId] });
        queryClient.invalidateQueries({ queryKey: weekdayPricingKey(venueId) });
      }
    }
  );

  return {
    updateVenue,
  };
};
