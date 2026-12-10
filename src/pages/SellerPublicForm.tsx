import { FormEvent, useEffect, useState } from "react";
import { Calendar } from "lucide-react";
import { useParams } from "react-router-dom";
import { ProposalFooter } from "@/components/proposalFooter";
import { AppLoadingScreen } from "@/components/ui/AppLoadingScreen";
import { Input } from "@/components/ui/input";
import { showSuccessToast } from "@/components/ui/success-toast";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/axios";
import { sellerPublicDraft, sellerPublicSignupPath } from "@/lib/seller-public-form";
import { useVenueStore } from "@/store/venueStore";

export default function SellerPublicForm() {
  const { id } = useParams<{ id: string }>();
  const { selectedVenue, fetchVenueById } = useVenueStore() || {};
  const { toast } = useToast();
  const [ready, setReady] = useState(false);
  const [legalName, setLegalName] = useState("");
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [pix, setPix] = useState("");
  const [document, setDocument] = useState("");
  const [otherHolder, setOtherHolder] = useState(false);
  const [holderName, setHolderName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id || !fetchVenueById) {
      setReady(true);
      return;
    }
    let active = true;
    fetchVenueById(id).catch(() => undefined).finally(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [id, fetchVenueById]);

  if (!id) {
    return <div>Erro: ID do venue não encontrado</div>;
  }

  if (!ready) {
    return <AppLoadingScreen />;
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const draft = sellerPublicDraft({ legalName, name, whatsapp, email, pix, document, otherHolder, holderName });
    if (!draft.ok) {
      setError(draft.message);
      return;
    }
    setSubmitting(true);
    setSuccess(false);
    setError("");
    try {
      await api.post(sellerPublicSignupPath(id), draft.body);
      setSuccess(true);
      setLegalName("");
      setName("");
      setWhatsapp("");
      setEmail("");
      setPix("");
      setDocument("");
      setOtherHolder(false);
      setHolderName("");
      showSuccessToast({
        title: "Cadastro realizado!",
        description: "Obrigado por se cadastrar como vendedor. Em breve entraremos em contato.",
      });
    } catch (caught: unknown) {
      const response = (caught as { response?: { status?: number; data?: { message?: string } } }).response;
      setError(response?.status === 409
        ? "Já existe um cadastro com estes dados."
        : response?.data?.message || "Não foi possível cadastrar. Tente novamente.");
      toast({
        title: "Erro",
        description: response?.status === 409 ? "Já existe um cadastro com estes dados." : response?.data?.message || "Não foi possível cadastrar. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <main className="flex flex-1 flex-col bg-eventhub-background py-14 px-2 md:px-8">
        <div className="flex items-center w-full justify-center mb-10">
          <Calendar className="h-8 w-8 text-eventhub-primary" />
          <span className="ml-2 font-bold text-3xl text-eventhub-primary">EventHub</span>
        </div>
        <div className="max-w-xl mx-auto w-full bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-bold mb-6 text-center text-eventhub-primary">Cadastro de Vendedor</h2>
          <form className="space-y-6" onSubmit={onSubmit}>
            <label className="grid gap-1 text-sm">Nome completo
              <Input autoComplete="name" required maxLength={120} value={legalName} onChange={(event) => setLegalName(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">Nome na lista
              <Input maxLength={120} placeholder="Se vazio, usa o nome completo" value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">WhatsApp
              <Input inputMode="tel" autoComplete="tel" required maxLength={30} value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">E-mail
              <Input type="email" autoComplete="email" maxLength={120} value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">Chave PIX
              <Input required maxLength={77} autoComplete="off" value={pix} onChange={(event) => setPix(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">CPF ou CNPJ
              <Input required maxLength={32} autoComplete="off" value={document} onChange={(event) => setDocument(event.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={otherHolder} onChange={(event) => setOtherHolder(event.target.checked)} /> A chave está em outro nome
            </label>
            {otherHolder && <label className="grid gap-1 text-sm">Nome do titular
              <Input required maxLength={120} autoComplete="off" value={holderName} onChange={(event) => setHolderName(event.target.value)} />
            </label>}
            <button
              type="submit"
              className="w-full bg-eventhub-primary text-white py-2 px-4 rounded hover:bg-eventhub-primary-dark transition disabled:opacity-60"
              disabled={submitting}
            >
              {submitting ? "Cadastrando..." : "Cadastrar"}
            </button>
            {error && <p role="alert" className="text-center text-sm text-red-600">{error}</p>}
            {success && <div className="text-green-600 text-center font-medium mt-2">Cadastro realizado com sucesso!</div>}
          </form>
        </div>
      </main>
      <ProposalFooter selectedVenue={selectedVenue} />
    </div>
  );
}
