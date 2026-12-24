import { useState } from "react";
import { Link } from "react-router-dom";
import { Building, ChevronsUpDown, House, ArrowLeftRight } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

interface Props {
  venueName: string;
  organizationId?: string;
  organizationName?: string;
  mobile: boolean;
  onNavigate: () => void;
}

export function VenueContext({ venueName, organizationId, organizationName, mobile, onNavigate }: Props) {
  const [open, setOpen] = useState(false);
  function navigate() {
    setOpen(false);
    onNavigate();
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="flex w-full items-center gap-2 rounded-xl border bg-white p-2 text-left shadow-sm hover:bg-indigo-50/60">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
          <House size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold" title={venueName}>{venueName}</span>
          <span className="block truncate text-xs text-gray-600">{organizationName || "Espaço atual"}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-gray-500" />
      </SheetTrigger>
      <SheetContent
        side={mobile ? "bottom" : "left"}
        className={mobile ? "venue-popup rounded-t-2xl" : "venue-popup bottom-auto left-3 top-20 h-auto w-80 rounded-xl"}
        overlayClassName="bg-black/25 motion-reduce:animate-none"
        aria-describedby={undefined}
      >
        <SheetTitle className="break-words pr-7">{venueName}</SheetTitle>
        {organizationId && (
          <Link className="flex items-center gap-3 rounded-lg p-3 hover:bg-indigo-50" onClick={navigate}
            to={`/organization/${organizationId}/venues`}>
            <Building className="size-5 shrink-0 text-indigo-600" />
            <span className="min-w-0 break-words text-sm font-medium">
              Painel da organização
              <span className="block text-xs text-gray-600">{organizationName && organizationName + " · "}Ver e trocar espaços</span>
            </span>
          </Link>
        )}
        <Link to="/dashboard" onClick={navigate} className="flex items-center gap-3 rounded-lg p-3 text-sm font-medium hover:bg-indigo-50">
          <ArrowLeftRight className="size-5 text-indigo-600" /> Trocar organização
        </Link>
      </SheetContent>
    </Sheet>
  );
}
