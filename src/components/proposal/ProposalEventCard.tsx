import type { CSSProperties, ReactNode } from "react";
import { Calendar, Clock, House, Info, Users } from "lucide-react";
import { wallClockDateIso, wallClockTime } from "@/lib/wall-clock-datetime";
import type { ProposalPresentation } from "@/services/proposal.service";

export type ProposalEventCardHouse = Pick<ProposalPresentation,
  "name" | "maxGuest" | "hasOvernightStay" | "checkIn" | "checkOut" | "minimumNights" | "openingHour" | "closingHour"
>;

const MONTHS_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function eventDateLabel(value: string | Date) {
  const [year, month, day] = wallClockDateIso(value).split("-");
  return `${day} de ${MONTHS_PT[Number(month) - 1] || month} de ${year}`;
}

function hourLabel(value: string) {
  const [hour, minute = "00"] = value.split(":");
  const hourNumber = Number(hour);
  if (!hour || Number.isNaN(hourNumber)) return value;
  return minute === "00" ? `${hourNumber}h` : `${hourNumber}h${minute}`;
}

export function ProposalEventCard({
  house, cardStyle, optionName, approved, startDate, endDate, guestNumber,
  exemptGuestCount = 0, halfGuestCount = 0, optionSummary = false, headerAction, children,
}: {
  house?: ProposalEventCardHouse | null;
  cardStyle?: CSSProperties;
  optionName?: string;
  approved?: boolean;
  startDate: Date | string;
  endDate: Date | string;
  guestNumber: number;
  exemptGuestCount?: number;
  halfGuestCount?: number;
  optionSummary?: boolean;
  headerAction?: ReactNode;
  children?: ReactNode;
}) {
  const sectionTitleClass = "text-[20px] font-bold tracking-[-0.035em]";
  const sectionLeadClass = "mt-1 text-[15px] font-normal leading-[1.6] opacity-70";
  const durationHours = Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 3_600_000);
  const checkIn = optionName !== undefined ? wallClockTime(startDate) : house?.checkIn;
  const checkOut = optionName !== undefined ? wallClockTime(endDate) : house?.checkOut;

  return (
    <section className="rounded-xl px-5 py-6 shadow-lg motion-safe:animate-rise-in" style={cardStyle}>
      <div className={headerAction ? "flex items-start justify-between gap-4" : undefined}>
        <div className={headerAction ? "min-w-0" : undefined}>
          {!optionSummary && <p className="break-words text-[11px] font-medium uppercase tracking-[0.16em] opacity-60">
            {optionName ?? "Proposta personalizada"}
          </p>}
          <h2 className={`${sectionTitleClass} break-words ${optionSummary ? "" : "mt-2"}`}>
            {optionSummary ? optionName : house?.name ? `Seu evento na ${house.name}` : "Seu evento"}
          </h2>
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>
      <p className={sectionLeadClass}>
        Preparamos esta proposta especialmente para a sua celebração.
      </p>
      <div className="my-5 border-t border-current/15" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <p className="flex items-center gap-2 text-[13px] opacity-70">
            <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
            Data do evento
          </p>
          <p className="mt-1 text-[18px] font-bold tracking-[-0.03em]">
            {eventDateLabel(startDate) === eventDateLabel(endDate)
              ? eventDateLabel(startDate)
              : `${eventDateLabel(startDate)} até ${eventDateLabel(endDate)}`}
          </p>
        </div>
        <div>
          <p className="flex items-center gap-2 text-[13px] opacity-70">
            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            {house?.hasOvernightStay ? "Estadia" : approved ? "Horário reservado" : "Horário proposto"}
          </p>
          <p className="mt-1 text-[18px] font-bold tracking-[-0.03em]">
            {house?.hasOvernightStay
              ? `Check-in ${checkIn ? hourLabel(checkIn) : "—"} · Check-out ${checkOut ? hourLabel(checkOut) : "—"}`
              : `${hourLabel(wallClockTime(startDate))} às ${hourLabel(wallClockTime(endDate))} · ${durationHours === 1 ? "1 hora" : `${durationHours} horas`}`}
          </p>
        </div>
        <div>
          <p className="flex items-center gap-2 text-[13px] opacity-70">
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            Convidados previstos
          </p>
          <p className="mt-1 text-[18px] font-bold tracking-[-0.03em]">
            {guestNumber === 1 ? "1 pessoa" : `${guestNumber} pessoas`}
          </p>
          {halfGuestCount > 0 ? (
            <p className="mt-1 text-sm">
              {guestNumber - exemptGuestCount - halfGuestCount} inteira · {halfGuestCount} meia · {exemptGuestCount} isentos
            </p>
          ) : exemptGuestCount > 0 && (
            <p className="mt-1 text-sm">
              {guestNumber - exemptGuestCount} pagantes · {exemptGuestCount} isentos na locação
            </p>
          )}
        </div>
        {!optionSummary && house && (
          <div>
            <p className="flex items-center gap-2 text-[13px] opacity-70">
              <House className="h-4 w-4 shrink-0" aria-hidden="true" />
              Capacidade do espaço
            </p>
            <p className="mt-1 text-[18px] font-bold tracking-[-0.03em]">
              Até {house.maxGuest} pessoas
            </p>
          </div>
        )}
      </div>
      {house?.hasOvernightStay && house.minimumNights ? (
        <>
          <div className="my-5 border-t border-current/15" />
          <p className="flex items-center gap-2 text-[14px]">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            Mínimo de {house.minimumNights} {house.minimumNights === 1 ? "noite" : "noites"}.
          </p>
        </>
      ) : null}
      {!optionSummary && house && !house.hasOvernightStay && (house.openingHour || house.closingHour) && (
        <>
          <div className="my-5 border-t border-current/15" />
          <p className="flex items-center gap-2 text-[14px]">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            Horário de funcionamento do espaço: {house.openingHour ? hourLabel(house.openingHour) : "—"} às {house.closingHour ? hourLabel(house.closingHour) : "—"}.
          </p>
        </>
      )}
      {children}
    </section>
  );
}
