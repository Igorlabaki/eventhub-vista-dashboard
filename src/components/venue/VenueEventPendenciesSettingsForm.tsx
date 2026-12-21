import { useEffect, useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/axios";
import { eventPendencySettingsPath, type EventPendencySettings } from "@/lib/event-pendencies";

const options = [
  ["warnGuests", "Lista de convidados vazia ou incompleta"],
  ["warnWorkers", "Evento sem colaboradores"],
  ["warnSchedule", "Evento sem programação"],
  ["warnContract", "Avisar quando faltar contrato assinado"],
  ["warnPayment", "Avisar quando houver pagamento pendente"],
] as const;

export function VenueEventPendenciesSettingsForm({ venueId }: { venueId: string }) {
  const fieldId = useId();
  const [settings, setSettings] = useState<EventPendencySettings>();
  const [lead, setLead] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadingError, setLoadingError] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [feedback, setFeedback] = useState<{ error: boolean; message: string }>();
  const [saving, setSaving] = useState(false);
  const path = eventPendencySettingsPath(venueId);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingError(false);
    void api.get<{ data: EventPendencySettings }>(path, { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setSettings(data.data);
      setLead(String(data.data.leadDays));
    }).catch(() => { if (!controller.signal.aborted) setLoadingError(true); });
    return () => controller.abort();
  }, [path, loadAttempt]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!settings || saving) return;
    const leadDays = Number(lead);
    if (!/^\d+$/.test(lead.trim()) || !Number.isSafeInteger(leadDays)) {
      setFieldError("Informe um número inteiro de dias a partir de 0.");
      return;
    }
    setFeedback(undefined);
    setFieldError("");
    setSaving(true);
    try {
      const { data } = await api.put<{ data: EventPendencySettings }>(path, { ...settings, leadDays });
      setSettings(data.data);
      setLead(String(data.data.leadDays));
      setFeedback({ error: false, message: "Preferências salvas." });
    } catch {
      setFeedback({ error: true, message: "Não foi possível salvar as preferências. Tente novamente." });
    } finally {
      setSaving(false);
    }
  }

  return <Card>
    <CardHeader><CardTitle>Pendências de eventos</CardTitle></CardHeader>
    <CardContent>
      {loadingError ? <div className="space-y-3">
        <p role="alert">Não foi possível carregar as preferências.</p>
        <Button type="button" variant="outline" onClick={() => setLoadAttempt(attempt => attempt + 1)}>Tentar novamente</Button>
      </div> : !settings ? <p role="status">Carregando preferências…</p> : <form onSubmit={save} noValidate className="space-y-5">
        <fieldset disabled={saving} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor={fieldId}>Antecedência dos avisos</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input id={fieldId} type="number" inputMode="numeric" min={0} step={1} className="w-28" value={lead}
                aria-invalid={!!fieldError} aria-describedby={`${fieldId}-hint${fieldError ? ` ${fieldId}-error` : ""}`}
                onChange={event => { setLead(event.target.value); setFieldError(""); }} />
              <span className="text-sm">dias antes do evento</span>
            </div>
            <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">Com 0, os avisos começam no dia do evento. O prazo também vale para os serviços.</p>
            {fieldError && <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive">{fieldError}</p>}
          </div>
          {options.map(([key, label]) => <div key={key} className="flex items-center justify-between gap-4 border-t pt-4">
            <Label htmlFor={`${fieldId}-${key}`}>{label}</Label>
            <Switch id={`${fieldId}-${key}`} checked={settings[key]} disabled={saving} onCheckedChange={value => setSettings({ ...settings, [key]: value })} />
          </div>)}
        </fieldset>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
          {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{feedback.message}</p>}
          <Button type="submit" disabled={saving}>{saving ? "Salvando…" : "Salvar Alterações"}</Button>
        </div>
      </form>}
    </CardContent>
  </Card>;
}
