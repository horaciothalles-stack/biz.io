import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  KIND_CONFIG,
  PAYMENT_LABEL,
  calcTotals,
  fmtDate,
  fmtMoney,
  fmtNumber,
  fmtQty,
  lineTotal,
  paymentStatus,
  pdfFileName,
  type DocItem,
  type DocKind,
  type DocRecord,
} from "@/lib/documents";

export type PdfBusiness = {
  name: string;
  logo_url: string | null;
  theme_color: string | null;
  whatsapp: string | null;
};

const MARGIN = 14;
const PAGE_W = 210;
const PAGE_H = 297;

function hexToRgb(hex: string | null | undefined): [number, number, number] {
  const h = (hex || "#F2490C").replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(full, 16);
  if (Number.isNaN(n) || full.length !== 6) return [242, 73, 12];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

async function loadLogo(
  url: string,
): Promise<{ data: string; format: "PNG" | "JPEG"; ratio: number } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const format = blob.type.includes("png")
      ? "PNG"
      : blob.type.includes("jpeg") || blob.type.includes("jpg")
        ? "JPEG"
        : null;
    if (!format) return null; // webp/svg não são suportados pelo jsPDF
    const data = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
    const ratio = await new Promise<number>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.width / img.height || 1);
      img.onerror = () => resolve(1);
      img.src = data;
    });
    return { data, format, ratio };
  } catch {
    return null;
  }
}

export async function buildDocumentPdf(args: {
  kind: DocKind;
  doc: DocRecord;
  items: DocItem[];
  business: PdfBusiness;
}): Promise<jsPDF> {
  const { kind, doc, items, business } = args;
  const cfg = KIND_CONFIG[kind];
  const brand = hexToRgb(business.theme_color);
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const totals = calcTotals(items, doc.discount);

  // Faixa superior com a cor da marca
  pdf.setFillColor(...brand);
  pdf.rect(0, 0, PAGE_W, 5, "F");

  // Logo + nome do negócio
  let textX = MARGIN;
  const logo = business.logo_url ? await loadLogo(business.logo_url) : null;
  if (logo) {
    const maxW = 28;
    const maxH = 20;
    let w = maxH * logo.ratio;
    let h = maxH;
    if (w > maxW) {
      w = maxW;
      h = maxW / logo.ratio;
    }
    try {
      pdf.addImage(logo.data, logo.format, MARGIN, 12, w, h);
      textX = MARGIN + w + 5;
    } catch {
      /* segue sem logo */
    }
  }
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.setTextColor(30, 30, 30);
  pdf.text(business.name || "Meu Negócio", textX, 20);
  if (business.whatsapp) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(110, 110, 110);
    pdf.text(`WhatsApp: ${business.whatsapp}`, textX, 26);
  }

  // Título e número, alinhados à direita
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(20);
  pdf.setTextColor(...brand);
  pdf.text(cfg.pdfTitle, PAGE_W - MARGIN, 19, { align: "right" });
  pdf.setFontSize(13);
  pdf.setTextColor(30, 30, 30);
  pdf.text(`Nº ${fmtNumber(doc.number)}`, PAGE_W - MARGIN, 26, { align: "right" });

  pdf.setDrawColor(225, 225, 225);
  pdf.line(MARGIN, 36, PAGE_W - MARGIN, 36);

  // Cliente (esquerda) e datas (direita)
  let y = 44;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(140, 140, 140);
  pdf.text("CLIENTE", MARGIN, y);
  pdf.text("DATAS", PAGE_W - MARGIN - 55, y);

  y += 6;
  pdf.setFontSize(11);
  pdf.setTextColor(30, 30, 30);
  pdf.text(doc.client_name || "-", MARGIN, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(90, 90, 90);
  let cy = y + 5;
  if (doc.client_phone) {
    pdf.text(`Telefone: ${doc.client_phone}`, MARGIN, cy);
    cy += 4.5;
  }
  if (doc.client_email) {
    pdf.text(`E-mail: ${doc.client_email}`, MARGIN, cy);
    cy += 4.5;
  }

  const dates: Array<[string, string]> = [["Emissão", fmtDate(doc.issue_date)]];
  if (kind === "quote" && doc.valid_until) dates.push(["Válido até", fmtDate(doc.valid_until)]);
  if (kind === "order" && doc.delivery_date) dates.push(["Entrega", fmtDate(doc.delivery_date)]);
  let dy = y;
  dates.forEach(([label, value]) => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(110, 110, 110);
    pdf.text(`${label}:`, PAGE_W - MARGIN - 55, dy);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(30, 30, 30);
    pdf.text(value, PAGE_W - MARGIN, dy, { align: "right" });
    dy += 5;
  });

  // Itens
  autoTable(pdf, {
    startY: Math.max(cy, dy) + 6,
    margin: { left: MARGIN, right: MARGIN },
    head: [["#", "Descrição", "Qtd", "Valor unit.", "Total"]],
    body: items.map((it, i) => [
      String(i + 1),
      it.description,
      fmtQty(Number(it.quantity)),
      fmtMoney(Number(it.unit_price)),
      fmtMoney(lineTotal(it)),
    ]),
    headStyles: { fillColor: brand, textColor: 255, fontStyle: "bold", fontSize: 9 },
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 3,
      overflow: "linebreak",
      textColor: [40, 40, 40],
    },
    alternateRowStyles: { fillColor: [247, 247, 247] },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      2: { cellWidth: 18, halign: "right" },
      3: { cellWidth: 30, halign: "right" },
      4: { cellWidth: 32, halign: "right" },
    },
    didParseCell: (d) => {
      if (d.section === "head" && [2, 3, 4].includes(d.column.index))
        d.cell.styles.halign = "right";
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let ty: number = ((pdf as any).lastAutoTable?.finalY ?? 120) + 8;

  const ensureSpace = (needed: number) => {
    if (ty + needed > PAGE_H - 25) {
      pdf.addPage();
      ty = 20;
    }
  };

  // Totais
  const rows: Array<[string, string, boolean]> = [["Subtotal", fmtMoney(totals.subtotal), false]];
  if (totals.discount > 0) rows.push(["Desconto", `- ${fmtMoney(totals.discount)}`, false]);
  rows.push(["TOTAL", fmtMoney(totals.total), true]);
  const paid = Number(doc.amount_paid || 0);
  if (kind === "order") {
    rows.push(["Pago", fmtMoney(paid), false]);
    rows.push(["Restante", fmtMoney(Math.max(0, totals.total - paid)), false]);
  }
  ensureSpace(rows.length * 7 + 10);
  const labelX = PAGE_W - MARGIN - 70;
  rows.forEach(([label, value, strong]) => {
    if (strong) {
      pdf.setFillColor(...brand);
      pdf.rect(labelX - 3, ty - 5, 73, 8, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
    } else {
      pdf.setTextColor(70, 70, 70);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9.5);
    }
    pdf.text(label, labelX, ty);
    pdf.text(value, PAGE_W - MARGIN - 1, ty, { align: "right" });
    ty += strong ? 9 : 6.5;
  });

  if (kind === "order") {
    const ps = paymentStatus(totals.total, paid);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(110, 110, 110);
    pdf.text(`Situação: ${PAYMENT_LABEL[ps].label}`, PAGE_W - MARGIN - 1, ty, { align: "right" });
    ty += 6;
  }

  // Observações
  if (doc.notes?.trim()) {
    const lines = pdf.splitTextToSize(doc.notes.trim(), PAGE_W - MARGIN * 2) as string[];
    ensureSpace(lines.length * 4.5 + 12);
    ty += 4;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(140, 140, 140);
    pdf.text("OBSERVAÇÕES", MARGIN, ty);
    ty += 5;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(60, 60, 60);
    pdf.text(lines, MARGIN, ty);
    ty += lines.length * 4.5;
  }

  if (kind === "quote" && doc.valid_until) {
    ensureSpace(14);
    ty += 6;
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(9);
    pdf.setTextColor(110, 110, 110);
    pdf.text(`Orçamento válido até ${fmtDate(doc.valid_until)}.`, MARGIN, ty);
  }

  // Assinaturas
  ensureSpace(30);
  ty += 22;
  pdf.setDrawColor(150, 150, 150);
  pdf.line(MARGIN, ty, MARGIN + 75, ty);
  pdf.line(PAGE_W - MARGIN - 75, ty, PAGE_W - MARGIN, ty);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(120, 120, 120);
  pdf.text(business.name || "Responsável", MARGIN + 37.5, ty + 4, { align: "center" });
  pdf.text(
    kind === "quote" ? "De acordo (cliente)" : "Recebido por (cliente)",
    PAGE_W - MARGIN - 37.5,
    ty + 4,
    { align: "center" },
  );

  // Rodapé em todas as páginas
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(150, 150, 150);
    pdf.text(
      `${cfg.singular} Nº ${fmtNumber(doc.number)} - ${business.name || ""}`,
      MARGIN,
      PAGE_H - 10,
    );
    pdf.text(`Página ${p} de ${pages}`, PAGE_W - MARGIN, PAGE_H - 10, { align: "right" });
  }

  return pdf;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadPdf(
  pdf: jsPDF,
  kind: DocKind,
  doc: Pick<DocRecord, "number" | "client_name">,
) {
  downloadBlob(pdf.output("blob"), pdfFileName(kind, doc));
}

/**
 * Abre o PDF em outra aba já com a janela de impressão.
 * A aba é aberta de forma síncrona (no clique) para o navegador não bloquear o pop-up.
 */
export async function printPdf(
  makePdf: () => Promise<jsPDF>,
  kind: DocKind,
  doc: Pick<DocRecord, "number" | "client_name">,
) {
  const win = window.open("", "_blank");
  const pdf = await makePdf();
  if (win) {
    pdf.autoPrint();
    win.location.href = String(pdf.output("bloburl"));
  } else {
    downloadPdf(pdf, kind, doc);
  }
}

/** Compartilha o PDF pelo menu do celular; no computador, baixa o arquivo. */
export async function sharePdf(
  pdf: jsPDF,
  kind: DocKind,
  doc: Pick<DocRecord, "number" | "client_name">,
  text: string,
): Promise<"shared" | "downloaded" | "cancelled"> {
  const filename = pdfFileName(kind, doc);
  const blob = pdf.output("blob");
  const file = new File([blob], filename, { type: "application/pdf" });
  if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename, text });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
    }
  }
  downloadBlob(blob, filename);
  return "downloaded";
}
