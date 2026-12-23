import { Button } from "@/components/ui/button";
import type { Proposal } from "@/types/proposal";
import { wallClockDateTimeBr } from "@/lib/wall-clock-datetime";

export function ApprovedServiceSheet({ proposal }: { proposal: Proposal }) {
  const lines = (proposal.proposalServices ?? []).filter((line) => line.menu?.some((section) => section.items.length));
  if (!proposal.approved || !lines.length) return null;

  return (
    <section id="approved-service-sheet" className="rounded-lg border bg-card p-4">
      <style>{`
        @media print {
          body:has(#approved-service-sheet) * { visibility: hidden; }
          #approved-service-sheet, #approved-service-sheet * { visibility: visible; }
          #approved-service-sheet { position: absolute; inset: 0; border: 0; color: black; background: white; }
          #approved-service-sheet button { display: none; }
          #approved-service-sheet article { break-inside: avoid; }
        }
      `}</style>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Cardápios do evento</h2>
        <Button variant="outline" type="button" onClick={() => window.print()}>Imprimir cardápios</Button>
      </div>
      <p className="mb-3 text-sm">{proposal.completeClientName} · {wallClockDateTimeBr(proposal.startDate)}</p>
      {lines.map((line) => (
        <article key={line.id} className="border-t py-3">
          <h3 className="font-semibold">{line.serviceName ?? line.service?.name ?? "Serviço"}</h3>
          {line.pricingType === "PER_PERSON" && <p>{line.quantity} pessoas atendidas</p>}
          {line.menu?.filter((section) => section.items.length).map((section, index) => (
            <section key={section.id ?? index} className="mt-2">
              <h4 className="text-sm font-semibold">{section.name}</h4>
              <ul className="list-disc pl-5">
                {section.items.map((item, position) => (
                  <li key={item.id ?? position}>{item.name}{item.description && <span> — {item.description}</span>}</li>
                ))}
              </ul>
            </section>
          ))}
          {!!line.addOns?.length && <ul className="mt-2 list-disc pl-5">
            {line.addOns.map((item, index) => <li key={index}>{item.name} · {item.quantity}</li>)}
          </ul>}
        </article>
      ))}
    </section>
  );
}
