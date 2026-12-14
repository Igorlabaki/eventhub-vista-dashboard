import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { consumePortalSecret, takePortalFragment } from "@/lib/partner-portal-fragment";
import { openPartnerSession, PortalProjection, readPartnerPortal } from "@/services/partner-portal.service";
import { SellerBudgetRowsSkeleton, SellerLoading, SellerLoadingBar } from "@/components/sellers/seller-loading";
import { PartnerPortalDenied, PartnerPortalShell, PartnerPortalView } from "@/pages/PartnerPortal";

export default function SellerPortal() {
  const { id = "" } = useParams<{ id: string }>();
  const secretRef = useRef<{ venueKey: string; value: string | null }>();
  const sessionRef = useRef<string>();
  const [projection, setProjection] = useState<PortalProjection | null>(null);
  const [pending, setPending] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const pageRef = useRef(0);

  useEffect(() => {
    let stopped = false;
    sessionRef.current = undefined;
    const page = ++pageRef.current;
    setProjection(null);
    setLoadingMore(false);
    const clear = () => {
      if (stopped) return;
      sessionRef.current = undefined;
      setProjection(null);
      setPending(false);
    };
    if (secretRef.current?.venueKey !== id) {
      secretRef.current = { venueKey: id, value: consumePortalSecret() ?? takePortalFragment(window.location, window.history) };
    }
    const secret = secretRef.current.value;
    if (!id || !secret) {
      clear();
      return;
    }
    setPending(true);
    let expiryTimer: number | undefined;
    const onShow = (event: PageTransitionEvent) => { if (event.persisted) clear(); };
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !sessionRef.current) return;
      const session = sessionRef.current;
      void readPartnerPortal(session, null, fetch, "seller").then((value) => {
        if (stopped || page !== pageRef.current || sessionRef.current !== session) return;
        if (value) setProjection(value);
        else clear();
      }).catch(clear);
    };
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVisible);
    void (async () => {
      try {
        const issued = await openPartnerSession({ venueKey: id, secret, host: window.location.hostname }, fetch, "seller");
        if (stopped) return;
        secretRef.current = { venueKey: id, value: null };
        if (!issued) { clear(); return; }
        sessionRef.current = issued.session;
        expiryTimer = window.setTimeout(clear, Math.max(0, Date.parse(issued.expiresAt) - Date.now()));
        const value = await readPartnerPortal(issued.session, null, fetch, "seller");
        if (stopped || sessionRef.current !== issued.session) return;
        if (!value) { clear(); return; }
        setProjection(value);
        setPending(false);
      } catch {
        clear();
      }
    })();
    return () => {
      stopped = true;
      window.clearTimeout(expiryTimer);
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVisible);
      sessionRef.current = undefined;
      pageRef.current = page + 1;
    };
  }, [id]);

  async function loadNext() {
    const session = sessionRef.current;
    const cursor = projection?.nextCursor;
    const page = pageRef.current;
    if (!session || !cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await readPartnerPortal(session, cursor, fetch, "seller");
      if (page !== pageRef.current || sessionRef.current !== session) return;
      if (!next) {
        sessionRef.current = undefined;
        setProjection(null);
      } else {
        setProjection((current) => current?.nextCursor === cursor
          ? { ...next, items: [...current.items, ...next.items.filter((item) => !current.items.some((old) => old.ref === item.ref))] }
          : current);
      }
    } catch {
      if (page === pageRef.current) {
        sessionRef.current = undefined;
        setProjection(null);
      }
    } finally {
      if (page === pageRef.current) setLoadingMore(false);
    }
  }

  if (pending) return (
    <PartnerPortalShell>
      <main className="mx-auto w-full max-w-md space-y-4 px-4 py-6">
        <SellerLoading label="Buscando dados do portal do vendedor" className="space-y-4">
          <div className="space-y-3 rounded-2xl border bg-white p-5">
            <SellerLoadingBar className="h-6 w-48" />
            <SellerLoadingBar className="h-4 w-32" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <div key={index} className="flex items-center gap-3 rounded-2xl border bg-white p-4">
                <SellerLoadingBar className="h-10 w-10 shrink-0 rounded-xl" />
                <div className="space-y-2">
                  <SellerLoadingBar className="h-4 w-20" />
                  <SellerLoadingBar className="h-5 w-16" />
                </div>
              </div>
            ))}
          </div>
        </SellerLoading>
        <SellerBudgetRowsSkeleton label="Buscando orçamentos" />
      </main>
    </PartnerPortalShell>
  );
  if (!projection) return <PartnerPortalDenied message="Acesso indisponível. Peça um novo link ao espaço." />;
  return <PartnerPortalView
    projection={projection}
    onNext={() => void loadNext()}
    loadingMore={loadingMore}
    loadingMoreFallback={<SellerBudgetRowsSkeleton label="Buscando mais orçamentos" />}
  />;
}
