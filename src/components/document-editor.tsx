import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { saveDocument } from "@/lib/documents-api";
import {
  KIND_CONFIG,
  addDaysISO,
  calcTotals,
  docLabel,
  fmtMoney,
  lineTotal,
  parseDecimal,
  todayISO,
  type DocItem,
  type DocKind,
  type DocRecord,
} from "@/lib/documents";

type Row = { key: string; description: string; quantity: string; unit_price: string };

let seq = 0;
const newKey = () => `row-${++seq}`;
const emptyRow = (): Row => ({ key: newKey(), description: "", quantity: "1", unit_price: "" });

const toRow = (it: DocItem): Row => ({
  key: newKey(),
  description: it.description,
  quantity: String(it.quantity).replace(".", ","),
  unit_price: it.unit_price ? String(it.unit_price).replace(".", ",") : "",
});

const rowToItem = (r: Row): DocItem => ({
  description: r.description,
  quantity: parseDecimal(r.quantity),
  unit_price: parseDecimal(r.unit_price || "0"),
});

export function DocumentEditor({
  kind,
  doc,
  initialItems,
  onCancel,
  onSaved,
}: {
  kind: DocKind;
  doc: DocRecord | null;
  initialItems: DocItem[];
  onCancel: () => void;
  onSaved: (saved: DocRecord) => void;
}) {
  const { userId } = useApp();
  const cfg = KIND_CONFIG[kind];

  const [clientId, setClientId] = useState<string | null>(doc?.client_id ?? null);
  const [clientName, setClientName] = useState(doc?.client_name ?? "");
  const [phone, setPhone] = useState(doc?.client_phone ?? "");
  const [email, setEmail] = useState(doc?.client_email ?? "");
  const [issueDate, setIssueDate] = useState(doc?.issue_date ?? todayISO());
  const [validUntil, setValidUntil] = useState(
    doc ? (doc.valid_until ?? "") : kind === "quote" ? addDaysISO(todayISO(), 15) : "",
  );
  const [deliveryDate, setDeliveryDate] = useState(doc?.delivery_date ?? "");
  const [discount, setDiscount] = useState(
    doc && doc.discount > 0 ? String(doc.discount).replace(".", ",") : "",
  );
  const [notes, setNotes] = useState(doc?.notes ?? "");
  const [rows, setRows] = useState<Row[]>(
    initialItems.length ? initialItems.map(toRow) : [emptyRow()],
  );
  const [saving, setSaving] = useState(false);

  const { data: clients = [] } = useQuery({
    queryKey: ["clients", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id,name,phone,email,whatsapp")
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: products = [] } = useQuery({
    queryKey: ["products", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
  const catalog = products.filter((p) => p.type === "income");

  const onClientName = (value: string) => {
    setClientName(value);
    const match = clients.find((c) => c.name.toLowerCase() === value.trim().toLowerCase());
    if (match) {
      setClientId(match.id);
      if (!phone) setPhone(match.whatsapp || match.phone || "");
      if (!email) setEmail(match.email || "");
    } else {
      setClientId(null);
    }
  };

  const updateRow = (key: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key: string) =>
    setRows((rs) => (rs.length === 1 ? [emptyRow()] : rs.filter((r) => r.key !== key)));

  const addFromCatalog = (productId: string) => {
    const p = catalog.find((x) => x.id === productId);
    if (!p) return;
    const row: Row = {
      key: newKey(),
      description: p.name,
      quantity: "1",
      unit_price: Number(p.price) ? String(p.price).replace(".", ",") : "",
    };
    setRows((rs) => {
      const onlyEmpty = rs.length === 1 && !rs[0].description.trim() && !rs[0].unit_price;
      return onlyEmpty ? [row] : [...rs, row];
    });
  };

  const parsedItems = rows.map(rowToItem);
  const validItems = parsedItems.filter((it) => it.description.trim());
  const discountNum = Number.isNaN(parseDecimal(discount)) ? 0 : parseDecimal(discount);
  const totals = calcTotals(
    validItems.map((it) => ({
      ...it,
      quantity: Number.isFinite(it.quantity) ? it.quantity : 0,
      unit_price: Number.isFinite(it.unit_price) ? it.unit_price : 0,
    })),
    discountNum,
  );

  const submit = async () => {
    if (!userId) return;
    if (!clientName.trim()) return toast.error("Informe o nome do cliente");
    if (validItems.length === 0) return toast.error("Adicione pelo menos um item com descrição");
    for (const it of validItems) {
      if (!Number.isFinite(it.quantity) || it.quantity <= 0)
        return toast.error(`Quantidade inválida em "${it.description}"`);
      if (!Number.isFinite(it.unit_price) || it.unit_price < 0)
        return toast.error(`Valor inválido em "${it.description}"`);
    }
    if (discount && Number.isNaN(parseDecimal(discount))) return toast.error("Desconto inválido");
    if (kind === "quote" && validUntil && validUntil < issueDate)
      return toast.error("A validade não pode ser anterior à emissão");

    setSaving(true);
    try {
      const saved = await saveDocument({
        kind,
        userId,
        id: doc?.id,
        header: {
          client_id: clientId,
          client_name: clientName,
          client_phone: phone,
          client_email: email,
          issue_date: issueDate,
          valid_until: kind === "quote" ? validUntil || null : undefined,
          delivery_date: kind === "order" ? deliveryDate || null : undefined,
          discount: discountNum,
          notes,
        },
        items: validItems,
      });
      toast.success(
        doc
          ? `${docLabel(kind, saved.number)} atualizado`
          : `${docLabel(kind, saved.number)} criado`,
      );
      onSaved(saved);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar");
    } finally {
      setSaving(false);
    }
  };

  const paid = Number(doc?.amount_paid || 0);

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="rounded-xl"
          onClick={onCancel}
          aria-label="Voltar"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            {doc ? docLabel(kind, doc.number) : `Novo ${cfg.singular.toLowerCase()}`}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {doc ? "Edite os dados e salve." : "O número é gerado automaticamente ao salvar."}
          </p>
        </div>
      </header>

      <Card className="rounded-2xl p-5 space-y-4">
        <h2 className="text-xs uppercase tracking-wider text-muted-foreground font-bold">
          Cliente
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1.5 md:col-span-3">
            <Label>Nome *</Label>
            <Input
              list="docs-clients"
              value={clientName}
              onChange={(e) => onClientName(e.target.value)}
              placeholder="Digite ou escolha um cliente cadastrado"
              className="rounded-xl h-11"
            />
            <datalist id="docs-clients">
              {clients.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>
          <div className="space-y-1.5 md:col-span-1">
            <Label>WhatsApp / telefone</Label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              placeholder="(83) 99999-9999"
              className="rounded-xl h-11"
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label>E-mail</Label>
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              className="rounded-xl h-11"
            />
          </div>
        </div>
      </Card>

      <Card className="rounded-2xl p-5 space-y-4">
        <h2 className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Datas</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>Emissão</Label>
            <Input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="rounded-xl h-11"
            />
          </div>
          {kind === "quote" ? (
            <div className="space-y-1.5">
              <Label>Válido até</Label>
              <Input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="rounded-xl h-11"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Entrega prevista</Label>
              <Input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="rounded-xl h-11"
              />
            </div>
          )}
        </div>
      </Card>

      <Card className="rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground font-bold">
            Itens
          </h2>
          {catalog.length > 0 && (
            <Select value="" onValueChange={addFromCatalog}>
              <SelectTrigger className="rounded-xl h-9 w-full sm:w-64">
                <SelectValue placeholder="Adicionar do catálogo…" />
              </SelectTrigger>
              <SelectContent>
                {catalog.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} {Number(p.price) ? `· ${fmtMoney(Number(p.price))}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="hidden md:grid grid-cols-12 gap-2 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold px-1">
          <span className="col-span-5">Descrição</span>
          <span className="col-span-2">Qtd</span>
          <span className="col-span-2">Valor unit.</span>
          <span className="col-span-2 text-right">Total</span>
        </div>

        <div className="space-y-3">
          {rows.map((r) => {
            const it = rowToItem(r);
            const lt =
              Number.isFinite(it.quantity) && Number.isFinite(it.unit_price) ? lineTotal(it) : 0;
            return (
              <div
                key={r.key}
                className="grid grid-cols-12 gap-2 items-center rounded-xl border border-border p-2 md:border-0 md:p-0"
              >
                <Input
                  className="col-span-12 md:col-span-5 rounded-xl h-10"
                  placeholder="Descrição do item"
                  value={r.description}
                  onChange={(e) => updateRow(r.key, { description: e.target.value })}
                />
                <Input
                  className="col-span-4 md:col-span-2 rounded-xl h-10"
                  inputMode="decimal"
                  placeholder="Qtd"
                  aria-label="Quantidade"
                  value={r.quantity}
                  onChange={(e) => updateRow(r.key, { quantity: e.target.value })}
                />
                <Input
                  className="col-span-4 md:col-span-2 rounded-xl h-10"
                  inputMode="decimal"
                  placeholder="0,00"
                  aria-label="Valor unitário"
                  value={r.unit_price}
                  onChange={(e) => updateRow(r.key, { unit_price: e.target.value })}
                />
                <span className="col-span-3 md:col-span-2 text-right text-sm font-semibold tabular-nums">
                  {fmtMoney(lt)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="col-span-1 h-9 w-9 rounded-xl text-muted-foreground hover:text-destructive"
                  onClick={() => removeRow(r.key)}
                  aria-label="Remover item"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          onClick={() => setRows((rs) => [...rs, emptyRow()])}
        >
          <Plus className="h-4 w-4 mr-1" /> Adicionar item
        </Button>
      </Card>

      <Card className="rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Desconto (R$)</Label>
            <Input
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              className="rounded-xl h-11"
            />
          </div>
          <div className="rounded-xl bg-muted/50 p-4 space-y-1 text-sm tabular-nums">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{fmtMoney(totals.subtotal)}</span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Desconto</span>
                <span>- {fmtMoney(totals.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold pt-1 border-t border-border">
              <span>Total</span>
              <span>{fmtMoney(totals.total)}</span>
            </div>
            {kind === "order" && doc && (
              <>
                <div className="flex justify-between text-muted-foreground pt-1">
                  <span>Pago</span>
                  <span>{fmtMoney(paid)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Restante</span>
                  <span>{fmtMoney(Math.max(0, totals.total - paid))}</span>
                </div>
              </>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Observações (aparecem no PDF)</Label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder={
              kind === "quote"
                ? "Prazo de entrega, forma de pagamento, condições…"
                : "Detalhes de produção, entrega, pagamento…"
            }
            className="rounded-xl"
          />
        </div>
      </Card>

      <div className="flex gap-3 justify-end">
        <Button variant="outline" className="rounded-xl h-11" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button className="rounded-xl h-11 px-8 font-semibold" onClick={submit} disabled={saving}>
          {saving ? "Salvando…" : doc ? "Salvar alterações" : `Criar ${cfg.singular.toLowerCase()}`}
        </Button>
      </div>
    </div>
  );
}
