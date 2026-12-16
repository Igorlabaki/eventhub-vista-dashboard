import { EventHubSymbol } from "@/components/EventHubMark";

export function AuthBrand() {
  return (
    <header className="mb-8 text-center">
      <h1 className="inline-flex items-center gap-3 text-3xl font-bold leading-none tracking-[-0.045em] text-eventhub-text sm:text-4xl">
        <EventHubSymbol className="size-11 sm:size-12" />
        <span>Event<span className="text-indigo-700">Hub</span></span>
      </h1>
      <p className="mt-3 text-sm font-medium leading-relaxed text-slate-600 sm:text-base">
        Seu hub central para gestão de eventos
      </p>
    </header>
  );
}
