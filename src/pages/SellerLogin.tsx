import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { GoogleLogin, useGoogleOAuth, type CredentialResponse } from "@react-oauth/google";
import { BarChart3, Calendar, ClipboardList, Link2 } from "lucide-react";
import { clearSellerSession, loginSellerGoogle, routeAfterSellerLogin, SELLER_SELECTION_KEY, writeSellerSession } from "@/lib/seller-session";
import { clearSellerAccount, getSellerReturnPath, SellerMarketRequestError, startSellerAccount, storeSellerAccount } from "@/lib/seller-marketplace";
import { SellerLoading, SellerLoadingBar } from "@/components/sellers/seller-loading";
import heroImage from "@/assets/seller-venue-hero.webp";
import heroImageSmall from "@/assets/seller-venue-hero-small.webp";

const DENIED_MESSAGE = "Não foi possível entrar com esta conta.";
const GOOGLE_LOAD_TIMEOUT_MS = 8_000;

const steps = [
  {
    icon: Link2,
    title: "Compartilhe seu link",
    description: "Envie seu link a quem procura um espaço para eventos.",
  },
  {
    icon: ClipboardList,
    title: "Acompanhe os orçamentos",
    description: "Veja quantos pedidos chegaram pelo seu link e quantos foram fechados.",
  },
  {
    icon: BarChart3,
    title: "Consulte suas comissões",
    description: "Confira os valores gerados pelos negócios fechados.",
  },
];

function SellerGoogleAccess() {
  const navigate = useNavigate();
  const location = useLocation();
  const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
  const accessHeading = useRef<HTMLHeadingElement>(null);
  const requestInFlight = useRef(false);
  const [scriptTimedOut, setScriptTimedOut] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState("");
  const googleReady = Boolean(clientId && scriptLoadedSuccessfully);
  const googleUnavailable = !clientId || (!googleReady && scriptTimedOut);

  useEffect(() => {
    if (!clientId || scriptLoadedSuccessfully) return;
    const timer = window.setTimeout(() => setScriptTimedOut(true), GOOGLE_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [clientId, scriptLoadedSuccessfully]);

  useEffect(() => {
    function focusAccess() {
      if (window.location.hash !== "#acesso") return;
      document.getElementById("acesso")?.scrollIntoView({ block: "start" });
      accessHeading.current?.focus({ preventScroll: true });
    }
    focusAccess();
    window.addEventListener("hashchange", focusAccess);
    return () => window.removeEventListener("hashchange", focusAccess);
  }, []);

  async function onGoogle(response: CredentialResponse) {
    if (requestInFlight.current) return;
    const credential = response.credential;
    if (!credential) {
      setMessage(DENIED_MESSAGE);
      return;
    }

    requestInFlight.current = true;
    setVerifying(true);
    setMessage("");
    try {
      const account = await startSellerAccount(credential);
      if (account) {
        clearSellerSession();
        sessionStorage.removeItem(SELLER_SELECTION_KEY);
        storeSellerAccount(account);
        navigate(getSellerReturnPath(location.search), { replace: true });
        return;
      }
      clearSellerAccount();
      const result = await loginSellerGoogle(credential);
      if (result === "denied") {
        setMessage(DENIED_MESSAGE);
        return;
      }

      if ("selection" in result) {
        sessionStorage.setItem(SELLER_SELECTION_KEY, JSON.stringify(result));
      } else {
        writeSellerSession({
          session: result.session,
          expiresAt: result.expiresAt,
          venueId: result.venue.venueId,
          venueName: result.venue.venueName,
        });
      }
      navigate(routeAfterSellerLogin(result));
    } catch (error) {
      setMessage(error instanceof SellerMarketRequestError && error.status === 401 ? DENIED_MESSAGE :
        error instanceof SellerMarketRequestError && error.status === 429 ? error.message : "Não foi possível conectar agora. Tente novamente.");
    } finally {
      requestInFlight.current = false;
      setVerifying(false);
    }
  }

  return (
    <section id="acesso" aria-labelledby="seller-access-title" className="relative mt-7 scroll-mt-6 sm:mt-8">
      <h2 id="seller-access-title" ref={accessHeading} tabIndex={-1} className="sr-only">
        Acessar meu painel
      </h2>
      <div className="flex min-h-10 items-center">
        {googleReady && !verifying && (
          <GoogleLogin
            locale="pt-BR"
            size="large"
            text="signin_with"
            width={256}
            onSuccess={(response) => void onGoogle(response)}
            onError={() => {
              if (!requestInFlight.current) setMessage(DENIED_MESSAGE);
            }}
          />
        )}
        {(verifying || (!googleReady && !googleUnavailable)) && (
          <SellerLoading label={verifying ? "Verificando seu acesso" : "Preparando o login com Google"} className="w-full max-w-64">
            <SellerLoadingBar className="h-10 w-full" />
          </SellerLoading>
        )}
      </div>
      <p className="mt-2.5 text-sm leading-6 text-slate-700">
        Entre com sua conta Google. Se você já vende para um espaço, use o e-mail do seu cadastro.
      </p>
      {(message || googleUnavailable) && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-800">
          {message || "O login com Google está indisponível no momento. Tente novamente mais tarde."}
        </p>
      )}
    </section>
  );
}

export default function SellerLogin() {
  return (
    <div lang="pt-BR" className="min-h-screen bg-white text-eventhub-text">
      <header className="border-b border-indigo-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-8 lg:px-10">
          <div className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-indigo-700">
            <Calendar aria-hidden="true" className="h-7 w-7 stroke-[2.25]" />
            <span>EventHub</span>
          </div>
          <nav aria-label="Navegação do vendedor" className="flex flex-wrap items-center gap-3 sm:gap-6">
            <a href="#como-funciona" className="rounded-md py-2 text-sm font-semibold hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-700">
              Como funciona
            </a>
            <a href="#acesso" className="rounded-lg border border-indigo-400 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-700 sm:px-4">
              Acessar meu painel
            </a>
          </nav>
        </div>
      </header>

      <main>
        <section aria-labelledby="seller-hero-title" className="bg-eventhub-background">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-9 sm:px-8 sm:py-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-12 lg:px-10">
            <div>
              <h1 id="seller-hero-title" className="text-[clamp(2.45rem,5vw,4rem)] font-extrabold leading-[1.06] tracking-[-0.055em]">
                <span className="block">Indique eventos.</span>{" "}
                Acompanhe suas <span className="text-indigo-700">comissões.</span>
              </h1>
              <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-slate-700 sm:text-lg">
                Com a EventHub, você compartilha seu link de indicação, acompanha os pedidos de orçamento e consulta suas comissões em um só lugar.
              </p>
              <SellerGoogleAccess />
            </div>

            <div className="relative">
              <img
                src={heroImage}
                srcSet={`${heroImageSmall} 640w, ${heroImage} 1280w`}
                sizes="(min-width: 1280px) 610px, (min-width: 1024px) 48vw, (min-width: 640px) calc(100vw - 64px), calc(100vw - 40px)"
                width={1280}
                height={853}
                alt=""
                fetchPriority="high"
                className="aspect-[4/3] w-full rounded-[1.35rem] bg-indigo-100 object-cover sm:aspect-[16/10] lg:aspect-[4/3]"
              />
              <div aria-hidden="true" className="absolute bottom-5 left-5 hidden w-56 divide-y divide-indigo-100 rounded-xl bg-white p-3 text-sm font-semibold shadow-lg sm:block">
                <div className="flex items-center gap-3 px-1.5 pb-2.5">
                  <Link2 className="h-5 w-5 text-indigo-700" />
                  Seu link de indicação
                </div>
                <div className="flex items-center gap-3 px-1.5 pt-2.5">
                  <BarChart3 className="h-5 w-5 text-indigo-700" />
                  Comissões
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="como-funciona" aria-labelledby="seller-steps-title" className="mx-auto max-w-7xl scroll-mt-6 px-5 py-10 sm:px-8 lg:px-10">
          <h2 id="seller-steps-title" className="text-3xl font-extrabold tracking-tight sm:text-center sm:text-4xl">
            Como funciona
          </h2>
          <ol className="mt-6 grid list-none gap-5 md:grid-cols-3 md:gap-0" role="list">
            {steps.map(({ icon: Icon, title, description }) => (
              <li key={title} className="border-t border-indigo-100 pt-4 md:border-l md:border-t-0 md:px-5 md:pt-0 md:first:border-l-0 md:first:pl-0 md:last:pr-0 lg:px-8">
                <Icon aria-hidden="true" className="mb-2 h-7 w-7 text-indigo-700" />
                <h3 className="text-lg font-bold tracking-tight lg:text-xl">{title}</h3>
                <p className="mt-1 max-w-[35ch] text-sm leading-relaxed text-slate-700 sm:text-base">{description}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
