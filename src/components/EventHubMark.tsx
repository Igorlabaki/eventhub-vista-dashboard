import { CalendarCheck2 } from "lucide-react";
import { cn } from "@/lib/utils";

type EventHubTone = "brand" | "current" | "white";

const symbolTone = {
  brand: "bg-gradient-to-br from-eventhub-primary to-indigo-700 text-white shadow-md shadow-indigo-700/25 ring-1 ring-inset ring-white/20",
  white: "text-white ring-2 ring-white",
  current: "text-current ring-2 ring-current",
} as const;

export function EventHubSymbol({
  tone = "brand",
  className,
  label,
}: {
  tone?: EventHubTone;
  className?: string;
  label?: string;
}) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      className={cn(
        "grid shrink-0 place-items-center rounded-[29%]",
        symbolTone[tone],
        className,
      )}
    >
      <CalendarCheck2 aria-hidden="true" className="size-1/2" strokeWidth={1.8} />
    </span>
  );
}

export function EventHubMark({
  tone = "brand",
  symbolClassName = "size-8",
  wordClassName = "text-2xl",
  className,
}: {
  tone?: EventHubTone;
  symbolClassName?: string;
  wordClassName?: string;
  className?: string;
}) {
  const hubClass = tone === "brand" ? "text-indigo-700" : undefined;
  const wordClass = tone === "brand" ? "text-eventhub-text" : tone === "white" ? "text-white" : "text-current";
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-bold leading-none tracking-[-0.045em]", wordClass, className)} role="img" aria-label="EventHub">
      <EventHubSymbol tone={tone} className={symbolClassName} />
      <span aria-hidden="true" className={wordClassName}>
        Event<span className={hubClass}>Hub</span>
      </span>
    </span>
  );
}
