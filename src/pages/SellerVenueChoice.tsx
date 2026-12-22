import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { SellerLoading, SellerLoadingBar } from "@/components/sellers/seller-loading";
import {
  chooseSellerVenue,
  SELLER_SELECTION_KEY,
  type SellerVenueChoice,
  writeSellerSession,
} from "@/lib/seller-session";

export default function SellerVenueChoice() {
  const navigate = useNavigate();
  const [venues, setVenues] = useState<SellerVenueChoice[]>([]);
  const [selection, setSelection] = useState("");
  const [message, setMessage] = useState("");
  const [choosing, setChoosing] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem(SELLER_SELECTION_KEY);
    if (!raw) {
      navigate("/vendedor/entrar", { replace: true });
      return;
    }
    try {
      const parsed = JSON.parse(raw) as { selection?: string; venues?: SellerVenueChoice[] };
      if (!parsed.selection || !parsed.venues?.length) {
        navigate("/vendedor/entrar", { replace: true });
        return;
      }
      setSelection(parsed.selection);
      setVenues(parsed.venues);
    } catch {
      navigate("/vendedor/entrar", { replace: true });
    }
  }, [navigate]);

  async function choose(venueId: string) {
    if (choosing) return;
    setChoosing(true);
    setMessage("");
    try {
      const result = await chooseSellerVenue(selection, venueId);
      if (result === "denied") {
        setMessage("Não foi possível entrar com esta conta.");
        return;
      }
      writeSellerSession({
        session: result.session,
        expiresAt: result.expiresAt,
        venueId: result.venue.venueId,
        venueName: result.venue.venueName,
      });
      sessionStorage.removeItem(SELLER_SELECTION_KEY);
      navigate(`/vendedor/${result.venue.venueId}`);
    } catch {
      setMessage("Não foi possível entrar com esta conta.");
    } finally {
      setChoosing(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-4 bg-eventhub-background px-4 py-10">
      <h1 className="text-xl font-semibold">Escolha o espaço</h1>
      {venues.length === 0 || choosing ? (
        <SellerLoading label={choosing ? "Abrindo o espaço" : "Buscando espaços disponíveis"} className="grid gap-4">
          {Array.from({ length: venues.length || 3 }, (_, index) => <SellerLoadingBar key={index} className="h-10 w-full" />)}
        </SellerLoading>
      ) : venues.map((venue) => (
          <Button key={venue.venueId} type="button" onClick={() => void choose(venue.venueId)}>{venue.venueName}</Button>
        ))}
      {message && <ErrorFeedback fallback={message} />}
    </main>
  );
}
