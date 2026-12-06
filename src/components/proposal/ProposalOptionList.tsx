import { ArrowRight } from "lucide-react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { chosenHoursLabel } from "@/lib/service-price-label";
import type { ServicePricingType } from "@/types/service";
import type { PublishedOption } from "@/services/proposal-options.service";
import { ProposalEventCard, type ProposalEventCardHouse } from "./ProposalEventCard";

const actionClass = "inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-current/40 px-4 py-2 font-semibold focus-visible:outline focus-visible:outline-2";

export function ProposalOptionList({ options, selectedId, detailHref, openOption, house, cardStyle }: {
  options: PublishedOption[];
  selectedId?: string | null;
  detailHref?: (id: string) => string;
  openOption: (id: string) => void;
  house?: ProposalEventCardHouse | null;
  cardStyle?: CSSProperties;
}) {
  return (
    <ul className="space-y-5">
      {options.map((option) => (
        <li key={option.id}>
          <ProposalEventCard optionSummary house={house} cardStyle={cardStyle} optionName={option.name}
            startDate={option.startDate} endDate={option.endDate} guestNumber={option.guestNumber}
            exemptGuestCount={option.exemptGuestCount} halfGuestCount={option.halfGuestCount}
            headerAction={detailHref ? <Link to={detailHref(option.id)} id={`proposal-option-${option.id}`} aria-label={`Ver orçamento: ${option.name}`}
              onClick={(event) => {
                if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                  openOption(option.id);
                }
              }}
              className={actionClass}>
              Ver orçamento <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link> : <button type="button" id={`proposal-option-${option.id}`} aria-label={`Ver orçamento: ${option.name}`}
              onClick={() => openOption(option.id)}
              className={actionClass}>
              Ver orçamento <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>}>
            {(selectedId === option.id || option.services.length > 0 || option.extraHourCourtesyQuantity > 0) && (
              <div className="mt-5 space-y-3 border-t border-current/15 pt-5">
                {selectedId === option.id && <p className="text-sm font-semibold">Opção escolhida</p>}
                {option.services.length > 0 && (
                  <div>
                    <h3 className="text-base font-semibold">Serviços incluídos</h3>
                    <p className="mt-1 text-sm opacity-70">Confira o que está incluído nesta opção.</p>
                    <ul className="mt-3 space-y-1 text-sm">
                    {option.services.map((service, index) => {
                      const hours = chosenHoursLabel(service.pricingType as ServicePricingType, service.quantity);
                      return (
                        <li key={service.serviceId ?? index} className="break-words">
                          {service.name}
                          {hours && ` · ${hours}`}
                          {service.courtesyQuantity > 0 && ` · ${service.courtesyQuantity} de cortesia`}
                        </li>
                      );
                    })}
                    </ul>
                  </div>
                )}
                {option.extraHourCourtesyQuantity > 0 && <p className="text-sm">{option.extraHourCourtesyQuantity} h de cortesia na locação</p>}
              </div>
            )}
          </ProposalEventCard>
        </li>
      ))}
    </ul>
  );
}
