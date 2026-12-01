// Regras compartilhadas de Orçamentos e Pedidos

export type DocKind = "quote" | "order";

export type DocItem = {
  id?: string;
  description: string;
  quantity: number;
  unit_price: number;
};

export type DocRecord = {
  id: string;
  number: number;
  client_id: string | null;
  client_name: string;
  client_phone: string;
  client_email: string;
  status: string;
  issue_date: string;
  valid_until?: string | null;
  delivery_date?: string | null;
  discount: number;
  total: number;
  amount_paid?: number;
  notes: string;
  quote_id?: string | null;
  created_at: string;
};

export const KIND_CONFIG = {
  quote: {
    table: "quotes",
    itemsTable: "quote_items",
    fk: "quote_id",
    singular: "Orçamento",
    plural: "Orçamentos",
    pdfTitle: "ORÇAMENTO",
    filePrefix: "orcamento",
  },
  order: {
    table: "orders",
    itemsTable: "order_items",
    fk: "order_id",
    singular: "Pedido",
    plural: "Pedidos",
    pdfTitle: "PEDIDO",
    filePrefix: "pedido",
  },
} as const;

type Tone = "muted" | "blue" | "green" | "red" | "amber";

export const TONE_CLASS: Record<Tone, string> = {
  muted: "bg-muted text-muted-foreground",
  blue: "bg-blue-500/15 text-blue-500",
  green: "bg-emerald-500/15 text-emerald-500",
  red: "bg-red-500/15 text-red-500",
  amber: "bg-amber-500/15 text-amber-500",
};

export const STATUS: Record<DocKind, Record<string, { label: string; tone: Tone }>> = {
  quote: {
    draft: { label: "Rascunho", tone: "muted" },
    sent: { label: "Enviado", tone: "blue" },
    approved: { label: "Aprovado", tone: "green" },
    rejected: { label: "Recusado", tone: "red" },
    expired: { label: "Expirado", tone: "amber" },
  },
  order: {
    open: { label: "Aberto", tone: "blue" },
    in_production: { label: "Em produção", tone: "amber" },
    ready: { label: "Pronto", tone: "green" },
    delivered: { label: "Entregue", tone: "muted" },
    cancelled: { label: "Cancelado", tone: "red" },
  },
};

export const STATUS_ORDER: Record<DocKind, string[]> = {
  quote: ["draft", "sent", "approved", "rejected", "expired"],
  order: ["open", "in_production", "ready", "delivered", "cancelled"],
};

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const fmtMoney = (n: number) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** 7 -> "0007" */
export const fmtNumber = (n: number) => String(n).padStart(4, "0");

export const docLabel = (kind: DocKind, n: number) =>
  `${KIND_CONFIG[kind].singular} Nº ${fmtNumber(n)}`;

/** "2026-11-30" -> "30/11/2026" (sem converter fuso) */
export const fmtDate = (d: string | null | undefined) => {
  if (!d) return "";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
};

export const todayISO = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

export const addDaysISO = (iso: string, days: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${dt.getFullYear()}-${mm}-${dd}`;
};

export const fmtQty = (q: number) =>
  Number.isInteger(q) ? String(q) : String(q).replace(".", ",");

export const lineTotal = (it: Pick<DocItem, "quantity" | "unit_price">) =>
  round2(Number(it.quantity || 0) * Number(it.unit_price || 0));

export function calcTotals(items: DocItem[], discount: number) {
  const subtotal = round2(items.reduce((s, it) => s + lineTotal(it), 0));
  const disc = Math.min(Math.max(0, Number(discount) || 0), subtotal);
  return { subtotal, discount: disc, total: round2(subtotal - disc) };
}

export type PaymentStatus = "pending" | "partial" | "paid";

export function paymentStatus(total: number, paid: number): PaymentStatus {
  if (total > 0 && paid >= total) return "paid";
  if (paid > 0) return "partial";
  return "pending";
}

export const PAYMENT_LABEL: Record<PaymentStatus, { label: string; tone: Tone }> = {
  pending: { label: "Pagamento pendente", tone: "amber" },
  partial: { label: "Pago parcialmente", tone: "blue" },
  paid: { label: "Pago", tone: "green" },
};

/** Texto sem acentos/espaços para nome de arquivo */
export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

export const pdfFileName = (kind: DocKind, doc: Pick<DocRecord, "number" | "client_name">) =>
  `${KIND_CONFIG[kind].filePrefix}-${fmtNumber(doc.number)}-${slugify(doc.client_name) || "cliente"}.pdf`;

/** Telefone brasileiro -> dígitos com DDI 55 para o wa.me */
export function waDigits(phone: string) {
  const d = (phone || "").replace(/\D/g, "");
  if (!d) return "";
  return d.length <= 11 ? `55${d}` : d;
}

/** Aceita "1.500,50", "1500,50" ou "1500.50". Retorna NaN se não for número. */
export function parseDecimal(s: string): number {
  const t = String(s ?? "")
    .trim()
    .replace(/\s/g, "");
  if (!t) return NaN;
  const norm = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return Number(norm);
}
