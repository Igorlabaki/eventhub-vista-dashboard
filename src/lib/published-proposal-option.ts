import type { PublishedOption, PublishedOptions } from "@/services/proposal-options.service";
import type { Proposal } from "@/types/proposal";
import type { ServicePricingType } from "@/types/service";

import { wallClockDateIso, wallClockTime } from "@/lib/wall-clock-datetime";

export const optionMoney = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dateLabel = (date: string) => date.split("-").reverse().join("/");

export function optionPeriod(option: PublishedOption) {
  const start = wallClockDateIso(option.startDate);
  const end = wallClockDateIso(option.endDate);
  return `${dateLabel(start)} · ${wallClockTime(option.startDate)} às ${start === end ? "" : `${dateLabel(end)} · `}${wallClockTime(option.endDate)}`;
}

export function findPublishedOption(data: PublishedOptions | null | undefined, id: string | null, revision: string | null) {
  if (!data || !id || (revision !== null && revision !== String(data.revision))) return undefined;
  return data.options.find((option) => option.id === id);
}

export function proposalWithPublishedOption(proposal: Proposal, option: PublishedOption): Proposal {
  const { id: optionId, services, startDate, endDate, name: _name, ...amounts } = option;
  const proposalServices = services.map(({ serviceId, name, pricingType, description, imageUrl, ...line }, index) => {
    const id = serviceId ?? `${optionId}-${index}`;
    return {
      ...line,
      id,
      serviceId: id,
      pricingType: pricingType as ServicePricingType,
      proposalId: proposal.id,
      joinedAt: proposal.createdAt,
      service: {
        id, name, description, imageUrl, price: line.unitPrice,
        venueId: proposal.venueId, rpaRequired: false,
        createdAt: proposal.createdAt, updatedAt: proposal.createdAt,
      },
    };
  });
  return {
    ...proposal,
    ...amounts,
    startDate: new Date(startDate),
    endDate: new Date(endDate),
    discountPercent: option.discountPercent ?? (
      option.discountAmount > 0 ? Math.round(10000 * option.discountAmount / (option.discountAmount + option.totalAmount)) / 100 : 0
    ),
    proposalServices,
  };
}
