import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Users, Plus, Phone, Mail, CalendarDays, Trash2, X, Download } from "lucide-react";

export const Route = createFileRoute("/_app/clientes")({
  component: ClientesPage,
});

interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  whatsapp: string;
  last_appointment: string | null;
  created_at: string;
}

function escapeCsv(value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function exportToCsv(clients: Client[], businessName: string) {
  const headers = ["Nome", "Telefone", "WhatsApp", "Email", "Último atendimento", "Cadastrado em"];
  const rows = clients.map(c => [
    escapeCsv(c.name),
    escapeCsv(c.phone),
    escapeCsv(c.whatsapp),
    escapeCsv(c.email),
    escapeCsv(c.last_appointment
      ? new Date(c.last_appointment + "T12:00:00").toLocaleDateString("pt-BR")
      : ""),
    escapeCsv(new Date(c.created_at).toLocaleDateString("pt-BR")),
  ]);

  const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug = businessName.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
  link.href = url;
  link.download = `clientes-${slug}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function ClientesPage() {
  const { userId, profile } = useApp();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", whatsapp: "" });

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Client[];
    },
  });

  const filtered = clients.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    (c.phone || "").includes(search) ||
    (c.email || "").toLowerCase().includes(search.toLowerCase()) ||
    (c.whatsapp || "").includes(search)
  );

  const save = async () => {
    if (!userId || !form.name.trim()) return toast.error("Informe o nome do cliente");
    setSaving(true);
    const { error } = await supabase.from("clients").insert({
      user_id: userId,
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      whatsapp: form.whatsapp.trim(),
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Cliente cadastrado!");
    setForm({ name: "", phone: "", email: "", whatsapp: "" });
    setShowForm(false);
    qc.invalidateQueries({ queryKey: ["clients"] });
  };

  const remove = async (id: string) => {
    if (!confirm("Remover este cliente?")) return;
    await supabase.from("clients").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["clients"] });
    toast.success("Cliente removido");
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Clientes</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {clients.length} cliente{clients.length !== 1 ? "s" : ""} cadastrado{clients.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {clients.length > 0 && (
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => {
                exportToCsv(clients, profile?.business_name || "meus-clientes");
                toast.success("CSV exportado!");
              }}
            >
              <Download className="h-4 w-4 mr-2" /> Exportar CSV
            </Button>
          )}
          <Button
            onClick={() => setShowForm(true)}
            className="rounded-xl bg-bizio-gradient text-white border-0 hover:opacity-90"
          >
            <Plus className="h-4 w-4 mr-1" /> Novo cliente
          </Button>
        </div>
      </header>

      {/* Formulário novo cliente */}
      {showForm && (
        <Card className="rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Novo cliente</h3>
            <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Maria Silva" className="rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label>Telefone</Label>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="(83) 99999-9999" className="rounded-xl" inputMode="tel" />
            </div>
            <div className="space-y-1.5">
              <Label>WhatsApp</Label>
              <Input value={form.whatsapp} onChange={e => setForm(f => ({ ...f, whatsapp: e.target.value }))} placeholder="5583999999999" className="rounded-xl" inputMode="tel" />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="maria@email.com" className="rounded-xl" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" className="rounded-xl" onClick={() => setShowForm(false)}>Cancelar</Button>
            <Button disabled={saving} onClick={save} className="rounded-xl bg-bizio-gradient text-white border-0 hover:opacity-90">
              {saving ? "Salvando…" : "Salvar cliente"}
            </Button>
          </div>
        </Card>
      )}

      {/* Busca */}
      <Input
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Buscar por nome, telefone, WhatsApp ou email…"
        className="rounded-xl"
      />

      {/* Lista */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground text-center py-8">Carregando…</p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Users className="h-8 w-8 mx-auto mb-3 opacity-30" />
          <p className="text-sm">{search ? "Nenhum cliente encontrado." : "Nenhum cliente cadastrado ainda."}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map(client => (
            <Card key={client.id} className="rounded-2xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <span className="font-semibold text-sm">{client.name}</span>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {client.phone && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Phone className="h-3 w-3" /> {client.phone}
                      </span>
                    )}
                    {client.email && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Mail className="h-3 w-3" /> {client.email}
                      </span>
                    )}
                    {client.last_appointment && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <CalendarDays className="h-3 w-3" />
                        Último: {new Date(client.last_appointment + "T12:00:00").toLocaleDateString("pt-BR")}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {client.whatsapp && (
                    <a
                      href={`https://wa.me/${client.whatsapp.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 transition-colors"
                    >
                      WhatsApp
                    </a>
                  )}
                  <button onClick={() => remove(client.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
