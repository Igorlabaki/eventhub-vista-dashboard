import { useEffect, useState } from "react";
import type { ProposalPriceDecision } from "@/types/proposal";

type Prices = Omit<ProposalPriceDecision, "action">;
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type Answer = { key: string; action: ProposalPriceDecision["action"] };

export function resolvePriceDecision(key: string | null, prices: Prices | null, answer?: Answer): ProposalPriceDecision | undefined {
  if (!prices || !key) return undefined;
  if (prices.savedCents === prices.proposedCents) return { ...prices, action: "apply" };
  return answer?.key === key ? { ...prices, action: answer.action } : undefined;
}

export function usePriceConfirmation(id: string | undefined, prices: Prices | null) {
  const key = prices ? JSON.stringify([id, prices.savedCents, prices.proposedCents, prices.manual]) : null;
  const [answer, setAnswer] = useState<Answer>();
  useEffect(() => {
    setAnswer(previous => previous?.key === key ? previous : undefined);
  }, [key]);

  const decision = resolvePriceDecision(key, prices, answer);
  if (!prices || !key || prices.savedCents === prices.proposedCents) {
    return { pending: false, decision, prompt: null };
  }
  const prompt = (
    <fieldset className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <legend className="sr-only">Escolha o preço da proposta</legend>
      <p className="mb-1 font-semibold">O valor da proposta mudou. Qual preço deseja salvar?</p>
      {(["keep", "apply"] as const).map(option => (
        <label key={option} className="flex cursor-pointer items-center gap-2 py-2">
          <input type="radio" name="proposalPrice" required checked={decision?.action === option}
            className="h-4 w-4 shrink-0 accent-violet-600"
            onChange={() => setAnswer({ key, action: option })} />
          <span>{option === "keep" ? "Manter valor atual" : prices.manual ? "Aplicar valor informado" : "Aplicar novo valor"} —{" "}
            <strong>{brl(option === "keep" ? prices.savedCents : prices.proposedCents)}</strong>
          </span>
        </label>
      ))}
      <p className="text-xs">Manter o valor atual preserva o desconto salvo. As demais alterações serão salvas nas duas opções.</p>
    </fieldset>
  );
  return { pending: !decision, decision, prompt };
}
