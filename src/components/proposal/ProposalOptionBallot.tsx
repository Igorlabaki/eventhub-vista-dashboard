import { ErrorFeedback } from "@/components/ui/error-feedback";
import { CheckCircle2, LoaderCircle, Trophy } from "lucide-react";
import { ProposalEventCard } from "@/components/proposal/ProposalEventCard";
import { ProposalChoiceNotice } from "@/components/proposal/ProposalChoiceNotice";
import { optionMoney } from "@/lib/published-proposal-option";
import type { GuestOptionPoll, OptionPoll } from "@/services/proposal-option-polls.service";

type BallotData = Pick<OptionPoll, "question" | "options" | "showPrices" | "deadline" | "closed"> & Pick<GuestOptionPoll, "result">;
type Voting = {
  activeVote?: string | null;
  pendingOptionId?: string;
  error: string;
  onVote: (id: string) => void;
};

export function ProposalOptionBallot({ poll, venue, voting, confirmedOptionName }: {
  poll: BallotData;
  venue: GuestOptionPoll["venue"];
  voting?: Voting;
  confirmedOptionName?: string;
}) {
  const Heading = voting ? "h1" : "h3";
  const result = poll.closed ? poll.result : undefined;
  const leaders = poll.options.filter((option) => result?.leadingOptionIds.includes(option.id));
  const cardStyle = {
    backgroundColor: venue.proposalSecondaryColor || "#ffffff",
    color: venue.proposalTextColor || "#181818",
  };
  return (
    <div className="px-4 py-8 font-['Manrope',sans-serif] sm:px-6" style={{
      backgroundColor: venue.proposalPrimaryColor || "#111315",
      color: venue.proposalTextColor || "#f7f7f5",
    }}>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-3 text-center">
          {venue.logoUrl && <img className="mx-auto max-h-24 max-w-64 object-contain" alt={venue.name} src={venue.logoUrl} />}
          <Heading className="break-words text-2xl font-bold">{poll.question}</Heading>
          {poll.closed ? <p>Enquete encerrada</p> : poll.deadline && <p>Vote até {new Date(poll.deadline).toLocaleString("pt-BR")}</p>}
          {!poll.closed && <p className="text-sm opacity-80">Clique em um card para votar. Você pode trocar seu voto enquanto a enquete estiver aberta.</p>}
        </header>
        {result && (
          <div role="status" className="flex items-start gap-3 rounded-xl border border-current/20 px-5 py-4" style={cardStyle}>
            <Trophy className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-medium">{leaders.length > 1 ? "Empate na enquete" : leaders.length ? "Opção mais votada" : "Resultado da enquete"}</p>
              <p className="break-words text-lg font-semibold">{leaders.length ? leaders.map((option) => option.name).join(" e ") : "Nenhum voto registrado"}</p>
              {leaders.length > 0 && (
                <p className="text-sm opacity-80">
                  {result.highestCount} {result.highestCount === 1 ? "voto" : "votos"}{leaders.length > 1 ? " por opção" : ""}
                </p>
              )}
            </div>
          </div>
        )}
        {confirmedOptionName && <ProposalChoiceNotice name={confirmedOptionName} cardStyle={cardStyle} />}
        {voting && <p role="status" className="sr-only">
          {voting.pendingOptionId ? "Registrando voto…" : voting.activeVote && `Seu voto: ${poll.options.find((option) => option.id === voting.activeVote)?.name}`}
        </p>}
        {voting?.error && <ErrorFeedback fallback={voting.error} />}
        <div className="space-y-4" role="group" aria-label="Alternativas da votação">
          {poll.options.map((option) => {
            const selected = voting?.activeVote === option.id;
            const saving = voting?.pendingOptionId === option.id;
            return (
              <div key={option.id} className="relative">
                <ProposalEventCard optionSummary optionName={option.name}
                  startDate={option.startDate} endDate={option.endDate} guestNumber={option.guestNumber} cardStyle={cardStyle}>
                  {option.services.length > 0 && <ul className="mt-3 space-y-1 text-sm">
                    {option.services.map((service, index) => <li key={index}>{service.name}
                      {service.courtesyQuantity > 0 && ` · ${service.courtesyQuantity} de cortesia`}</li>)}
                  </ul>}
                  {option.extraHourCourtesyQuantity > 0 && <p className="text-sm">{option.extraHourCourtesyQuantity} h de cortesia na locação</p>}
                  {poll.showPrices && option.totalAmount !== undefined && <p className="mt-3 font-semibold">{optionMoney(option.totalAmount)}</p>}
                  {(selected || saving) && <p className="mt-4 flex items-center gap-2 text-sm font-semibold">
                    {saving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                    {saving ? "Registrando voto…" : "Seu voto"}
                  </p>}
                </ProposalEventCard>
                {selected && <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-xl border-2 border-current/70" style={{ color: cardStyle.color }} />}
                {!poll.closed && <button type="button"
                  aria-label={`Votar em ${option.name}`}
                  aria-pressed={selected}
                  aria-disabled={selected || !!voting?.pendingOptionId}
                  disabled={!voting}
                  className="absolute inset-0 rounded-xl border-2 border-transparent enabled:cursor-pointer enabled:hover:border-current/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 aria-disabled:cursor-default"
                  style={{ color: cardStyle.color, outlineColor: venue.proposalTextColor || "#f7f7f5" }}
                  onClick={() => voting?.onVote(option.id)} />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
