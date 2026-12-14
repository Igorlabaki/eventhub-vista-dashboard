import { useState } from "react";
import { Link } from "react-router-dom";
import { venueCardBrand } from "@/lib/venue-card-brand";
import type { SellerSpace } from "@/lib/seller-marketplace";

export function SellerSpaceCard({ space }: { space: SellerSpace }) {
  const [logoFailed, setLogoFailed] = useState(false);
  const brand = venueCardBrand({
    primaryColor: space.proposalPrimaryColor,
    secondaryColor: space.proposalSecondaryColor,
    textColor: space.proposalTextColor,
  });
  const showLogo = Boolean(space.logoUrl) && !logoFailed;
  const slogan = space.slogan?.trim() ?? "";

  return (
    <Link
      to={`/vendedor/${encodeURIComponent(space.venueId)}`}
      aria-label={`Abrir ${space.name}`}
      className={`eventhub-card block rounded-2xl border border-l-4 border-l-eventhub-primary p-5 shadow-sm cursor-pointer transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-eventhub-primary ${brand ? "hover:brightness-95" : "bg-white"}`}
      style={brand?.card}
    >
      {showLogo ? (
        <img
          src={space.logoUrl ?? undefined}
          alt=""
          className="max-h-12 max-w-[160px] object-contain"
          onError={() => setLogoFailed(true)}
        />
      ) : (
        <h2 className="font-semibold">{space.name}</h2>
      )}
      {slogan ? <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{slogan}</p> : null}
    </Link>
  );
}
