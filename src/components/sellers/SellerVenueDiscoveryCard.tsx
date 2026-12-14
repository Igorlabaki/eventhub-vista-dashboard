import { useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Users } from "lucide-react";
import type { MarketVenueProfile } from "@/lib/seller-marketplace";
import { venueCardBrand } from "@/lib/venue-card-brand";

function hexColor(value?: string | null) {
  const color = value?.trim();
  return color && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) ? color : undefined;
}

function luminance(hex: string) {
  const value = hex.slice(1);
  const channels = value.length === 3 ? [...value].map((channel) => channel.repeat(2)) : [value.slice(0, 2), value.slice(2, 4), value.slice(4, 6)];
  const [red, green, blue] = channels.map((channel) => {
    const srgb = Number.parseInt(channel, 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function readableText(background: string, preferredText: string) {
  const surface = luminance(background);
  const text = luminance(preferredText);
  const contrast = (Math.max(surface, text) + 0.05) / (Math.min(surface, text) + 0.05);
  if (contrast >= 4.5) return preferredText;
  return (surface + 0.05) / 0.05 >= 4.5 ? "#000000" : "#ffffff";
}

export function SellerVenueDiscoveryCard({ venue, href }: { venue: MarketVenueProfile; href: string }) {
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const logo = venue.logoUrl?.trim();
  const showLogo = logo && logo !== failedLogo;
  const brand = venueCardBrand({
    primaryColor: hexColor(venue.proposalPrimaryColor),
    secondaryColor: hexColor(venue.proposalSecondaryColor),
    textColor: hexColor(venue.proposalTextColor),
  });
  const header = brand?.card.backgroundColor;
  const details = brand?.inner.backgroundColor;
  const location = [venue.city?.trim(), venue.state?.trim()].filter(Boolean).join(" · ");
  const slogan = venue.slogan?.trim();
  const eventTypes = venue.eventTypes?.trim();

  return (
    <Link to={href} aria-label={`Ver perfil de ${venue.name}`}
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-white hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-eventhub-primary focus-visible:ring-offset-2 motion-safe:transition-shadow">
      <div className="flex min-h-32 flex-col items-center justify-center gap-3 break-words bg-muted/60 px-5 py-6 text-center"
        style={header ? { backgroundColor: header, color: readableText(header, brand?.card.color ?? "#ffffff") } : undefined}>
        <h2 className="max-w-full text-lg font-semibold">
          {showLogo ? <img src={logo} alt={venue.name} className="max-h-16 max-w-full object-contain" onError={() => setFailedLogo(logo)} /> : venue.name}
        </h2>
        {slogan && <p className="whitespace-pre-line text-sm">{slogan}</p>}
      </div>
      <div className="flex flex-1 flex-col gap-3 px-5 py-4 text-sm"
        style={details ? { backgroundColor: details, color: readableText(details, brand?.inner.color ?? "#181818") } : undefined}>
        {location && <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{location}</p>}
        {Boolean(venue.maxGuest) && <p className="flex items-center gap-2"><Users className="h-4 w-4 shrink-0" aria-hidden="true" />Até {venue.maxGuest?.toLocaleString("pt-BR")} convidados</p>}
        {eventTypes && <p className="break-words">{eventTypes}</p>}
      </div>
    </Link>
  );
}
