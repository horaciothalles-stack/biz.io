import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useApp } from "@/lib/app-context";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Upload, Wallet } from "lucide-react";

export const Route = createFileRoute("/_app/configuracoes")({
  component: ConfigPage,
});

const PRESET_COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#ef4444",
  "#f97316", "#eab308", "#22c55e", "#10b981",
  "#06b6d4", "#0ea5e9", "#3b82f6", "#64748b",
];

function ConfigPage() {
  const { profile, refreshProfile, setProfile } = useApp();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6366f1");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.business_name);
      setColor(profile.theme_color);
    }
  }, [profile]);

  const save = async () => {
    if (!profile?.user_id) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .upsert(
        { user_id: profile.user_id, business_name: name, theme_color: color },
        { onConflict: "user_id" }
      );
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Configurações salvas");
    setProfile({ ...profile, business_name: name, theme_color: color });
  };

  const upload = async (file: File) => {
    if (!profile) return;
    const ext = file.name.split(".").pop() || "png";
    const path = `${profile.user_id}/logo.${ext}`;
    const { error } = await supabase.storage.from("logos").upload(path, file, { upsert: true });
    if (error) return toast.error(error.message);
    const { data } = supabase.storage.from("logos").getPublicUrl(path);
    const url = `${data.publicUrl}?t=${Date.now()}`;
    await supabase.from("profiles").update({ logo_url: url }).eq("user_id", profile.user_id);
    setProfile({ ...profile, logo_url: url });
    toast.success("Logo atualizado");
    refreshProfile();
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <header>
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Ajustes</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Identidade visual da sua marca. As categorias agora vivem em <span className="font-medium text-foreground">Produtos e Serviços</span>.
        </p>
      </header>

      <Card className="rounded-2xl p-6 space-y-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl overflow-hidden bg-primary grid place-items-center shrink-0">
            {profile?.logo_url ? (
              <img src={profile.logo_url} alt="logo" className="h-full w-full object-cover" />
            ) : (
              <Wallet className="h-7 w-7 text-primary-foreground" />
            )}
          </div>
          <div className="flex-1">
            <Label className="mb-2 block">Logo</Label>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
            />
            <Button variant="outline" className="rounded-xl" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4 mr-2" /> Enviar logo
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Nome da empresa</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl h-11" />
        </div>

        <div className="space-y-3">
          <Label>Cor primária da marca</Label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-12 w-16 rounded-xl border border-border bg-transparent cursor-pointer"
            />
            <Input value={color} onChange={(e) => setColor(e.target.value)} className="rounded-xl h-12 font-mono uppercase" />
          </div>
          <div className="grid grid-cols-6 gap-2">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-10 rounded-xl border-2 transition-all ${color.toLowerCase() === c ? "border-foreground scale-95" : "border-transparent"}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <Button onClick={save} disabled={saving} className="w-full h-11 rounded-xl">
          {saving ? "Salvando…" : "Salvar alterações"}
        </Button>
      </Card>
    </div>
  );
}
