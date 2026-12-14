import type { SellerInput } from "@/services/sellers.service";

export type SellerDraft = {
  name: string;
  legalName: string;
  whatsapp: string;
  email: string;
  pix: string;
  document: string;
  otherHolder: boolean;
  holderName: string;
  linkPartner: boolean;
  contactId: string;
  rate: string;
  active: boolean;
};

export type SellerDraftResult = { ok: true; payload: SellerInput } | { ok: false; message: string };

export function sellerDraft(input: SellerDraft): SellerDraftResult {
  if (input.linkPartner && !input.contactId) {
    return { ok: false, message: "Selecione o parceiro, se houver vínculo." };
  }
  if (!input.legalName.trim() || !input.whatsapp.trim() || !input.pix.trim() || !input.document.trim()) {
    return { ok: false, message: "Preencha nome completo, WhatsApp, chave PIX e CPF ou CNPJ." };
  }
  if (input.otherHolder && !input.holderName.trim()) {
    return { ok: false, message: "Informe o nome do titular da chave." };
  }
  if (input.rate && !/^\d{1,3}(?:[.,]\d{1,2})?$/.test(input.rate.trim())) {
    return { ok: false, message: "Informe um percentual com até duas casas decimais." };
  }
  const rateBps = input.rate.trim() ? Math.round(Number(input.rate.trim().replace(",", ".")) * 100) : null;
  if ((input.active && rateBps === null) || (rateBps !== null && rateBps > 10000)) {
    return { ok: false, message: "Defina uma comissão de 0% a 100% para ativar o vendedor." };
  }
  if (input.active && !input.email.trim()) {
    return { ok: false, message: "Informe o e-mail para ativar o vendedor." };
  }
  return {
    ok: true,
    payload: {
      name: input.name.trim(),
      legalName: input.legalName.trim(),
      whatsapp: input.whatsapp.trim(),
      email: input.email.trim() || null,
      pix: input.pix.trim(),
      document: input.document.trim(),
      holderName: input.otherHolder ? input.holderName.trim() : null,
      partnerContactId: input.linkPartner ? input.contactId : null,
      rateBps,
      enabled: input.active,
    },
  };
}
