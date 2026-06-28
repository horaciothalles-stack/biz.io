import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { Search, Trash2, ArrowUpCircle, ArrowDownCircle, Download } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const Route = createFileRoute("/_app/extrato")({
  component: ExtratoPage,
});

const fmt = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function ExtratoPage() {
  const { userId } = useApp();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterCat, setFilterCat] = useState<string>("all");

  const { data: txs = [], isLoading } = useQuery({
    queryKey: ["transactions", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("name,type").order("name");
      if (error) throw error;
      return (data ?? []) as { name: string; type: "income" | "expense" }[];
    },
  });
  const incomeCats = Array.from(new Set(categories.filter((c) => c.type === "income").map((c) => c.name)));
  const expenseCats = Array.from(new Set(categories.filter((c) => c.type === "expense").map((c) => c.name)));

  const filtered = txs.filter((t) => {
    if (filterType !== "all" && t.type !== filterType) return false;
    if (filterCat !== "all" && t.category !== filterCat) return false;
    if (search && !`${t.description} ${t.category}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const remove = async (id: string) => {
    const { error } = await supabase.from("transactions").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Removido");
    qc.invalidateQueries({ queryKey: ["transactions"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const [reportRange, setReportRange] = useState<"month" | "3months" | "custom">("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const getReportRows = () => {
    const now = new Date();
    let from: Date, to: Date;
    if (reportRange === "month") {
      from = startOfMonth(now); to = endOfMonth(now);
    } else if (reportRange === "3months") {
      from = startOfMonth(subMonths(now, 2)); to = endOfMonth(now);
    } else {
      if (!customFrom || !customTo) { toast.error("Selecione as datas"); return null; }
      from = new Date(customFrom); to = new Date(customTo);
    }
    const fromStr = format(from, "yyyy-MM-dd");
    const toStr = format(to, "yyyy-MM-dd");
    return {
      rows: filtered.filter((t) => t.date >= fromStr && t.date <= toStr),
      from, to,
    };
  };

  const exportCSV = () => {
    const r = getReportRows(); if (!r) return;
    const header = ["Data", "Tipo", "Categoria", "Descrição", "Valor"];
    const lines = r.rows.map((t) => [
      format(new Date(t.date), "dd/MM/yyyy"),
      t.type === "income" ? "Entrada" : "Saída",
      t.category,
      (t.description || "").replace(/"/g, '""'),
      Number(t.amount).toFixed(2),
    ]);
    const csv = [header, ...lines].map((row) => row.map((v) => `"${v}"`).join(";")).join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `bizio-extrato-${format(r.from, "yyyy-MM-dd")}_${format(r.to, "yyyy-MM-dd")}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success("CSV exportado");
  };

  const exportPDF = () => {
    const r = getReportRows(); if (!r) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("biz.io — Relatório de Extrato", 14, 16);
    doc.setFontSize(10);
    doc.text(`Período: ${format(r.from, "dd/MM/yyyy")} a ${format(r.to, "dd/MM/yyyy")}`, 14, 23);
    const income = r.rows.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
    const expense = r.rows.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
    doc.text(`Entradas: ${fmt(income)}   Saídas: ${fmt(expense)}   Saldo: ${fmt(income - expense)}`, 14, 29);
    autoTable(doc, {
      startY: 35,
      head: [["Data", "Tipo", "Categoria", "Descrição", "Valor"]],
      columnStyles: {
        1: { cellWidth: 20 },
        2: { cellWidth: 38 },
      },
      body: r.rows.map((t) => [
        format(new Date(t.date), "dd/MM/yyyy"),
        t.type === "income" ? "Entrada" : "Saída",
        (t.category ?? "").toString().trim() || "—",
        t.description || "—",
        fmt(Number(t.amount)),
      ]),
      headStyles: { fillColor: [242, 73, 12] },
      styles: { fontSize: 9, cellPadding: 3, overflow: "linebreak" },
    });
    doc.save(`bizio-extrato-${format(r.from, "yyyy-MM-dd")}_${format(r.to, "yyyy-MM-dd")}.pdf`);
    toast.success("PDF exportado");
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Extrato</h1>
          <p className="text-sm text-muted-foreground mt-1">Histórico completo de lançamentos</p>
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="rounded-xl h-11 border tracking-wider font-semibold">
              <Download className="h-4 w-4 mr-2" /> GERAR RELATÓRIO
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 rounded-2xl p-4 space-y-3">
            <p className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">Período</p>
            <Select value={reportRange} onValueChange={(v: "month" | "3months" | "custom") => setReportRange(v)}>
              <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="month">Este Mês</SelectItem>
                <SelectItem value="3months">Últimos 3 Meses</SelectItem>
                <SelectItem value="custom">Personalizado</SelectItem>
              </SelectContent>
            </Select>
            {reportRange === "custom" && (
              <div className="grid grid-cols-2 gap-2">
                <Input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="rounded-xl" />
                <Input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="rounded-xl" />
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button onClick={exportPDF} className="rounded-xl bg-bizio-gradient text-white border-0 font-semibold tracking-wider">PDF</Button>
              <Button onClick={exportCSV} variant="outline" className="rounded-xl font-semibold tracking-wider">CSV</Button>
            </div>
          </PopoverContent>
        </Popover>
      </header>

      <Card className="rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-xl h-11 pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-1">Tipo</label>
            <Select value={filterType} onValueChange={(v) => { setFilterType(v); setFilterCat("all"); }}>
              <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="income">Entradas</SelectItem>
                <SelectItem value="expense">Saídas</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-1">Categoria</label>
            <Select value={filterCat} onValueChange={setFilterCat}>
              <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {filterType !== "expense" && incomeCats.length > 0 && (
                  <>
                    <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Entradas</div>
                    {incomeCats.map((c) => <SelectItem key={`i-${c}`} value={c}>{c}</SelectItem>)}
                  </>
                )}
                {filterType !== "income" && expenseCats.length > 0 && (
                  <>
                    <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Saídas</div>
                    {expenseCats.map((c) => <SelectItem key={`e-${c}`} value={c}>{c}</SelectItem>)}
                  </>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      <div className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {!isLoading && filtered.length === 0 && (
          <Card className="rounded-2xl p-10 text-center text-sm text-muted-foreground">
            Nenhum lançamento encontrado.
          </Card>
        )}
        {filtered.map((t) => {
          const inc = t.type === "income";
          return (
            <Card key={t.id} className="rounded-2xl p-4 flex items-center gap-3">
              <div className={`h-10 w-10 rounded-xl grid place-items-center ${inc ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                {inc ? <ArrowUpCircle className="h-5 w-5" /> : <ArrowDownCircle className="h-5 w-5" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{t.description?.trim() || "—"}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {t.category} · {format(new Date(t.date), "dd MMM", { locale: ptBR })}
                </p>
              </div>
              <span className={`font-semibold tabular-nums ${inc ? "text-success" : "text-foreground"}`}>
                {inc ? "+" : "−"} {fmt(Number(t.amount))}
              </span>
              <Button size="icon" variant="ghost" onClick={() => remove(t.id)} className="rounded-xl">
                <Trash2 className="h-4 w-4 text-muted-foreground" />
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
