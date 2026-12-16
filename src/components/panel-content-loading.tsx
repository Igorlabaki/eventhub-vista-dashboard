import { Loader2 } from "lucide-react";
import { EventHubMark } from "@/components/EventHubMark";

export function PanelContentLoading() {
  return (
    <div
      className="flex min-h-[50vh] flex-col items-center justify-center gap-5"
      data-panel-loading="content"
      role="status"
    >
      <EventHubMark className="animate-pulse motion-reduce:animate-none" symbolClassName="size-12" wordClassName="text-3xl" />
      <span className="animate-pulse motion-reduce:animate-none">
        <Loader2 className="h-8 w-8 animate-spin text-eventhub-primary motion-reduce:animate-none" />
      </span>
      <span className="sr-only">Carregando</span>
    </div>
  );
}
