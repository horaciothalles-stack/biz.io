import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pencil, Trash2, Plus, Check, X } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Category = { id: string; name: string; type: "income" | "expense"; user_id: string };

export function CategoryManager({ type, title }: { type: "income" | "expense"; title: string }) {
  const { userId } = useApp();
  const qc = useQueryClient();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleteCount, setDeleteCount] = useState(0);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("name");
      if (error) throw error;
      return (data ?? []) as Category[];
    },
  });

  const list = categories.filter((c) => c.type === type);

  const refresh = () => qc.invalidateQueries({ queryKey: ["categories"] });

  const add = async () => {
    const name = newName.trim();
    if (!name || !userId) return;
    const { error } = await supabase.from("categories").insert({ user_id: userId, name, type });
    if (error) return toast.error(error.message.includes("duplicate") ? "Categoria já existe" : error.message);
    toast.success("Categoria adicionada");
    setNewName("");
    refresh();
  };

  const saveEdit = async (id: string) => {
    const name = editName.trim();
    if (!name) return;
    const { error } = await supabase.from("categories").update({ name }).eq("id", id);
    if (error) return toast.error(error.message.includes("duplicate") ? "Categoria já existe" : error.message);
    toast.success("Categoria atualizada");
    setEditingId(null);
    refresh();
  };

  const requestDelete = async (cat: Category) => {
    const { count } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("category", cat.name)
      .eq("type", cat.type);
    setDeleteCount(count ?? 0);
    setDeleteTarget(cat);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteCount > 0) {
      toast.error("Não é possível excluir: há lançamentos vinculados");
      setDeleteTarget(null);
      return;
    }
    const { error } = await supabase.from("categories").delete().eq("id", deleteTarget.id);
    if (error) return toast.error(error.message);
    toast.success("Categoria excluída");
    setDeleteTarget(null);
    refresh();
  };

  return (
    <div className="space-y-3">
      <h3 className="font-medium text-sm">{title}</h3>

      <div className="flex gap-2">
        <Input
          placeholder="Nova categoria"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          className="rounded-xl h-10"
        />
        <Button onClick={add} size="icon" className="rounded-xl shrink-0">
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <ul className="space-y-1.5">
        {list.length === 0 && (
          <li className="text-xs text-muted-foreground py-3 text-center">Nenhuma categoria</li>
        )}
        {list.map((c) => (
          <li
            key={c.id}
            className="flex items-center gap-2 rounded-xl border border-border bg-card hover:bg-accent/30 transition-colors px-3 py-2"
          >
            {editingId === c.id ? (
              <>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && saveEdit(c.id)}
                  autoFocus
                  className="rounded-lg h-8 flex-1"
                />
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => saveEdit(c.id)}>
                  <Check className="h-4 w-4 text-success" />
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditingId(null)}>
                  <X className="h-4 w-4 text-muted-foreground" />
                </Button>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm text-foreground truncate">{c.name}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={() => { setEditingId(c.id); setEditName(c.name); }}
                >
                  <Pencil className="h-4 w-4 text-muted-foreground" />
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => requestDelete(c)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteCount > 0
                ? `Esta categoria possui ${deleteCount} lançamento(s) vinculado(s). Exclua ou altere os lançamentos antes de remover a categoria.`
                : "Esta ação não pode ser desfeita."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            {deleteCount === 0 && (
              <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Excluir
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
