import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useApp } from "@/lib/app-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Crown, Zap, LogOut } from "lucide-react";
import logo from "@/assets/bizio-logo.png";

export const Route = createFileRoute("/upgrade")({
  component: UpgradePage,
});

function UpgradePage() {
  const { profile, isTrial, trialDaysLeft, hasAccess } = useApp();
  const nav = useNavigate();

  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains("dark");
    root.classList.add("dark");
    return () => {
      if (!wasDark) root.classList.remove("dark");
    };
  }, []);

  // Se ainda tem acesso, redireciona para o dashboard
  useEffect(() => {
    if (hasAccess) nav({ to: "/dashboard" });
  }, [hasAccess, nav]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    nav({ to: "/auth" });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[#0D0D0D]">
      <div className="flex flex-col items-center gap-3 mb-8">
        <img src={logo} alt="biz.io" className="h-16 w-16 rounded-full" />
      </div>

      <div className="w-full max-w-md space-y-6 text-center">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F2490C]/10 border border-[#F2490C]/30 mb-2">
            <span className="text-[#F2490C] text-xs font-medium">Período de trial encerrado</span>
          </div>
          <h1 className="text-white text-2xl font-bold">
            {profile?.business_name ? `Olá, ${profile.business_name}!` : "Seu trial acabou"}
          </h1>
          <p className="text-white/40 text-sm leading-relaxed">
            Seus 7 dias gratuitos chegaram ao fim. Escolha um plano para continuar usando o biz.io sem interrupções.
          </p>
        </div>

        {/* Cards de plano */}
        <div className="grid grid-cols-2 gap-3 mt-6">
          {/* Pro */}
          <a
            href="https://pay.cakto.com.br/6g8orex_903726"
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-2 p-5 rounded-2xl border-2 border-[#F2490C] bg-[#F2490C]/10 hover:bg-[#F2490C]/20 transition-all group"
          >
            <div className="h-10 w-10 rounded-xl bg-[#F2490C]/20 grid place-items-center">
              <Crown className="h-5 w-5 text-[#F2490C]" />
            </div>
            <div>
              <p className="text-white font-bold text-sm">Pro</p>
              <p className="text-[#F2490C] font-semibold text-xs">R$ 37,99/mês</p>
            </div>
            <ul className="text-white/50 text-[10px] space-y-0.5 text-left w-full">
              <li>✓ Dashboard financeiro</li>
              <li>✓ Agenda pública</li>
              <li>✓ Gestão de clientes</li>
              <li>✓ Metas e produtos</li>
            </ul>
            <span className="mt-1 w-full text-center text-xs font-semibold text-white bg-[#F2490C] rounded-lg py-1.5 group-hover:opacity-90 transition-opacity">
              Assinar Pro
            </span>
          </a>

          {/* Essencial */}
          <a
            href="https://pay.cakto.com.br/g8nfic8_903722"
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-2 p-5 rounded-2xl border border-white/10 bg-[#161616] hover:bg-white/5 transition-all group"
          >
            <div className="h-10 w-10 rounded-xl bg-white/5 grid place-items-center">
              <Zap className="h-5 w-5 text-white/60" />
            </div>
            <div>
              <p className="text-white font-bold text-sm">Essencial</p>
              <p className="text-white/60 font-semibold text-xs">R$ 27,99/mês</p>
            </div>
            <ul className="text-white/50 text-[10px] space-y-0.5 text-left w-full">
              <li>✓ Dashboard financeiro</li>
              <li>✓ Gestão de clientes</li>
              <li>✓ Metas e produtos</li>
              <li className="text-white/20">✗ Agenda pública</li>
            </ul>
            <span className="mt-1 w-full text-center text-xs font-semibold text-white/70 bg-white/10 rounded-lg py-1.5 group-hover:bg-white/20 transition-all">
              Assinar Essencial
            </span>
          </a>
        </div>

        <p className="text-white/20 text-[10px]">
          Após o pagamento, seu acesso é liberado automaticamente. Se já pagou e não liberou, aguarde alguns minutos e recarregue a página.
        </p>

        <button
          onClick={handleSignOut}
          className="flex items-center gap-2 mx-auto text-white/30 hover:text-white/60 text-xs transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sair da conta
        </button>
      </div>
    </div>
  );
}