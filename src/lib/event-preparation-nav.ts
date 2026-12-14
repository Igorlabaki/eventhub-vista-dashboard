export type PreparationNavItem = {
  title: string;
  path: string;
  pending: boolean;
  disabled: boolean;
};

const disabledTitle = "Disponível quando o orçamento virar evento";

export function preparationNavItems(input: {
  approved: boolean;
  services: { serviceId: string; name: string; pending: boolean }[];
}): PreparationNavItem[] {
  if (!input.approved) {
    return [{ title: disabledTitle, path: "", pending: false, disabled: true }];
  }
  return input.services.map((service) => ({
    title: service.name,
    path: `/preparacao/${service.serviceId}`,
    pending: service.pending,
    disabled: false,
  }));
}

export function preparationEntryPath(services: { serviceId: string; pending: boolean }[]) {
  const target = services.find((service) => service.pending) ?? services[0];
  return target ? `/preparacao/${target.serviceId}` : null;
}

export function confirmationPhrase(confirmed: number, applicable: number) {
  if (applicable === 0) return "";
  return `${confirmed} de ${applicable} datas confirmadas`;
}

export function datesWithSameTeam(dates: { dateEventId: string; label: string; contactIds: string[] }[]) {
  const groups = new Map<string, { dateEventIds: string[]; label: string }>();
  for (const date of dates) {
    const key = [...date.contactIds].sort().join("|");
    const current = groups.get(key) ?? { dateEventIds: [], label: "" };
    current.dateEventIds.push(date.dateEventId);
    current.label = current.dateEventIds.length === 1 ? date.label : `${current.label} e ${date.label}`;
    groups.set(key, current);
  }
  return [...groups.entries()]
    .filter(([key, group]) => key.length > 0 && group.dateEventIds.length > 1)
    .map(([, group]) => group);
}

export function applyConflictToDrafts(
  drafts: Record<string, string[]>,
  current: { dateEventId: string; contactIds: string[] }[],
) {
  const next = { ...drafts };
  for (const date of current) next[date.dateEventId] = date.contactIds;
  return next;
}
