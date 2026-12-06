import type { CSSProperties } from "react";
import { CircleCheck } from "lucide-react";

export function ProposalChoiceNotice({ name, cardStyle }: { name: string; cardStyle?: CSSProperties }) {
  return (
    <div role="status" className="flex w-full items-start gap-3 rounded-xl border border-current/20 px-5 py-4 text-left" style={cardStyle}>
      <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-medium">Opção confirmada</p>
        <p className="break-words text-lg font-semibold">{name}</p>
      </div>
    </div>
  );
}
