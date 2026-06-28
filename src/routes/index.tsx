import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

function LandingPage() {
  const nav = useNavigate();
  const [fading, setFading] = useState(false);

  // Força modo escuro nesta tela pública, independente da preferência do usuário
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

  const enter = () => {
    setFading(true);
    setTimeout(() => nav({ to: "/auth" }), 350);
  };

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center px-6 transition-opacity duration-300 ${
        fading ? "opacity-0" : "opacity-100"
      } bg-[#0D0D0D]`}
    >
      <div className="text-center max-w-xl animate-in fade-in slide-in-from-bottom-4 duration-700">
        <h1
          className="text-6xl md:text-7xl font-black tracking-tight text-bizio-gradient mb-6"
          style={{ letterSpacing: "-0.04em" }}
        >
          biz.io
        </h1>
        <p className="text-base md:text-lg text-white/70 mb-12 leading-relaxed max-w-md mx-auto">
          O controle financeiro do seu negócio,
          <br className="hidden sm:block" /> de forma simples e profissional.
        </p>
        <button
          onClick={enter}
          className="bg-bizio-gradient text-white font-semibold tracking-[0.2em] text-sm px-12 py-4 rounded-full shadow-[0_10px_40px_-10px_rgba(242,73,12,0.6)] hover:shadow-[0_15px_50px_-10px_rgba(242,73,12,0.8)] hover:scale-[1.02] transition-all duration-300"
        >
          ENTRAR →
        </button>
      </div>
      <footer className="absolute bottom-6 text-[10px] uppercase tracking-[0.3em] text-white/30">
        by HRC Lab
      </footer>
    </div>
  );
}
