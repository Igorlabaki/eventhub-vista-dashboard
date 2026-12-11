export const PROPOSAL_TYPE_OPTIONS = [
  { label: "Evento", value: "EVENT" },
  { label: "Pernoite", value: "OVERNIGHT" },
  { label: "Produção", value: "PRODUCTION" },
  { label: "Permuta", value: "BARTER" },
  { label: "Outro", value: "OTHER" },
];

export const TRAFFIC_SOURCE_OPTIONS = [
  { label: "Instagram", value: "INSTAGRAM" },
  { label: "Google", value: "GOOGLE" },
  { label: "Facebook", value: "FACEBOOK" },
  { label: "Outro", value: "OTHER" },
  { label: "Airbnb", value: "AIRBNB" },
  { label: "TikTok", value: "TIKTOK" },
  { label: "ChatGPT", value: "CHATGPT" },
  { label: "Indicação", value: "FRIEND" },
];

export const PANEL_TRAFFIC_SOURCE_OPTIONS = [
  ...TRAFFIC_SOURCE_OPTIONS,
  { label: "Vendedor", value: "SELLER" },
];

export const LOCKED_REFERRAL_OPTION = { label: "Indicação", value: "SELLER" };

export function trafficSourceLabel(value: string | null | undefined) {
  if (!value) return "-";
  return PANEL_TRAFFIC_SOURCE_OPTIONS.find((option) => option.value === value)?.label ?? value;
} 
