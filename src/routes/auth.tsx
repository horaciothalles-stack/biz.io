import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Crown, Zap, ChevronDown, ChevronUp, Gift } from "lucide-react";
import logo from "@/assets/bizio-logo.png";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPlans, setShowPlans] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains("dark");
    root.classList.add("dark");
    return () => {
      if (!wasDark) root.classList.remove("dark");
    };
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) nav({ to: "/dashboard" });
    });
  }, [nav]);

  const signIn = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message);
    nav({ to: "/dashboard" });
  };

  const signUp = async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) {
      setLoading(false);
      return toast.error(error.message);
    }
    if (data.user) {
      const trialEnds = new Date();
      trialEnds.setDate(trialEnds.getDate() + 7);
      await supabase.from("profiles").upsert(
       { user_id: data.user.id, plan: "trial", trial_ends_at: trialEnds.toISOString(), theme_color: "#F2490C", is_dark_mode: false, trial_plan: "pro" },
        { onConflict: "user_id" }
      );
    }
    setLoading(false);
    toast.success("Conta criada! Você tem 7 dias grátis.");
    nav({ to: "/dashboard" });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[#0D0D0D]">
      <Link to="/" className="flex flex-col items-center gap-3 mb-6">
        <img src={logo} alt="biz.io" className="h-20 w-20 rounded-full" />
      </Link>

      <div className="flex items-center gap-2 mb-4 px-4 py-2 rounded-xl bg-[#F2490C]/10 border border-[#F2490C]/30">
        <Gift className="h-4 w-4 text-[#F2490C]" />
        <span className="text-[#F2490C] text-xs font-medium">7 dias grátis ao criar sua conta</span>
      </div>

      <button onClick={() => setShowPlans(!showPlans)} className="flex items-center gap-2 mb-4 px-5 py-2.5 rounded-xl border border-white/20 text-white/60 text-sm hover:border-[#F2490C] hover:text-[#F2490C] transition-all">
        {showPlans ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        {showPlans ? "Fechar planos" : "Adquirir um plano"}
      </button>

      {showPlans && (
        <div className="w-full max-w-md mb-6 grid grid-cols-2 gap-3">
          <a href="https://pay.cakto.com.br/6g8orex_903726" target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 p-4 rounded-2xl border-2 border-[#F2490C] bg-[#F2490C]/10 hover:bg-[#F2490C]/20 transition-all">
            <Crown className="h-5 w-5 text-[#F2490C]" />
            <span className="text-white font-bold text-sm">Pro</span>
            <span className="text-[#F2490C] font-semibold text-xs">R$ 37,99/mês</span>
            <span className="text-white/50 text-[10px] text-center">Dashboard + Agenda</span>
          </a>
          <a href="https://pay.cakto.com.br/g8nfic8_903722" target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 p-4 rounded-2xl border border-white/10 bg-[#161616] hover:bg-white/5 transition-all">
            <Zap className="h-5 w-5 text-white/60" />
            <span className="text-white font-bold text-sm">Essencial</span>
            <span className="text-white/60 font-semibold text-xs">R$ 27,99/mês</span>
            <span className="text-white/50 text-[10px] text-center">Dashboard completo</span>
          </a>
        </div>
      )}

      <div className="w-full max-w-md p-8 rounded-2xl border bg-[#161616] border-white/10">
        <p className="text-white/40 text-xs text-center mb-4 uppercase tracking-widest">Já tem uma conta?</p>
        <Tabs defaultValue="signin">
          <TabsList className="grid grid-cols-2 mb-6 rounded-xl w-full bg-[#0D0D0D]">
            <TabsTrigger value="signin" className="rounded-lg data-[state=active]:bg-bizio-gradient data-[state=active]:text-white">Entrar</TabsTrigger>
            <TabsTrigger value="signup" className="rounded-lg data-[state=active]:bg-bizio-gradient data-[state=active]:text-white">Criar conta</TabsTrigger>
          </TabsList>
          {(["signin", "signup"] as const).map((tab) => (
            <TabsContent key={tab} value={tab} className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-white/60">Email</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl h-11 bg-transparent border-white/10 text-white focus-visible:border-[#F2490C] focus-visible:ring-[#F2490C]/30" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-white/60">Senha</Label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-xl h-11 bg-transparent border-white/10 text-white focus-visible:border-[#F2490C] focus-visible:ring-[#F2490C]/30" />
              </div>
              <Button disabled={loading} onClick={tab === "signin" ? signIn : signUp} className="w-full h-11 rounded-xl bg-bizio-gradient hover:opacity-90 text-white font-semibold tracking-wider border-0">
                {tab === "signin" ? "ENTRAR" : "CRIAR CONTA — 7 DIAS GRÁTIS"}
              </Button>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
}
