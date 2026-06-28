import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { KeyRound, CheckCircle2 } from "lucide-react";
import logo from "@/assets/bizio-logo.png";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [validSession, setValidSession] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains("dark");
    root.classList.add("dark");
    return () => {
      if (!wasDark) root.classList.remove("dark");
    };
  }, []);

  // Supabase injeta o token no hash da URL automaticamente
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setValidSession(true);
      else {
        // Tenta capturar o evento de PASSWORD_RECOVERY
        const { data: sub } = supabase.auth.onAuthStateChange((event) => {
          if (event === "PASSWORD_RECOVERY") setValidSession(true);
        });
        return () => sub.subscription.unsubscribe();
      }
    });
  }, []);

  const handleReset = async () => {
    if (!password) return toast.error("Digite uma nova senha.");
    if (password.length < 6) return toast.error("A senha deve ter pelo menos 6 caracteres.");
    if (password !== confirm) return toast.error("As senhas não coincidem.");

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) return toast.error(error.message);
    setDone(true);
    setTimeout(() => nav({ to: "/dashboard" }), 2500);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[#0D0D0D]">
      <div className="flex flex-col items-center gap-3 mb-8">
        <img src={logo} alt="biz.io" className="h-16 w-16 rounded-full" />
      </div>

      <div className="w-full max-w-md p-8 rounded-2xl border bg-[#161616] border-white/10 space-y-6">
        {!done ? (
          <>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#F2490C]/10 border border-[#F2490C]/30 grid place-items-center shrink-0">
                <KeyRound className="h-5 w-5 text-[#F2490C]" />
              </div>
              <div>
                <h1 className="text-white font-semibold">Nova senha</h1>
                <p className="text-white/40 text-xs">Escolha uma senha segura para sua conta.</p>
              </div>
            </div>

            {!validSession && (
              <div className="px-4 py-3 rounded-xl bg-yellow-500/10 border border-yellow-500/30">
                <p className="text-yellow-400 text-xs">
                  Link inválido ou expirado. Solicite um novo link de recuperação na tela de login.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-white/60">Nova senha</Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                disabled={!validSession}
                className="rounded-xl h-11 bg-transparent border-white/10 text-white focus-visible:border-[#F2490C] focus-visible:ring-[#F2490C]/30"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-white/60">Confirmar nova senha</Label>
              <Input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleReset()}
                placeholder="Repita a senha"
                disabled={!validSession}
                className="rounded-xl h-11 bg-transparent border-white/10 text-white focus-visible:border-[#F2490C] focus-visible:ring-[#F2490C]/30"
              />
            </div>

            <Button
              disabled={loading || !validSession}
              onClick={handleReset}
              className="w-full h-11 rounded-xl bg-bizio-gradient hover:opacity-90 text-white font-semibold tracking-wider border-0"
            >
              {loading ? "Salvando…" : "SALVAR NOVA SENHA"}
            </Button>
          </>
        ) : (
          <div className="text-center space-y-4 py-6">
            <CheckCircle2 className="h-12 w-12 text-[#F2490C] mx-auto" />
            <h2 className="text-white font-semibold text-lg">Senha atualizada!</h2>
            <p className="text-white/40 text-xs">Redirecionando para o dashboard…</p>
          </div>
        )}
      </div>
    </div>
  );
}