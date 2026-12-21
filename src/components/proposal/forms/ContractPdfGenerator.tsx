import { notifyError, notifySuccess } from "@/lib/user-feedback";
import jsPDF from "jspdf";
import extenso from "extenso";
import { format } from "date-fns";
import { wallClockDateTimeBr } from "@/lib/wall-clock-datetime";
import { Venue } from "@/types/venue";
import { Clause, Contract } from "@/types/contract";
import { Proposal } from "@/types/proposal";
import { Attachment } from "@/types/attachment";
import { Owner } from "@/types/owner";
import { resolveOwnerTemplateValue } from "@/lib/owner-template-values";
import { rentalPriceLabel, usesGuestPricing } from "@/lib/rental-pricing";

// Função utilitária para limpar valores monetários formatados
// Arredonda todos os valores para duas casas decimais para evitar problemas de precisão
function cleanCurrencyValue(value: unknown): number {
  let numericValue: number;
  
  if (typeof value === "number") {
    numericValue = value;
  } else if (typeof value === "string") {
    // Remove R$, espaços e converte vírgula para ponto
    // NÃO remove o ponto decimal, apenas formatações monetárias
    const cleanValue = value.replace(/R\$\s*/g, '').replace(/\s/g, '').replace(',', '.');
    numericValue = Number(cleanValue);
    if (isNaN(numericValue)) return 0;
  } else {
    return 0;
  }
  
  // Arredonda para duas casas decimais
  return Math.round(numericValue * 100) / 100;
}

export function generateContractPdf({
  contract,
  owner,
  currentProposal,
  selectedVenue,
  paymentInfo,
  formValues,
  toast,
  onGenerated
}: {
  contract: Contract,
  owner: Owner,
  currentProposal: Proposal,
  selectedVenue: Venue,
  paymentInfo: {
    amount: number,
    dueDate: string,
    paymentMethod: string,
    paymentValue: string,
    signalAmount: string,
    numberPayments: string,
    perPersonPrice: string,
  },
  formValues: Record<string, unknown>,
  toast: (args: { title: string; description: string; variant?: string }) => void,
  onGenerated?: (file: { blob: Blob; filename: string }) => void
}) {
  // Função para converter para número romano
  const toRoman = (num: number) => {
    const roman = [
      '', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
      'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
      'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX'
    ];
    return roman[num] || num;
  };
  // Função para substituir variáveis do template
  function replaceTemplateVars(text: string) {
    // Processa e arredonda todos os valores monetários do paymentInfo
    const processedPaymentInfo = {
      ...paymentInfo,
      amount: cleanCurrencyValue(paymentInfo.amount),
      paymentValue: cleanCurrencyValue(paymentInfo.paymentValue),
      signalAmount: cleanCurrencyValue(paymentInfo.signalAmount),
      perPersonPrice: cleanCurrencyValue(paymentInfo.perPersonPrice),
    };

    const values: Record<string, unknown> = {
      owner: owner,
      client: currentProposal || {},
      venue: selectedVenue || {},
      proposal: currentProposal || {},
      paymentInfo: processedPaymentInfo,
    };  
  
    const categorized = currentProposal.rentalPricing && !usesGuestPricing(currentProposal.rentalPricing);
    const template = categorized && text.includes("{{paymentInfo.perPersonPrice}}")
      ? text.replace(/valor por pessoa/gi, "Valor da locação")
      : text;
    return template.replace(/\{\{(.*?)\}\}/g, (match, p1) => {
      const [obj, prop] = p1.trim().split('.');
      if (obj === "paymentInfo" && prop === "perPersonPrice" && currentProposal.rentalPricing && !usesGuestPricing(currentProposal.rentalPricing)) {
        return rentalPriceLabel(currentProposal.rentalPricing);
      }
      if (obj === "owner") {
        return resolveOwnerTemplateValue(owner, prop) ?? match;
      }
      const value = values[obj] && typeof values[obj] === 'object' && values[obj] !== null && (values[obj] as Record<string, unknown>)[prop] !== undefined ? (values[obj] as Record<string, unknown>)[prop] : undefined;
      if (value !== undefined) {
        if (["totalAmount", "signalAmount", "paymentValue", "perPersonPrice", "amount", "price", "value", "cost", "fee", "discount", "tax", "rate", "totalValue", "totalPrice", "finalAmount", "finalPrice", "pricePerPerson", "pricePerDay", "pricePerPersonDay", "pricePerPersonHour"].includes(prop)) {
          const numericValue = cleanCurrencyValue(value);
          
          const formattedValue = numericValue.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
            minimumFractionDigits: 2,
          });
          const valueExtenso = extenso(numericValue.toFixed(2).replace(".", ","), {
            mode: "currency"
          });
          return `${formattedValue} (${valueExtenso})`;
        }
        if (typeof value === "string" && value.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)) {
          return wallClockDateTimeBr(value);
        }
        return value as string;
      }
      return match;
    });
  }

  try {
    if (!contract) {
      notifyError(undefined, { title: "Erro", fallback: "Contrato não encontrado." });
      return;
    }

    const doc = new jsPDF();
    let y = 20;
    const pageHeight = doc.internal.pageSize.getHeight();
    const bottomPadding = 20;
    const pageWidth = doc.internal.pageSize.getWidth();

    // Título em maiúsculo e negrito, centralizado, mesmo com quebras de linha
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    const contractTitle = (contract.title || contract.name || "CONTRATO").toUpperCase();
    const titleLines = contractTitle.split('\n');
    titleLines.forEach(line => {
      const lineWidth = doc.getTextWidth(line);
      const lineX = (pageWidth - lineWidth) / 2;
      doc.text(line, lineX, y);
      y += 5; // Espaço menor entre linhas do título
    });
    y += 33;
    if (currentProposal.rentalPricing) {
      const rate = currentProposal.rentalPricing;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      const lines = doc.splitTextToSize(`${rate.name} · ${rentalPriceLabel(rate)}`, pageWidth - 30);
      doc.text(lines, 15, y);
      y += lines.length * 5 + 4;
    }

    // Cláusulas
    if (contract.clauses && Array.isArray(contract.clauses)) {
      const sortedClauses = [...contract.clauses].sort(
        (a, b) =>
          (a.position ?? Number.MAX_SAFE_INTEGER) -
          (b.position ?? Number.MAX_SAFE_INTEGER)
      );
      (sortedClauses as Clause[]).forEach((clause: Clause, idx: number) => {
        const romanNum = toRoman(idx + 1);
        // Renderiza o número romano e o título da cláusula em negrito
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        const clauseTitle = clause.title ? `${romanNum} - ${replaceTemplateVars(clause.title)}` : `${romanNum}`;
        const titleLines = doc.splitTextToSize(clauseTitle, 190);
        // Renderiza o texto da cláusula normal
        doc.setFont("helvetica", "normal");
        const textLines = doc.splitTextToSize(replaceTemplateVars(clause.text), 190);
        // Estimar altura do bloco (título + texto + espaçamento padronizado)
        const blockHeight = titleLines.length * 7 + textLines.length * 7 + 15;
        if (y + blockHeight > pageHeight - bottomPadding) {
          doc.addPage();
          y = 20;
        }
        // Renderiza título
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text(titleLines, 10, y);
        y += titleLines.length * 7;
        // Renderiza texto
        doc.setFont("helvetica", "normal");
        doc.text(textLines, 15, y);
        y += textLines.length * 7;
        // Espaçamento padronizado entre cláusulas
        y += 8;
      });
      // Garante padding no fim da última página
      // Removido para evitar espaçamento excessivo
      // if (y < pageHeight - bottomPadding) {
      //   y = pageHeight - bottomPadding;
      // }
    }

    // Bloco de assinaturas ao final do contrato
    y += 20;
    if (y + 60 > pageHeight - bottomPadding) {
      doc.addPage();
      y = 40;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.text("Por estarem acordadas, assinam o presente instrumento.", 10, y);
    y += 10;
    const today = new Date();
    doc.text(`São Paulo, ${format(today, "dd/MM/yyyy")}.`, 10, y);
    y += 30;
    // Linhas de assinatura
    const sigWidth = 60;
    const sigY = y;
    // Locador(a)
    doc.line(20, sigY, 20 + sigWidth, sigY);
    doc.text("Locador(a)", 20 + sigWidth / 2 - doc.getTextWidth("Locador(a)") / 2, sigY + 8);
    // Locatário(a)
    doc.line(pageWidth - 20 - sigWidth, sigY, pageWidth - 20, sigY);
    doc.text("Locatário(a)", pageWidth - 20 - sigWidth / 2 - doc.getTextWidth("Locatário(a)") / 2, sigY + 8);

    // Adicionar anexos (attachments) do selectedVenue, cada um em uma página
    if (selectedVenue && Array.isArray(selectedVenue.attachments)) {
      selectedVenue.attachments.forEach((attachment: Attachment) => {
        doc.addPage();
        let attachY = 40;
        // Título centralizado, maiúsculo, grande
        doc.setFont("helvetica", "bold");
        doc.setFontSize(18);
        const attachTitle = (attachment.title || "ANEXO").toUpperCase();
        const attachTitleWidth = doc.getTextWidth(attachTitle);
        const attachTitleX = (pageWidth - attachTitleWidth) / 2;
        doc.text(attachTitle, attachTitleX, attachY);
        attachY += 20;
        // Texto alinhado à esquerda
        doc.setFont("helvetica", "normal");
        doc.setFontSize(12);
        const attachTextLines = doc.splitTextToSize(attachment.text || "", 170);
        attachTextLines.forEach((line: string) => {
          doc.text(line, 20, attachY);
          attachY += 8;
        });
      });
    }

    // Gerar nome do arquivo baseado no tipo de pessoa
    const fileName = currentProposal?.completeCompanyName 
      ? `Contrato - ${currentProposal.completeCompanyName}.pdf`
      : `Contrato - ${currentProposal?.completeClientName || 'Cliente'}.pdf`;
    
    // Forçar download com nome personalizado
    const pdfBlob = doc.output('blob');
    const pdfUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = pdfUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 30_000);
    
    notifySuccess({ title: "Sucesso!", description: "Contrato gerado para download." });
    onGenerated?.({ blob: pdfBlob, filename: fileName });
  } catch (error) {
    notifyError(error, { title: "Erro", fallback: "Erro ao gerar contrato. Verifique se todos os valores monetários estão corretos." });
  }
}
