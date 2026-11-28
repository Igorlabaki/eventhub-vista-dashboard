export const PRINT_IMAGE_LIMIT_BYTES = 10 * 1024 * 1024;
export const PRINT_IMAGE_LIMIT_PIXELS = 16_000_000;

export const printMessages = {
  tooLarge: "A imagem passa de 10 MB. Escolha uma menor ou preencha o orçamento manualmente.",
  tooManyPixels: "A imagem tem resolução demais para ler aqui. Escolha outra ou preencha o orçamento manualmente.",
  notImage: "Use uma imagem PNG ou JPEG.",
  unreadable: "Não foi possível ler esta imagem. Tente outra ou preencha o orçamento manualmente.",
  empty: "Nenhum texto encontrado. Preencha o orçamento manualmente.",
  idle: "Cole um print nesta área ou selecione uma imagem PNG ou JPEG. A leitura fica neste navegador.",
  reading: "Lendo o print neste navegador.",
} as const;
