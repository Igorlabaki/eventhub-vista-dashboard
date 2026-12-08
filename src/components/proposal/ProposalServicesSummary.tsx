import { Clock } from "lucide-react";
import { Calendar } from "lucide-react";
import { useProposalStore } from "@/store/proposalStore";
import { Users } from "lucide-react";
import React from "react";
import { ProposalDateConflict } from "./ProposalDateConflict";
import { useVenueStore } from "@/store/venueStore";
import { wallClockDateBr, wallClockTime } from "@/lib/wall-clock-datetime";
import { quotedServiceAmount, quotedServiceDetail } from "@/lib/service-price-label";
import { courtesyDetail } from "@/lib/service-courtesy";
import { discountBreakdown } from "@/lib/proposal-discount";

function brl(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface ProposalService {
  service?: {
    name?: string;
    price?: number;
  };
}

interface ProposalServicesSummaryProps {
  hasViewValuesPermission: boolean;
  canEditOptions: boolean;
}

export function ProposalServicesSummary({
  hasViewValuesPermission,
  canEditOptions,
}: ProposalServicesSummaryProps) {
  const { currentProposal } = useProposalStore();
  const { selectedVenue } = useVenueStore();

  // Verificação de segurança
  if (!currentProposal) {
    return null;
  }

  const servicosAdicionais =
    currentProposal?.proposalServices?.map((ps) => ({
      name: ps.service?.name,
      price: quotedServiceAmount(ps),
      detail: quotedServiceDetail(ps),
      courtesy: courtesyDetail({ ...ps, pricingType: ps.pricingType ?? ps.service?.pricingType }),
    })) || [];
  const discount = discountBreakdown(currentProposal);

  return (
    <div className="rounded-xl p-6  bg-white shadow-md w-full  mx-auto">
      <h1 className="text-2xl font-bold text-center text-primary mb-10">
        Informações do Evento
      </h1>
      <div className="flex sm:flex-row justify-center md:gap-6 mb-6 px-4">
        <div className="flex flex-col items-center gap-2  rounded-lg px-4 pb-2">
          <Users className="text-primary" size={18} />
          <span className="font-semibold text-primary text-sm md:text-base">
            {currentProposal?.guestNumber}
          </span>
        </div>
        <div className="flex flex-col items-center gap-2  rounded-lg px-4 pb-2">
          <Calendar className="text-primary" size={18} />
          <span className="font-semibold text-center text-primary text-[13px] md:text-base">
            {selectedVenue?.hasOvernightStay
              ? currentProposal?.startDate && currentProposal?.endDate
                ? `${wallClockDateBr(currentProposal.startDate)} até ${wallClockDateBr(currentProposal.endDate)}`
                : "-"
              : currentProposal?.startDate
              ? wallClockDateBr(currentProposal.startDate)
              : "-"}
          </span>
        </div>
        <div className="flex flex-col items-center text-primary gap-2  rounded-lg px-4 pb-2">
          <Clock className="" size={18} />
          <span className="font-semibold text-sm md:text-base flex">
            <p>
              {currentProposal?.startDate
                ? wallClockTime(currentProposal.startDate)
                : "-"}
            </p>
            <p>
              {currentProposal?.startDate && currentProposal?.endDate
                ? " - "
                : ""}
            </p>
            <p>
              {currentProposal?.endDate
                ? wallClockTime(currentProposal.endDate)
                : ""}
            </p>
          </span>
        </div>
      </div>
      <ProposalDateConflict proposal={currentProposal} canEditOptions={canEditOptions} className="mb-6 justify-center" />
      {hasViewValuesPermission && (
        <>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between  text-gray-600">
              <span>Valor Base</span>
              <span className="font-medium">
                {currentProposal?.basePrice?.toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }) || "-"}
              </span>
            </div>
            {currentProposal?.extraHourPrice > 0 &&
              currentProposal?.extraHoursQty > 0 && (
                <div className="flex justify-between  text-gray-600">
                  <span>Hora Extra</span>
                  <span className="font-medium">
                    {(
                      (currentProposal.extraHourPrice || 0) *
                      (currentProposal.extraHoursQty || 0)
                    ).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </span>
                </div>
              )}
            {(servicosAdicionais || []).map((serv, idx) => (
              <div className="flex justify-between  text-gray-600" key={idx}>
                <span>
                  {serv.name}{serv.detail ? ` (${serv.detail})` : ""}
                  {serv.courtesy && <span className="block text-sm text-gray-500">{serv.courtesy}</span>}
                </span>
                <span className="font-medium">
                  {serv.price?.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>
            ))}
            {discount && (
              <>
                <div className="flex justify-between mt-4 text-gray-600">
                  <span>Subtotal</span>
                  <span className="font-medium">{brl(discount.subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>{discount.label}</span>
                  <span className="font-medium">- {brl(discount.amount)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between mt-4 text-lg ">
              <span className="font-bold text-gray-600">Total:</span>
              <span className="font-bold text-gray-600">
                {currentProposal?.totalAmount?.toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }) || "-"}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row justify-center gap-6 mb-6 text-sm text-gray-600 mt-4">
              <div>
                * Valor por pessoa:{" "}
                <span className="font-semibold">
                  {currentProposal?.guestNumber && currentProposal?.basePrice
                    ? (
                        (currentProposal?.basePrice || 0) /
                        (currentProposal?.guestNumber || 1)
                      ).toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })
                    : "-"}
                </span>
              </div>
              <div>
                * Valor da hora extra:{" "}
                <span className="font-semibold">
                  {currentProposal?.extraHourPrice?.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  }) || "-"}
                </span>
              </div>
              <div>
                * Qtde horas extra:{" "}
                <span className="font-semibold">
                  {currentProposal?.extraHoursQty || 0}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
      <div className="mb-6 max-w-2xl mx-auto">
        <span className="block text-sm text-gray-500 font-medium mb-1">
          Descrição:
        </span>
        <div className="bg-gray-100 rounded px-3 py-2 min-h-[32px] text-gray-700 text-base">
          {currentProposal?.description || "-"}
        </div>
      </div>
    </div>
  );
}
