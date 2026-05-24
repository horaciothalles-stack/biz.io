import { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDownCircle, ArrowUpCircle } from "lucide-react";

export function QuickAddSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { userId } = useApp();
  const qc = useQueryClient();
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [productId, setProductId] = useState<string>("free");

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("name");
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

  const filteredCats = categories.filter((c) => c.type === type);
  const filteredProducts = products.filter((p) => p.type === type);
  const lockedByProduct = productId !== "free";
  const selectedProduct = products.find((x) => x.id === productId);
  const priceEditable = !lockedByProduct || (selectedProduct && Number(selectedProduct.price) === 0);

  useEffect(() => {
    if (filteredCats.length && !filteredCats.find((c) => c.name === category)) {
      setCategory(filteredCats[0].name);
    }
  }, [type, filteredCats, category]);

  const applyProduct = (id: string) => {
    setProductId(id);
    if (id === "free") return;
    const p = products.find((x) => x.id === id);
    if (!p) return;
    setType(p.type as "income" | "expense");
    setAmount(Number(p.price) === 0 ? "" : String(p.price).replace(".", ","));
    const catName = categories.find((c) => c.id === p.category_id)?.name;
    if (catName) setCategory(catName);
    if (!description) setDescription(p.name);
  };

  const reset = () => {
    setAmount("");
    setDescription("");
    setType("expense");
    setDate(new Date().toISOString().slice(0, 10));
    setProductId("free");
  };

  const submit = async () => {
    if (!userId) return;
    const value = parseFloat(amount.replace(",", "."));
    if (!value || value <= 0) return toast.error("Informe um valor válido");
    if (!category) return toast.error("Selecione uma categoria");
    setSaving(true);
    const { error } = await supabase.from("transactions").insert({
      user_id: userId,
      amount: value,
      type,
      category,
      date,
      description,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Lançamento registrado");
    qc.invalidateQueries({ queryKey: ["transactions"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    reset();
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl max-h-[92vh] overflow-y-auto sm:max-w-lg sm:mx-auto">
        <SheetHeader>
          <SheetTitle>Lançamento rápido</SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          <div className="space-y-2">
            <Label>Produto ou serviço</Label>
            <Select value={productId} onValueChange={applyProduct}>
              <SelectTrigger className="rounded-xl h-11">
                <SelectValue placeholder="Lançamento livre" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="free">Lançamento livre</SelectItem>
                {products.length === 0 && (
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">
                    Nenhum cadastrado ainda
                  </div>
                )}
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} — {Number(p.price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={lockedByProduct}
              onClick={() => setType("income")}
              className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed ${
                type === "income" ? "border-primary bg-primary/5" : "border-border"
              }`}
            >
              <ArrowUpCircle className={`h-6 w-6 ${type === "income" ? "text-primary" : "text-muted-foreground"}`} />
              <span className="text-sm font-medium">Entrada</span>
            </button>
            <button
              type="button"
              disabled={lockedByProduct}
              onClick={() => setType("expense")}
              className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed ${
                type === "expense" ? "border-primary bg-primary/5" : "border-border"
              }`}
            >
              <ArrowDownCircle className={`h-6 w-6 ${type === "expense" ? "text-primary" : "text-muted-foreground"}`} />
              <span className="text-sm font-medium">Saída</span>
            </button>
          </div>

          <div className="space-y-2">
            <Label>Valor (R$)</Label>
            <Input
              autoFocus
              readOnly={!priceEditable}
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="rounded-xl h-14 text-2xl font-bold tracking-tight"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={category} onValueChange={setCategory} disabled={lockedByProduct || filteredCats.length === 0}>
                <SelectTrigger className="rounded-xl h-11"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {filteredCats.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Data</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl h-11" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Descrição (opcional)</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-xl h-11" />
          </div>

          <Button disabled={saving} onClick={submit} className="w-full h-12 rounded-xl text-base">
            {saving ? "Salvando…" : "Salvar lançamento"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
