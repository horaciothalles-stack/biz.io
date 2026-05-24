import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import logo from "@/assets/bizio-logo.png";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Força modo escuro na tela de autenticação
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
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Cadastro realizado! Verifique seu email.");
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) toast.error("Erro ao entrar com Google");
    if (!r.redirected && !r.error) nav({ to: "/dashboard" });
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4 animate-in fade-in duration-500 bg-[#0D0D0D]"
    >
      <Link to="/" className="flex flex-col items-center gap-3 mb-8">
        <img src={logo} alt="biz.io" className="h-20 w-20 rounded-full" />
      </Link>

      <div
        className="w-full max-w-md p-8 rounded-2xl border bg-[#161616] border-white/10"
      >
        <Tabs defaultValue="signin">
          <TabsList
            className="grid grid-cols-2 mb-6 rounded-xl w-full bg-[#0D0D0D]"
          >
            <TabsTrigger value="signin" className="rounded-lg data-[state=active]:bg-bizio-gradient data-[state=active]:text-white">
              Entrar
            </TabsTrigger>
            <TabsTrigger value="signup" className="rounded-lg data-[state=active]:bg-bizio-gradient data-[state=active]:text-white">
              Criar conta
            </TabsTrigger>
          </TabsList>

          {(["signin", "signup"] as const).map((tab) => (
            <TabsContent key={tab} value={tab} className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-white/60">Email</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-xl h-11 bg-transparent border-white/10 text-white focus-visible:border-[#F2490C] focus-visible:ring-[#F2490C]/30"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-white/60">Senha</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded-xl h-11 bg-transparent border-white/10 text-white focus-visible:border-[#F2490C] focus-visible:ring-[#F2490C]/30"
                />
              </div>
              <Button
                disabled={loading}
                onClick={tab === "signin" ? signIn : signUp}
                className="w-full h-11 rounded-xl bg-bizio-gradient hover:opacity-90 text-white font-semibold tracking-wider border-0"
              >
                {tab === "signin" ? "ENTRAR" : "CRIAR CONTA"}
              </Button>
            </TabsContent>
          ))}
        </Tabs>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[10px] uppercase tracking-widest text-white/40">ou</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <Button
          variant="outline"
          onClick={google}
          className="w-full h-11 rounded-xl bg-transparent border-white/10 hover:bg-white/5 text-white"
        >
          Continuar com Google
        </Button>
      </div>
    </div>
  );
}
