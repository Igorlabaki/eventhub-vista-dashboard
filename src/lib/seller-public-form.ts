export type SellerPublicDraft = {
  legalName: string;
  name: string;
  whatsapp: string;
  email: string;
  pix: string;
  document: string;
  otherHolder: boolean;
  holderName: string;
};

export type SellerPublicBody = {
  legalName: string;
  name: string;
  whatsapp: string;
  email: string | null;
  pix: string;
  document: string;
  holderName: string | null;
};

export function sellerPublicSignupPath(venueKey: string) {
  return `/venues/${encodeURIComponent(venueKey)}/sellers/public`;
}

export function sellerPublicDraft(input: SellerPublicDraft): { ok: true; body: SellerPublicBody } | { ok: false; message: string } {
  if (!input.legalName.trim() || !input.whatsapp.trim() || !input.pix.trim() || !input.document.trim()) {
    return { ok: false, message: "Preencha nome completo, WhatsApp, chave PIX e CPF ou CNPJ." };
  }
  if (input.otherHolder && !input.holderName.trim()) {
    return { ok: false, message: "Informe o nome do titular da chave." };
  }
  return {
    ok: true,
    body: {
      legalName: input.legalName.trim(),
      name: input.name.trim(),
      whatsapp: input.whatsapp.trim(),
      email: input.email.trim() || null,
      pix: input.pix.trim(),
      document: input.document.trim(),
      holderName: input.otherHolder ? input.holderName.trim() : null,
    },
  };
}
