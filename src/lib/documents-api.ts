import { supabase } from "@/integrations/supabase/client";
import {
  KIND_CONFIG,
  calcTotals,
  docLabel,
  round2,
  todayISO,
  type DocItem,
  type DocKind,
  type DocRecord,
} from "@/lib/documents";

// As tabelas são escolhidas pelo tipo (orçamento/pedido); o tipo estrito fica nas interfaces de documents.ts
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export type DocHeaderInput = {
  client_id: string | null;
  client_name: string;
  client_phone: string;
  client_email: string;
  issue_date: string;
  valid_until?: string | null;
  delivery_date?: string | null;
  discount: number;
  notes: string;
};

export async function listDocuments(kind: DocKind): Promise<DocRecord[]> {
  const { data, error } = await db
    .from(KIND_CONFIG[kind].table)
    .select("*")
    .order("number", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []).map(normalize);
}

function normalize(r: Record<string, unknown>): DocRecord {
  return {
    ...(r as unknown as DocRecord),
    discount: Number(r.discount ?? 0),
    total: Number(r.total ?? 0),
    amount_paid: r.amount_paid === undefined ? undefined : Number(r.amount_paid),
  };
}

export async function fetchItems(kind: DocKind, docId: string): Promise<DocItem[]> {
  const cfg = KIND_CONFIG[kind];
  const { data, error } = await db
    .from(cfg.itemsTable)
    .select("id, description, quantity, unit_price, position")
    .eq(cfg.fk, docId)
    .order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((i: Record<string, unknown>) => ({
    id: String(i.id),
    description: String(i.description),
    quantity: Number(i.quantity),
    unit_price: Number(i.unit_price),
  }));
}

function itemRows(kind: DocKind, userId: string, docId: string, items: DocItem[]) {
  const cfg = KIND_CONFIG[kind];
  return items.map((it, position) => ({
    [cfg.fk]: docId,
    user_id: userId,
    position,
    description: it.description.trim(),
    quantity: it.quantity,
    unit_price: round2(it.unit_price),
  }));
}

/** Cria ou atualiza um documento e seus itens. O número é atribuído pelo banco na criação. */
export async function saveDocument(args: {
  kind: DocKind;
  userId: string;
  id?: string;
  header: DocHeaderInput;
  items: DocItem[];
}): Promise<DocRecord> {
  const { kind, userId, id, header, items } = args;
  const cfg = KIND_CONFIG[kind];
  const totals = calcTotals(items, header.discount);
  const payload: Record<string, unknown> = {
    client_id: header.client_id,
    client_name: header.client_name.trim(),
    client_phone: header.client_phone.trim(),
    client_email: header.client_email.trim(),
    issue_date: header.issue_date,
    discount: totals.discount,
    total: totals.total,
    notes: header.notes.trim(),
  };
  if (kind === "quote") payload.valid_until = header.valid_until || null;
  else payload.delivery_date = header.delivery_date || null;

  if (!id) {
    const { data, error } = await db
      .from(cfg.table)
      .insert({ ...payload, user_id: userId })
      .select("*")
      .single();
    if (error) throw error;
    const { error: itemsError } = await db
      .from(cfg.itemsTable)
      .insert(itemRows(kind, userId, data.id, items));
    if (itemsError) {
      // não deixa um documento vazio (e um número queimado) para trás sem avisar
      await db.from(cfg.table).delete().eq("id", data.id);
      throw itemsError;
    }
    return normalize(data);
  }

  const { data, error } = await db
    .from(cfg.table)
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;

  // Insere os itens novos antes de apagar os antigos: se algo falhar, nada se perde
  const { data: oldItems } = await db.from(cfg.itemsTable).select("id").eq(cfg.fk, id);
  const { error: insertError } = await db
    .from(cfg.itemsTable)
    .insert(itemRows(kind, userId, id, items));
  if (insertError) throw insertError;
  const oldIds = (oldItems ?? []).map((i: { id: string }) => i.id);
  if (oldIds.length) {
    const { error: delError } = await db.from(cfg.itemsTable).delete().in("id", oldIds);
    if (delError) throw delError;
  }
  return normalize(data);
}

export async function setStatus(kind: DocKind, id: string, status: string) {
  const { error } = await db.from(KIND_CONFIG[kind].table).update({ status }).eq("id", id);
  if (error) throw error;
}

export async function deleteDocument(kind: DocKind, id: string) {
  const { error } = await db.from(KIND_CONFIG[kind].table).delete().eq("id", id);
  if (error) throw error;
}

/** Transforma um orçamento em pedido (uma única vez) e marca o orçamento como aprovado. */
export async function convertQuoteToOrder(
  userId: string,
  quote: DocRecord,
): Promise<{ order: DocRecord; alreadyExisted: boolean }> {
  const { data: existing } = await db
    .from("orders")
    .select("*")
    .eq("quote_id", quote.id)
    .maybeSingle();
  if (existing) return { order: normalize(existing), alreadyExisted: true };

  const items = await fetchItems("quote", quote.id);
  if (items.length === 0) throw new Error("O orçamento não tem itens.");

  const { data: order, error } = await db
    .from("orders")
    .insert({
      user_id: userId,
      quote_id: quote.id,
      client_id: quote.client_id,
      client_name: quote.client_name,
      client_phone: quote.client_phone,
      client_email: quote.client_email,
      issue_date: todayISO(),
      discount: quote.discount,
      total: quote.total,
      notes: quote.notes,
    })
    .select("*")
    .single();
  if (error) throw error;

  const { error: itemsError } = await db
    .from("order_items")
    .insert(itemRows("order", userId, order.id, items));
  if (itemsError) {
    await db.from("orders").delete().eq("id", order.id);
    throw itemsError;
  }
  await setStatus("quote", quote.id, "approved");
  return { order: normalize(order), alreadyExisted: false };
}

/** Soma o pagamento ao pedido e lança a entrada no financeiro. */
export async function registerPayment(args: {
  userId: string;
  order: DocRecord;
  amount: number;
  date: string;
  category: string;
}) {
  const { userId, order, amount, date, category } = args;
  const previous = Number(order.amount_paid || 0);
  const next = round2(Math.min(order.total, previous + amount));

  const { error } = await db.from("orders").update({ amount_paid: next }).eq("id", order.id);
  if (error) throw error;

  const { error: txError } = await supabase.from("transactions").insert({
    user_id: userId,
    type: "income",
    amount: amount,
    category,
    date,
    description: `${docLabel("order", order.number)} - ${order.client_name}`,
  });
  if (txError) {
    await db.from("orders").update({ amount_paid: previous }).eq("id", order.id);
    throw txError;
  }
}
