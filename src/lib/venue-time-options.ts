export const EMPTY_VENUE_WINDOW_MESSAGE =
  "O horário da casa não forma uma faixa no mesmo dia. Para mudar o horário, fale com a equipe.";

export function venueTimeOptions(openingHour?: string | null, closingHour?: string | null) {
  const options: string[] = [];
  const opening = openingHour?.trim() ?? "";
  const closing = closingHour?.trim() ?? "";

  if (!opening && !closing) {
    for (let hour = 0; hour <= 23; hour++) {
      const hourStr = hour.toString().padStart(2, "0");
      options.push(`${hourStr}:00`);
      options.push(`${hourStr}:30`);
    }
    return options;
  }

  const openingMinutes = opening
    ? parseInt(opening.split(":")[0], 10) * 60 + parseInt(opening.split(":")[1], 10)
    : 0;
  const closingMinutes = closing
    ? parseInt(closing.split(":")[0], 10) * 60 + parseInt(closing.split(":")[1], 10)
    : 24 * 60;

  for (let hour = 0; hour <= 23; hour++) {
    const hourStr = hour.toString().padStart(2, "0");
    if (hour * 60 >= openingMinutes && hour * 60 <= closingMinutes) options.push(`${hourStr}:00`);
    if (hour * 60 + 30 >= openingMinutes && hour * 60 + 30 <= closingMinutes) options.push(`${hourStr}:30`);
  }

  return options;
}

export function venueWindowLabel(openingHour?: string | null, closingHour?: string | null) {
  const opening = openingHour?.trim() ?? "";
  const closing = closingHour?.trim() ?? "";
  if (!opening || !closing || venueTimeOptions(opening, closing).length === 0) return null;
  return `Horário disponível: ${opening} - ${closing}`;
}

export function withSavedClock(options: string[], saved: string) {
  return options.includes(saved) ? options : [...options, saved];
}
