const FALLBACK = "Não foi possível alterar o acesso. Atualize a página e tente novamente.";

export type SellerAccessFailure = {
  message: string;
  confirmRotation: boolean;
};

function notice(value: unknown) {
  if (typeof value !== "string") return "";
  const text = value.replace(/\s+/g, " ").trim();
  if (!text || text.length > 200) return "";
  if (/https?:\/\/|#k=|secret|segredo|token/i.test(text)) return "";
  return text;
}

export function sellerAccessFailure(error: unknown): SellerAccessFailure {
  const data = (error as { response?: { data?: { message?: unknown; code?: unknown } } })?.response?.data;
  const message = notice(data?.message);
  const confirmRotation = data?.code === "CONFIRM_ROTATION";
  return {
    message: message || (confirmRotation ? "Confirme a troca do acesso." : FALLBACK),
    confirmRotation,
  };
}
