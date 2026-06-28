import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useApp } from "@/lib/app-context";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Upload, Wallet, Link as LinkIcon, Copy, Check, KeyRound } from "lucide-react";

export const Route = createFileRoute("/_app/configuracoes")({
  component: ConfigPage,
});

const PRESET_COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#ef4444",
  "#f97316", "#eab308", "#22c55e", "#10b981",
  "#06b6d4", "#0ea5e9", "#3b82f6", "#64748b",
];

const DAYS = [
  { label: "Dom", value: 0 },
  { label: "Seg", value: 1 },
  { label: "Ter", value: 2 },
  { label: "Qua", value: 3 },
  { label: "Qui", value: 4 },
  { label: "Sex", value: 5 },
  { label: "Sáb", value: 6 },
];

function ConfigPage() {
  const { profile, refreshProfile, setProfile } = useApp();
  const isPro = profile?.plan === "pro" || profile?.plan === "trial";
  const [tab, setTab] = useState<"profile" | "booking">("profile");

  // Profile fields
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6366f1");
  const [whatsapp, setWhatsapp] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Password fields
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Booking fields
  const [bookingActive, setBookingActive] = useState(false);
  const [availableDays, setAvailableDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [openTime, setOpenTime] = useState("09:00");
  const [closeTime, setCloseTime] = useState("18:00");
  const [slotDuration, setSlotDuration] = useState("60");
  const [maxPerSlot, setMaxPerSlot] = useState("1");
  const [bookingWhatsapp, setBookingWhatsapp] = useState("");
  const [savingBooking, setSavingBooking] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.business_name ?? "");
      setColor(profile.theme_color ?? "#6366f1");
      setWhatsapp(profile.whatsapp ?? "");
    }
  }, [profile]);

  useEffect(() => {
    if (!isPro) return;
    supabase
      .from("booking_settings")
      .select("*")
      .eq("user_id", profile?.user_id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setBookingActive(data.active);
          setAvailableDays(data.available_days || [1, 2, 3, 4, 5]);
          setOpenTime(data.open_time);
          setCloseTime(data.close_time);
          setSlotDuration(String(data.slot_duration));
          setMaxPerSlot(String(data.max_per_slot));
          setBookingWhatsapp(data.whatsapp || "");
        }
      });
  }, [isPro, profile?.user_id]);

  const bookingUrl = profile
    ? `${window.location.origin}/agendar/${profile.slug || profile.user_id}`
    : "";

  const copyUrl = () => {
    navigator.clipboard.writeText(bookingUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleDay = (day: number) => {
    setAvailableDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day].sort()
    );
  };

  const save = async () => {
    if (!profile?.user_id) return;
    setSaving(true);

    const newSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .trim();

    const { error } = await supabase
      .from("profiles")
      .upsert(
        { user_id: profile.user_id, business_name: name, theme_color: color, whatsapp, slug: newSlug },
        { onConflict: "user_id" }
      );
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Configurações salvas");
    setProfile({ ...profile, business_name: name, theme_color: color, whatsapp, slug: newSlug });
  };

  const savePassword = async () => {
    if (!newPassword) return toast.error("Digite uma nova senha.");
    if (newPassword.length < 6) return toast.error("A senha deve ter pelo menos 6 caracteres.");
    if (newPassword !== confirmPassword) return toast.error("As senhas não coincidem.");

    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);

    if (error) return toast.error(error.message);
    toast.success("Senha atualizada com sucesso!");
    setNewPassword("");
    setConfirmPassword("");
  };

  const saveBooking = async () => {
    if (!profile?.user_id) return;
    setSavingBooking(true);
    const { error } = await supabase
      .from("booking_settings")
      .upsert(
        {
          user_id: profile.user_id,
          active: bookingActive,
          available_days: availableDays,
          open_time: openTime,
          close_time: closeTime,
          slot_duration: parseInt(slotDuration) || 60,
          max_per_slot: parseInt(maxPerSlot) || 1,
          whatsapp: bookingWhatsapp,
        },
        { onConflict: "user_id" }
      );
    setSavingBooking(false);
    if (error) return toast.error(error.message);
    toast.success("Configurações de agendamento salvas");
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
          Gerencie sua conta e configurações de agendamento.
        </p>
      </header>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-xl w-fit">
        <button
          onClick={() => setTab("profile")}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${tab === "profile" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          Perfil
        </button>
        {isPro && (
          <button
            onClick={() => setTab("booking")}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${tab === "booking" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Agendamento público
          </button>
        )}
      </div>

      {/* Tab: Perfil */}
      {tab === "profile" && (
        <div className="space-y-4">
          <Card className="rounded-2xl p-6 space-y-6">
            {/* Logo */}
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

            {/* Nome */}
            <div className="space-y-2">
              <Label>Nome da empresa</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl h-11" />
            </div>

            {/* WhatsApp */}
            <div className="space-y-2">
              <Label>WhatsApp do negócio (para link de contato)</Label>
              <Input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="5583999999999"
                className="rounded-xl h-11"
                inputMode="tel"
              />
              <p className="text-xs text-muted-foreground">Código do país + DDD + número. Ex: 5583999999999</p>
            </div>

            {/* Cor */}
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

          {/* Segurança — troca de senha */}
          <Card className="rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-muted grid place-items-center shrink-0">
                <KeyRound className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-semibold">Segurança</p>
                <p className="text-xs text-muted-foreground">Altere sua senha de acesso.</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Nova senha</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="rounded-xl h-11"
              />
            </div>

            <div className="space-y-2">
              <Label>Confirmar nova senha</Label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && savePassword()}
                placeholder="Repita a senha"
                className="rounded-xl h-11"
              />
            </div>

            <Button
              onClick={savePassword}
              disabled={savingPassword}
              variant="outline"
              className="w-full h-11 rounded-xl"
            >
              {savingPassword ? "Salvando…" : "Alterar senha"}
            </Button>
          </Card>
        </div>
      )}

      {/* Tab: Agendamento público */}
      {tab === "booking" && isPro && (
        <div className="space-y-4">
          {/* Link público */}
          <Card className="rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <LinkIcon className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold">Link de agendamento</span>
            </div>
            <p className="text-xs text-muted-foreground">Compartilhe este link na bio do Instagram ou onde quiser.</p>
            <div className="flex gap-2">
              <Input value={bookingUrl} readOnly className="rounded-xl text-xs font-mono" />
              <Button variant="outline" className="rounded-xl shrink-0" onClick={copyUrl}>
                {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </Card>

          <Card className="rounded-2xl p-6 space-y-5">
            {/* Ativo/inativo */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Agendamento público ativo</p>
                <p className="text-xs text-muted-foreground">Quando desativado, o link mostra uma mensagem de indisponibilidade.</p>
              </div>
              <button
                onClick={() => setBookingActive(v => !v)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${bookingActive ? "bg-primary" : "bg-muted"}`}
              >
                <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${bookingActive ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>

            {/* Dias disponíveis */}
            <div className="space-y-2">
              <Label>Dias de atendimento</Label>
              <div className="flex gap-2 flex-wrap">
                {DAYS.map(d => (
                  <button
                    key={d.value}
                    onClick={() => toggleDay(d.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      availableDays.includes(d.value)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border text-muted-foreground hover:border-foreground"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Horários */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Abertura</Label>
                <Input type="time" value={openTime} onChange={e => setOpenTime(e.target.value)} className="rounded-xl h-11" />
              </div>
              <div className="space-y-1.5">
                <Label>Fechamento</Label>
                <Input type="time" value={closeTime} onChange={e => setCloseTime(e.target.value)} className="rounded-xl h-11" />
              </div>
            </div>

            {/* Duração e capacidade */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Duração por atendimento (min)</Label>
                <Input type="number" min="15" step="15" value={slotDuration} onChange={e => setSlotDuration(e.target.value)} className="rounded-xl h-11" />
              </div>
              <div className="space-y-1.5">
                <Label>Máx. clientes por horário</Label>
                <Input type="number" min="1" value={maxPerSlot} onChange={e => setMaxPerSlot(e.target.value)} className="rounded-xl h-11" />
              </div>
            </div>

            {/* WhatsApp */}
            <div className="space-y-1.5">
              <Label>WhatsApp para confirmação de agendamento</Label>
              <Input
                value={bookingWhatsapp}
                onChange={e => setBookingWhatsapp(e.target.value)}
                placeholder="5583999999999"
                className="rounded-xl h-11"
                inputMode="tel"
              />
              <p className="text-xs text-muted-foreground">
                Após agendar, o cliente será direcionado para confirmar pelo WhatsApp com você.
              </p>
            </div>

            <Button onClick={saveBooking} disabled={savingBooking} className="w-full h-11 rounded-xl">
              {savingBooking ? "Salvando…" : "Salvar configurações de agendamento"}
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}