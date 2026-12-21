import { useEffect, useState } from "react";
import { ArchiveDialog, type ArchiveOffer } from "./ArchiveDialog";
import { useDocumentation } from "./api";

export function useArchiveOffer(venueId?: string) {
  const access = useDocumentation(venueId);
  const [pending, setPending] = useState<{ venue: string; value: ArchiveOffer } | null>(null);
  const canArchive = access.capabilities?.edit === true;
  const session = access.scope[2];
  useEffect(() => { setPending(null); }, [venueId, session]);
  return {
    canArchive,
    access,
    show(value: ArchiveOffer) {
      if (!venueId || (!canArchive && !access.loading)) return;
      if ("sources" in value) {
        if (value.sources.length) setPending({ venue: venueId, value });
      } else setPending({ venue: venueId, value });
    },
    dialog: venueId && canArchive && pending?.venue === venueId
      ? <ArchiveDialog key={venueId} venueId={venueId} offer={pending.value} onClose={() => setPending(null)} /> : null,
  };
}
