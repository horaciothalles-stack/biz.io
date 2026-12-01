import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Download,
  FilePlus2,
  Link2,
  MoreHorizontal,
  Pencil,
  Printer,
  Search,
  Send,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DocumentEditor } from "@/components/documents/document-editor";
import { PaymentDialog } from "@/components/documents/payment-dialog";
import { buildDocumentPdf, downloadPdf, printPdf, sharePdf } from "@/lib/document-pdf";
import {
  convertQuoteToOrder,
  deleteDocument,
  fetchItems,
  listDocuments,
  setStatus,
} from "@/lib/documents-api";
import {
  KIND_CONFIG,
  PAYMENT_LABEL,
  STATUS,
  STATUS_ORDER,
  TONE_CLASS,
  docLabel,
  fmtDate,
  fmtMoney,
  fmtNumber,
  paymentStatus,
  round2,
  waDigits,
  type DocItem,
  type DocKind,
  type DocRecord,
} from "@/lib/documents";

type EditorState = { doc: DocRecord | null; items: DocItem[] } | null;

function Badge({ label, tone }: { label: string; tone: keyof typeof TONE_CLASS }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TONE_CLASS[tone]}`}
    >
      {label}
    </span>
  );
}

export function DocumentsPage({ kind }: { kind: DocKind }) {
  const { userId, profile } = useApp();
  const qc = useQueryClient();
  const nav = useNavigate();
  const cfg = KIND_CONFIG[kind];
  const isQuote = kind === "quote";

  const [editor, setEditor] = useState<EditorState>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<DocRecord | null>(null);
  const [delTarget, setDelTarget] = useState<DocRecord | null>(null);

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ["documents", kind, userId],
    enabled: !!userId,
    queryFn: () => listDocuments(kind),
  });

  // Vínculos entre orçamento e pedido, para mostrar a origem/o destino de cada venda
  const { data: orderLinks = [] } = useQuery({
    queryKey: ["document-links", "orders", userId],
    enabled: !!userId && isQuote,
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("id, number, quote_id");
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: quoteLinks = [] } = useQuery({
    queryKey: ["document-links", "quotes", userId],
    enabled: !!userId && !isQuote,
    queryFn: async () => {
      const { data, error } = await supabase.from("quotes").select("id, number");
      if (error) throw error;
      return data ?? [];
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["documents"] });
    qc.invalidateQueries({ queryKey: ["document-links"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    qc.invalidateQueries({ queryKey: ["transactions"] });
  };

  const business = {
    name: profile?.business_name?.trim() || "Meu Negócio",
    logo_url: profile?.logo_url ?? null,
    theme_color: profile?.theme_color ?? null,
    whatsapp: profile?.whatsapp ?? null,
  };

  const makePdf = async (doc: DocRecord) => {
    const items = await fetchItems(kind, doc.id);
    return buildDocumentPdf({ kind, doc, items, business });
  };

  const run = async (doc: DocRecord, fn: () => Promise<void>, errorMsg: string) => {
    setBusyId(doc.id);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error && e.message ? e.message : errorMsg);
    } finally {
      setBusyId(null);
    }
  };

  const onDownload = (doc: DocRecord) =>
    run(
      doc,
      async () => {
        downloadPdf(await makePdf(doc), kind, doc);
        toast.success("PDF gerado");
      },
      "Não foi possível gerar o PDF",
    );

  const onPrint = (doc: DocRecord) =>
    run(doc, () => printPdf(() => makePdf(doc), kind, doc), "Não foi possível abrir a impressão");

  const onShare = (doc: DocRecord) =>
    run(
      doc,
      async () => {
        const pdf = await makePdf(doc);
        const text = `Olá, ${doc.client_name}! Segue o ${docLabel(kind, doc.number)} no valor de ${fmtMoney(doc.total)}. - ${business.name}`;
        const result = await sharePdf(pdf, kind, doc, text);
        if (result === "downloaded") {
          const digits = waDigits(doc.client_phone);
          toast.success("PDF baixado. Anexe o arquivo na conversa com o cliente.", {
            duration: 12000,
            action: digits
              ? {
                  label: "Abrir WhatsApp",
                  onClick: () =>
                    window.open(
                      `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
                      "_blank",
                    ),
                }
              : undefined,
          });
        }
      },
      "Não foi possível compartilhar o PDF",
    );

  const onEdit = (doc: DocRecord) =>
    run(
      doc,
      async () => {
        setEditor({ doc, items: await fetchItems(kind, doc.id) });
      },
      "Não foi possível abrir para edição",
    );

  const onStatus = (doc: DocRecord, status: string) =>
    run(
      doc,
      async () => {
        await setStatus(kind, doc.id, status);
        toast.success(`${docLabel(kind, doc.number)}: ${STATUS[kind][status].label}`);
        refresh();
      },
      "Não foi possível alterar o status",
    );

  const onConvert = (doc: DocRecord) =>
    run(
      doc,
      async () => {
        if (!userId) return;
        const { order, alreadyExisted } = await convertQuoteToOrder(userId, doc);
        refresh();
        toast.success(
          alreadyExisted
            ? `Este orçamento já virou o ${docLabel("order", order.number)}`
            : `${docLabel("order", order.number)} criado a partir do orçamento`,
          {
            action: { label: "Ver pedidos", onClick: () => nav({ to: "/pedidos" }) },
            duration: 8000,
          },
        );
      },
      "Não foi possível converter em pedido",
    );

  const confirmDelete = async () => {
    if (!delTarget) return;
    const target = delTarget;
    setDelTarget(null);
    await run(
      target,
      async () => {
        await deleteDocument(kind, target.id);
        toast.success(`${docLabel(kind, target.number)} excluído`);
        refresh();
      },
      "Não foi possível excluir",
    );
  };

  const orderByQuote = useMemo(() => new Map(orderLinks.map((o) => [o.quote_id, o])), [orderLinks]);
  const quoteById = useMemo(() => new Map(quoteLinks.map((q) => [q.id, q])), [quoteLinks]);

  const filtered = docs.filter((d) => {
    if (statusFilter !== "all" && d.status !== statusFilter) return false;
    if (
      !isQuote &&
      paymentFilter !== "all" &&
      paymentStatus(d.total, Number(d.amount_paid || 0)) !== paymentFilter
    )
      return false;
    const q = search
      .trim()
      .toLowerCase()
      .replace(/^nº?\s*/, "");
    if (q && !`${d.client_name} ${fmtNumber(d.number)} ${d.number}`.toLowerCase().includes(q))
      return false;
    return true;
  });

  const stats = useMemo(() => {
    if (isQuote) {
      const open = docs.filter((d) => d.status === "draft" || d.status === "sent");
      const approved = docs.filter((d) => d.status === "approved");
      return [
        {
          label: "Aguardando resposta",
          value: fmtMoney(open.reduce((s, d) => s + d.total, 0)),
          hint: `${open.length} orçamento(s)`,
        },
        {
          label: "Aprovados",
          value: fmtMoney(approved.reduce((s, d) => s + d.total, 0)),
          hint: `${approved.length} orçamento(s)`,
        },
      ];
    }
    const active = docs.filter((d) => d.status !== "cancelled");
    const receivable = active.reduce(
      (s, d) => s + Math.max(0, d.total - Number(d.amount_paid || 0)),
      0,
    );
    const inProgress = docs.filter((d) => ["open", "in_production", "ready"].includes(d.status));
    return [
      {
        label: "A receber",
        value: fmtMoney(round2(receivable)),
        hint: `${active.filter((d) => d.total - Number(d.amount_paid || 0) > 0.005).length} pedido(s) com saldo`,
      },
      {
        label: "Em andamento",
        value: String(inProgress.length),
        hint: "abertos, em produção ou prontos",
      },
    ];
  }, [docs, isQuote]);

  if (editor) {
    return (
      <DocumentEditor
        kind={kind}
        doc={editor.doc}
        initialItems={editor.items}
        onCancel={() => setEditor(null)}
        onSaved={() => {
          setEditor(null);
          refresh();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">{cfg.plural}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isQuote
              ? "Monte propostas numeradas, envie em PDF e transforme as aprovadas em pedidos."
              : "Acompanhe cada venda: produção, entrega e pagamento, com PDF para o cliente."}
          </p>
        </div>
        <Button
          className="rounded-xl h-11 font-semibold"
          onClick={() => setEditor({ doc: null, items: [] })}
        >
          <FilePlus2 className="h-4 w-4 mr-2" /> Novo {cfg.singular.toLowerCase()}
        </Button>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {stats.map((s) => (
          <Card key={s.label} className="rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
              {s.label}
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{s.value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{s.hint}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por cliente ou número"
            className="rounded-xl h-11 pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="rounded-xl h-11 sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {STATUS_ORDER[kind].map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS[kind][s].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!isQuote && (
          <Select value={paymentFilter} onValueChange={setPaymentFilter}>
            <SelectTrigger className="rounded-xl h-11 sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os pagamentos</SelectItem>
              <SelectItem value="pending">Pendente</SelectItem>
              <SelectItem value="partial">Parcial</SelectItem>
              <SelectItem value="paid">Pago</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : filtered.length === 0 ? (
        <Card className="rounded-2xl p-10 text-center text-sm text-muted-foreground border-dashed">
          {docs.length === 0
            ? `Nenhum ${cfg.singular.toLowerCase()} ainda. Crie o primeiro para começar a numerar suas vendas.`
            : "Nada encontrado com esses filtros."}
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((d) => {
            const st = STATUS[kind][d.status] ?? { label: d.status, tone: "muted" as const };
            const paid = Number(d.amount_paid || 0);
            const ps = paymentStatus(d.total, paid);
            const remaining = round2(Math.max(0, d.total - paid));
            const generatedOrder = isQuote ? orderByQuote.get(d.id) : undefined;
            const originQuote = !isQuote && d.quote_id ? quoteById.get(d.quote_id) : undefined;
            const busy = busyId === d.id;
            const canDelete = isQuote ? d.status !== "approved" : d.status === "cancelled";
            const expired =
              isQuote &&
              d.valid_until &&
              d.status === "sent" &&
              d.valid_until < new Date().toISOString().slice(0, 10);

            return (
              <Card
                key={d.id}
                className={`rounded-2xl p-4 ${busy ? "opacity-60 pointer-events-none" : ""}`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-lg tracking-tight tabular-nums">
                        Nº {fmtNumber(d.number)}
                      </span>
                      <Badge label={st.label} tone={st.tone} />
                      {!isQuote && d.status !== "cancelled" && (
                        <Badge label={PAYMENT_LABEL[ps].label} tone={PAYMENT_LABEL[ps].tone} />
                      )}
                      {expired && <Badge label="Validade vencida" tone="amber" />}
                    </div>
                    <p className="font-medium truncate">{d.client_name}</p>
                    <p className="text-xs text-muted-foreground">
                      Emitido em {fmtDate(d.issue_date)}
                      {isQuote && d.valid_until ? ` · válido até ${fmtDate(d.valid_until)}` : ""}
                      {!isQuote && d.delivery_date ? ` · entrega ${fmtDate(d.delivery_date)}` : ""}
                    </p>
                    {generatedOrder && (
                      <p className="text-xs text-emerald-500 flex items-center gap-1">
                        <Link2 className="h-3 w-3" /> Virou o{" "}
                        {docLabel("order", generatedOrder.number)}
                      </p>
                    )}
                    {originQuote && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Link2 className="h-3 w-3" /> Origem:{" "}
                        {docLabel("quote", originQuote.number)}
                      </p>
                    )}
                  </div>

                  <div className="sm:text-right shrink-0">
                    <p className="text-xl font-bold tabular-nums">{fmtMoney(d.total)}</p>
                    {!isQuote && d.status !== "cancelled" && (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Pago {fmtMoney(paid)} · restante {fmtMoney(remaining)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-border flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => onDownload(d)}
                  >
                    <Download className="h-4 w-4 mr-1.5" /> PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => onPrint(d)}
                  >
                    <Printer className="h-4 w-4 mr-1.5" /> Imprimir
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => onShare(d)}
                  >
                    <Send className="h-4 w-4 mr-1.5" /> Enviar
                  </Button>
                  {isQuote &&
                    !generatedOrder &&
                    d.status !== "rejected" &&
                    d.status !== "expired" && (
                      <Button size="sm" className="rounded-xl" onClick={() => onConvert(d)}>
                        <CheckCircle2 className="h-4 w-4 mr-1.5" /> Converter em pedido
                      </Button>
                    )}
                  {!isQuote && d.status !== "cancelled" && remaining > 0.005 && (
                    <Button size="sm" className="rounded-xl" onClick={() => setPayFor(d)}>
                      <Wallet className="h-4 w-4 mr-1.5" /> Registrar pagamento
                    </Button>
                  )}

                  <div className="ml-auto">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="rounded-xl h-8 w-8"
                          aria-label="Mais ações"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        <DropdownMenuItem onClick={() => onEdit(d)}>
                          <Pencil className="h-4 w-4 mr-2" /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-xs text-muted-foreground">
                          Alterar status
                        </DropdownMenuLabel>
                        {STATUS_ORDER[kind]
                          .filter((s) => s !== d.status)
                          .map((s) => (
                            <DropdownMenuItem key={s} onClick={() => onStatus(d, s)}>
                              {STATUS[kind][s].label}
                            </DropdownMenuItem>
                          ))}
                        <DropdownMenuSeparator />
                        {canDelete ? (
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDelTarget(d)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" /> Excluir
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem disabled>
                            {isQuote ? "Aprovado: não pode excluir" : "Cancele para poder excluir"}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {!isQuote && (
        <PaymentDialog
          order={payFor}
          onClose={() => setPayFor(null)}
          onDone={() => {
            setPayFor(null);
            refresh();
          }}
        />
      )}

      <AlertDialog open={!!delTarget} onOpenChange={(o) => !o && setDelTarget(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir {delTarget ? docLabel(kind, delTarget.number) : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              O número não será reutilizado e ficará um intervalo na sua sequência. Esta ação não
              pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
