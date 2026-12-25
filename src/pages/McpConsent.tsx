import { useEffect, useState } from "react";
import axios from "axios";

type Preview = {
  clientId: string;
  resource: string;
  expiresAt: number;
  venues: { id: string; name: string }[];
  scopes: string[];
};
const labels: Record<string, string> = {
  "context:read": "Dados do espaço",
  "commercial:read": "Análises comerciais",
  "pricing:read": "Preços e simulações",
  "agenda:read": "Agenda e ocupação",
  "finance:read": "Recebimentos e saldos",
  "records:read": "Amostras de propostas",
};
export default function McpConsent() {
  const [[ticket, proof]] = useState(() => window.location.hash.slice(1).split("."));
  const [api] = useState(() => axios.create({baseURL:import.meta.env.VITE_API_URL,
    headers:{Authorization:"Bearer " + proof}}));
  const [flowState] = useState(() => new URLSearchParams(window.location.search).get("state"));
  const [preview, setPreview] = useState<Preview>();
  const [venueId, select] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    if (!flowState || !/^[a-f0-9]{64}$/.test(proof || "") || !/^[a-zA-Z0-9_-]{32,128}$/.test(ticket)) {
      setMessage("Solicitação inválida. Reinicie a conexão no aplicativo de origem.");
      return;
    }
    window.history.replaceState(window.history.state, "", window.location.pathname);
    api
      .post<Preview>("/mcp/consent", { ticket, action: "preview" }, { signal: controller.signal })
      .then((r) => {
        if (!controller.signal.aborted) setPreview(r.data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setMessage("Reinicie a conexão no ChatGPT. O pedido pode ter expirado.");
      });
    return () => controller.abort();
  }, [ticket]);
  async function confirm(action: "allow" | "cancel" | "revoke") {
    if (busy || (action === "allow" && !venueId)) return;
    setBusy(true);
    try {
      await api.post("/mcp/consent", { ticket, action, venueId: venueId || undefined });
      if (flowState) {
        const resume = new URL("https://dev-e8ljaawcdp5pd2ak.us.auth0.com/continue");
        resume.searchParams.set("state", flowState);
        window.location.replace(resume.href);
        return;
      }
      setMessage(
        {
          allow: "Autorização registrada. Volte ao aplicativo para concluir a conexão.",
          cancel: "Solicitação cancelada.",
          revoke: "Acesso do aplicativo bloqueado no EventHub.",
        }[action],
      );
    } catch {
      setMessage("Não foi possível confirmar o pedido. Confira a conexão antes de tentar novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-screen bg-muted flex items-center justify-center p-4">
      <section className="rounded-2xl max-w-lg w-full border bg-card shadow-sm p-6 space-y-5 break-words">
        <span className="text-sm font-medium text-primary">EventHub · Conexões</span>
        <h1 className="text-xl font-semibold">Autorizar consultas pelo ChatGPT</h1>
        {message ? (
          <p role="status">{message}</p>
        ) : !preview ? (
          <p>Verificando solicitação…</p>
        ) : (
          <>
            <p>
              O aplicativo <strong>{preview.clientId}</strong> poderá consultar dados para análise e
              atendimento até {new Date(preview.expiresAt * 1000).toLocaleString("pt-BR")}.
            </p>
            <small>{preview.resource}</small>
            <ul className="list-disc pl-5">
              {preview.scopes.map((scope) => (
                <li key={scope}>{labels[scope] || scope}</li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">
              A autorização substitui a conexão anterior deste aplicativo. As consultas respeitam suas
              permissões. O chat não pode salvar orçamentos ou fazer reservas.
            </p>
            <label className="block">
              Espaço
              <select
                className="mt-2 block w-full rounded-lg border bg-background p-3"
                value={venueId}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">Selecione um espaço</option>
                {preview.venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            {!preview.venues.length && <p>Você não possui acesso MCP em nenhum espaço.</p>}
            <div className="flex gap-3 flex-wrap">
              <button
                disabled={busy || !venueId}
                className="rounded-lg px-4 py-3 bg-primary text-primary-foreground disabled:opacity-50"
                onClick={() => confirm("allow")}
              >
                Autorizar leitura
              </button>
              <button disabled={busy} onClick={() => confirm("cancel")}>
                Cancelar
              </button>
            </div>
            <button disabled={busy} className="text-destructive text-sm" onClick={() => confirm("revoke")}>
              Revogar conexão existente
            </button>
          </>
        )}
      </section>
    </main>
  );
}
