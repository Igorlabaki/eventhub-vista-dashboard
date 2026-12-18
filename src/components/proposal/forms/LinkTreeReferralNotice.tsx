import { Button } from "@/components/ui/button";

export function LinkTreeReferralNotice({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="space-y-2 rounded-md border p-3">
      <p role="alert">Este link de indicação não está mais disponível.</p>
      <Button type="button" variant="outline" onClick={onContinue}>Continuar sem indicação</Button>
    </div>
  );
}
