import {
  BarChart3, Building2, Calendar, ClipboardCheck, ClipboardList,
  Layers, Megaphone, Network, UserRound, UsersRound,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { EventHubMark } from "@/components/EventHubMark";
import venuePhoto from "@/assets/venue-registration-hero.webp";
import venuePhotoSmall from "@/assets/venue-registration-hero-small.webp";
import { useUserStore } from "@/store/userStore";

const resources = [
  { icon: Megaphone, title: "Divulgação", description: "Site, fotos, vídeo e links para compartilhar." },
  { icon: ClipboardCheck, title: "Orçamentos e contratos", description: "Receba pedidos, envie propostas e gere contratos." },
  { icon: Calendar, title: "Agenda e eventos", description: "Controle datas, tarefas e listas de convidados." },
  { icon: UsersRound, title: "Vendedores e parceiros", description: "Gerencie indicações e acompanhe comissões de vendedores." },
  { icon: BarChart3, title: "Preços e relatórios", description: "Configure serviços e preços. Acompanhe despesas e resultados." },
  { icon: Layers, title: "Equipe e organizações", description: "Gerencie vários espaços e defina permissões de acesso." },
];

const steps = [
  { icon: UserRound, title: "Crie sua conta", description: "Entre no painel da EventHub." },
  { icon: Network, title: "Crie sua organização", description: "Reúna seus espaços, cadastre proprietários e gerencie a equipe." },
  { icon: Building2, title: "Cadastre seu espaço", description: "Adicione os dados do local, a capacidade e os preços." },
];

const container = "mx-auto max-w-7xl px-5 sm:px-8 lg:px-10";
const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-700";
const cta = `inline-flex min-h-12 items-center justify-center rounded-lg bg-indigo-700 px-6 py-3 text-center text-base font-semibold text-white hover:bg-indigo-800 ${focus}`;

function EventHubBrand() {
  return <EventHubMark symbolClassName="size-8" wordClassName="text-2xl" />;
}

export default function VenueRegistrationLanding() {
  const isAuthenticated = useUserStore((state) => state.isAuthenticated);
  const registrationTarget = isAuthenticated ? "/dashboard" : "/register";
  const [photoFailed, setPhotoFailed] = useState(false);

  return (
    <div lang="pt-BR" className="min-h-screen bg-white text-eventhub-text">
      <header className="border-b border-indigo-100">
        <div className={`${container} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4`}>
          <EventHubBrand />
          <nav aria-label="Navegação da página" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold sm:gap-x-6">
            <a href="#recursos" className={`rounded-md py-2 hover:text-indigo-700 ${focus}`}>Recursos</a>
            <a href="#como-funciona" className={`rounded-md py-2 hover:text-indigo-700 ${focus}`}>Como funciona</a>
            <Link to="/login" className={`rounded-md py-2 hover:text-indigo-700 ${focus}`}>Entrar</Link>
          </nav>
        </div>
      </header>

      <main>
        <section aria-labelledby="venue-registration-title" className="bg-eventhub-background">
          <div className={`${container} grid items-center gap-8 py-10 sm:py-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12`}>
            <div>
              <h1 id="venue-registration-title" className="max-w-[15ch] text-[clamp(2.4rem,5.1vw,4.25rem)] font-extrabold leading-[1.05] tracking-[-0.055em]">
                Seu espaço para eventos merece <span className="text-indigo-700">ser visto.</span>
              </h1>
              <p className="mt-5 max-w-[40ch] text-base leading-relaxed text-slate-700 sm:text-lg">
                Divulgue sua casa, receba pedidos de orçamento e gerencie seus eventos em um só lugar.
              </p>
              <Link to={registrationTarget} className={`${cta} mt-6`}>Cadastrar meu espaço</Link>
            </div>

            {!photoFailed && (
              <div className="relative aspect-[5/4] overflow-hidden rounded-[1.35rem] bg-indigo-100 sm:aspect-[16/10] lg:aspect-[5/4]">
                <img
                  src={venuePhoto}
                  srcSet={`${venuePhotoSmall} 640w, ${venuePhoto} 1280w`}
                  sizes="(min-width: 1280px) 634px, (min-width: 1024px) 54vw, (min-width: 640px) calc(100vw - 64px), calc(100vw - 40px)"
                  width={1280}
                  height={853}
                  alt="Salão de eventos com mesas montadas e vista para um jardim tropical"
                  fetchPriority="high"
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={() => setPhotoFailed(true)}
                />
                <div aria-hidden="true" className="absolute bottom-5 left-5 hidden items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold shadow-lg sm:flex">
                  <ClipboardList className="h-5 w-5 text-indigo-700" />
                  Novo pedido de orçamento
                </div>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="recursos" className={`${container} py-10 sm:py-12`}>
          <h2 id="recursos" tabIndex={-1} className={`scroll-mt-6 rounded-sm text-3xl font-extrabold tracking-tight sm:text-center sm:text-4xl ${focus}`}>
            Tudo para gerenciar seu espaço
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {resources.map(({ icon: Icon, title, description }) => (
              <li key={title} className="rounded-xl border border-indigo-200 p-5 sm:p-6">
                <Icon aria-hidden="true" className="mb-3 h-7 w-7 text-indigo-700" />
                <h3 className="text-lg font-bold leading-tight tracking-tight sm:text-xl">{title}</h3>
                <p className="mt-2 leading-relaxed text-slate-700">{description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="como-funciona" className="bg-eventhub-background">
          <div className={`${container} py-10 sm:py-12`}>
            <h2 id="como-funciona" tabIndex={-1} className={`scroll-mt-6 rounded-sm text-3xl font-extrabold tracking-tight sm:text-center sm:text-4xl ${focus}`}>
              Como funciona
            </h2>
            <ol className="mt-6 grid gap-6 md:grid-cols-3 md:text-center" role="list">
              {steps.map(({ icon: Icon, title, description }) => (
                <li key={title} className="flex items-start gap-4 md:flex-col md:items-center md:gap-2">
                  <Icon aria-hidden="true" className="h-9 w-9 shrink-0 text-indigo-700" />
                  <div>
                    <h3 className="text-lg font-bold leading-tight tracking-tight sm:text-xl">{title}</h3>
                    <p className="mt-1 max-w-[28ch] leading-relaxed text-slate-700 md:mx-auto">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-7 flex justify-center">
              <Link to={registrationTarget} className={cta}>Cadastrar meu espaço</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-indigo-100 px-5 py-5">
        <div className="flex justify-center"><EventHubBrand /></div>
      </footer>
    </div>
  );
}
