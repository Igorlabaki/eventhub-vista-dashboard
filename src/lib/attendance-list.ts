export type AttendanceFilter = "all" | "confirmed" | "pending";

export function attendanceListId(type: "GUEST" | "WORKER") {
  return type === "GUEST" ? "convidados" : "colaboradores";
}

export function attendanceFilterOf(value: string | undefined): AttendanceFilter {
  if (value === "confirmed" || value === "pending") return value;
  return "all";
}

export function attendanceSummary(persons: { attendance: boolean }[]) {
  const confirmed = persons.filter((person) => person.attendance).length;
  return {
    total: persons.length,
    confirmed,
    pending: persons.length - confirmed,
  };
}

export function attendanceView<T extends { name: string; attendance: boolean }>(
  persons: T[],
  query: string,
  attendance: AttendanceFilter,
) {
  const term = query.trim().toLowerCase();
  return persons.filter((person) => {
    if (attendance === "confirmed" && !person.attendance) return false;
    if (attendance === "pending" && person.attendance) return false;
    if (!term) return true;
    return person.name.toLowerCase().includes(term);
  });
}

export function attendanceCountLabel(count: number) {
  return count === 1 ? "1 pessoa" : `${count} pessoas`;
}
