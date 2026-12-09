import type { NotificationDateAvailability } from "@/types/notification";

export function NotificationDateTag({ availability }: { availability?: NotificationDateAvailability | null }) {
  if (availability !== "available" && availability !== "occupied") return null;
  const occupied = availability === "occupied";
  return (
    <span
      role="status"
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${occupied ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}
    >
      {occupied ? "Ocupado" : "Disponível"}
    </span>
  );
}
