import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CategoryManager } from "@/components/category-manager";
import { Pencil, Trash2, Plus, Check, X, Package, ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_app/produtos")({
  component: ProdutosPage,
});

type Product = {
  id: string;
  user_id: string;
  name: string;
  type: "income" | "expense";
  price: number;
  category_id: string | null;
};

type Category = { id: string; name: string; type: "income" | "expense" };

const fmt = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function TypeSwitcher({
  value,
  onChange,
}: {
  value: "income" | "expense";
  onChange: (v: "income" | "expense") => void;
}) {
  const opts: Array<{ v: "income" | "expense"; label: string }> = [
    { v: "income", label: "Entradas" },
    { v: "expense", label: "Saídas" },
  ];
  return (
    <div className="inline-flex rounded-xl border border-border bg-muted/40 p-1">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`px-4 h-9 rounded-lg text-sm font-semibold transition-colors ${
            value === o.v
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ProdutosPage() {
  const { userId } = useApp();
  const qc = useQueryClient();

  const [name, setName] = useState("");
  const [type, setType] = useState<"income" | "expense">("income");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState<string>("none");
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCat, setEditCat] = useState<string>("none");

  const [delTarget, setDelTarget] = useState<Product | null>(null);

  // Type selector inside each tab (Entradas / Saídas)
  const [productsType, setProductsType] = useState<"income" | "expense">("income");
  const [categoriesType, setCategoriesType] = useState<"income" | "expense">("income");

  // Collapsible lists
  const [showList, setShowList] = useState(false);

  const { data: products = [] } = useQuery({
    queryKey: ["products", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("name");
      if (error) throw error;
      return (data ?? []) as Product[];
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("name");
      if (error) throw error;
      return (data ?? []) as Category[];
    },
  });

  const catsByType = (t: "income" | "expense") => categories.filter((c) => c.type === t);
  const catNameById = (id: string | null) => categories.find((c) => c.id === id)?.name;

  const refresh = () => qc.invalidateQueries({ queryKey: ["products"] });

  const add = async () => {
    if (!userId) return;
    if (!name.trim()) return toast.error("Informe o nome");
    const value = parseFloat(price.replace(",", "."));
    if (isNaN(value) || value < 0) return toast.error("Informe um preço válido");
    setSaving(true);
    const { error } = await supabase.from("products").insert({
      user_id: userId,
      name: name.trim(),
      type,
      price: value,
      category_id: categoryId === "none" ? null : categoryId,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Produto cadastrado");
    setName(""); setPrice(""); setCategoryId("none");
    refresh();
  };

  const startEdit = (p: Product) => {
    setEditingId(p.id);
    setEditName(p.name);
    setEditPrice(String(p.price));
    setEditCat(p.category_id ?? "none");
  };

  const saveEdit = async (p: Product) => {
    const value = parseFloat(editPrice.replace(",", "."));
    if (!editName.trim()) return toast.error("Informe o nome");
    if (isNaN(value) || value < 0) return toast.error("Preço inválido");
    const { error } = await supabase.from("products").update({
      name: editName.trim(),
      price: value,
      category_id: editCat === "none" ? null : editCat,
    }).eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success("Atualizado");
    setEditingId(null);
    refresh();
  };

  const confirmDelete = async () => {
    if (!delTarget) return;
    const { error } = await supabase.from("products").delete().eq("id", delTarget.id);
    if (error) return toast.error(error.message);
    toast.success("Excluído");
    setDelTarget(null);
    refresh();
  };

  const list = (t: "income" | "expense") => products.filter((p) => p.type === t);
  const currentList = list(productsType);
  const currentCatList = categories.filter((c) => c.type === categoriesType);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Produtos e Serviços</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Cadastre aqui o que você vende ou seus custos recorrentes.
          Exemplo: <span className="font-medium text-foreground">Consulta Clínica, R$ 300</span>.
        </p>
      </header>

      <Tabs defaultValue="produtos" className="w-full">
        <TabsList className="rounded-xl w-full md:w-auto">
          <TabsTrigger value="produtos" className="rounded-lg flex-1 md:flex-none">📦 Meus Produtos e Serviços</TabsTrigger>
          <TabsTrigger value="categorias" className="rounded-lg flex-1 md:flex-none">🏷️ Categorias</TabsTrigger>
        </TabsList>

        {/* === PRODUTOS === */}
        <TabsContent value="produtos" className="mt-5 space-y-5">
          <TypeSwitcher value={productsType} onChange={(v) => { setProductsType(v); setType(v); setCategoryId("none"); }} />

          <Card className="rounded-2xl p-5 space-y-4">
            <h2 className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Novo item</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Nome</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Consulta clínica" className="rounded-xl h-11" />
              </div>
              <div className="space-y-1.5">
                <Label>Preço (R$)</Label>
                <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" className="rounded-xl h-11 font-semibold" />
              </div>
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger className="rounded-xl h-11"><SelectValue placeholder="Sem categoria" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem categoria</SelectItem>
                    {catsByType(productsType).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={add} disabled={saving} className="w-full md:w-auto rounded-xl h-11 font-semibold">
              <Plus className="h-4 w-4 mr-1" /> Adicionar {productsType === "income" ? "entrada" : "saída"}
            </Button>
          </Card>

          <Card className="rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-bold">
                  {productsType === "income" ? "Entradas cadastradas" : "Saídas cadastradas"}
                </p>
                <p className="text-sm mt-1">
                  Você possui <span className="font-bold">{currentList.length}</span> {currentList.length === 1 ? "item cadastrado" : "itens cadastrados"}.
                </p>
              </div>
              <Button variant="outline" size="sm" className="rounded-xl shrink-0" onClick={() => setShowList((s) => !s)}>
                {showList ? <><ChevronUp className="h-4 w-4 mr-1" /> Ocultar</> : <><ChevronDown className="h-4 w-4 mr-1" /> Ver lista</>}
              </Button>
            </div>

            {showList && (
              <div className="mt-4 space-y-2">
                {currentList.length === 0 && (
                  <div className="rounded-xl p-6 text-center text-sm text-muted-foreground border border-dashed">
                    <Package className="h-6 w-6 mx-auto mb-2 opacity-50" />
                    Nenhum item cadastrado.
                  </div>
                )}
                {currentList.map((p) => (
                  <div key={p.id} className="rounded-xl border border-border p-3">
                    {editingId === p.id ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="rounded-xl h-10" />
                          <Input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} inputMode="decimal" className="rounded-xl h-10" />
                          <Select value={editCat} onValueChange={setEditCat}>
                            <SelectTrigger className="rounded-xl h-10"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Sem categoria</SelectItem>
                              {catsByType(p.type).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}><X className="h-4 w-4" /></Button>
                          <Button size="sm" onClick={() => saveEdit(p)}><Check className="h-4 w-4 mr-1" />Salvar</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{p.name}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {catNameById(p.category_id) ?? "Sem categoria"}
                          </p>
                        </div>
                        <span className="font-bold tabular-nums">
                          {Number(p.price) === 0 ? "Valor Variável" : fmt(Number(p.price))}
                        </span>
                        <Button size="icon" variant="ghost" className="rounded-xl" onClick={() => startEdit(p)}>
                          <Pencil className="h-4 w-4 text-muted-foreground" />
                        </Button>
                        <Button size="icon" variant="ghost" className="rounded-xl" onClick={() => setDelTarget(p)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* === CATEGORIAS === */}
        <TabsContent value="categorias" className="mt-5 space-y-5">
          <TypeSwitcher value={categoriesType} onChange={setCategoriesType} />

          <Card className="rounded-2xl p-5">
            <p className="text-sm text-muted-foreground mb-4">
              Organize seus lançamentos de {categoriesType === "income" ? "entrada" : "saída"} por categoria.
            </p>
            <CategoryManager
              key={categoriesType}
              type={categoriesType}
              title={categoriesType === "income" ? "Categorias de Entrada" : "Categorias de Saída"}
            />
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!delTarget} onOpenChange={(o) => !o && setDelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{delTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
