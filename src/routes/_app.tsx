import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Sun, Moon, LayoutDashboard, ListOrdered, Settings, LogOut, Plus, Package, Target, CalendarDays } from "lucide-react";
import { QuickAddSheet } from "@/components/quick-add-sheet";
import bizioLogo from "@/assets/bizio-logo.png";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const { userId, loading, profile, hasAccess, toggleDark } = useApp();
  const nav = useNavigate();
  const [quickOpen, setQuickOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (!loading && !userId) {
      nav({ to: "/auth" });
      return;
    }
    if (!loading && userId && !hasAccess) {
      // Usuário logado mas sem licença — desloga e manda para auth
      supabase.auth.signOut().then(() => {
        nav({ to: "/auth", search: { error: "sem-licenca" } });
      });
    }
  }, [loading, userId, hasAccess, nav]);

  if (loading || !userId || !hasAccess) {
    return <div className="min-h-screen grid place-items-center text-muted-foreground">Carregando…</div>;
  }

  const isPro = profile?.plan === "pro";

  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/extrato", label: "Extrato", icon: ListOrdered },
    { to: "/produtos", label: "Produtos", icon: Package },
    { to: "/metas", label: "Metas", icon: Target },
    ...(isPro ? [{ to: "/agenda", label: "Agenda", icon: CalendarDays } as const] : []),
    { to: "/configuracoes", label: "Ajustes", icon: Settings },
  ] as const;

  const logout = async () => {
    await supabase.auth.signOut();
    nav({ to: "/auth" });
  };

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="hidden md:flex w-60 flex-col border-r border-border bg-sidebar p-4 sticky top-0 h-screen">
        <Link to="/dashboard" className="flex items-center gap-3 px-2 mb-8 group">
          <img
            src={profile?.logo_url || bizioLogo}
            alt="biz.io"
            className="h-10 w-10 rounded-full object-cover"
          />
          <div className="flex flex-col leading-tight">
            <span className="font-black text-lg tracking-tight text-bizio-gradient" style={{ letterSpacing: "-0.03em" }}>
              biz.io
            </span>
            <span className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground truncate max-w-[140px]">
              {profile?.business_name?.trim() || "by HRC Lab"}
            </span>
          </div>
        </Link>

        <nav className="flex flex-col gap-1">
          {navItems.map((it) => {
            const active = path.startsWith(it.to);
            return (
              <Link
                key={it.to}
                to={it.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm tracking-wide transition-all ${
                  active
                    ? "bg-bizio-gradient text-white font-semibold shadow-[0_8px_25px_-10px_rgba(242,73,12,0.5)]"
                    : "hover:bg-accent text-foreground/80 hover:text-foreground"
                }`}
              >
                <it.icon className="h-4 w-4" />
                {it.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-1">
          <Button
            onClick={() => setQuickOpen(true)}
            className="rounded-xl h-11 font-semibold tracking-wider bg-bizio-gradient hover:opacity-90 text-white border-0 shadow-[0_8px_25px_-10px_rgba(242,73,12,0.6)] mb-2"
          >
            <Plus className="h-4 w-4 mr-1" /> LANÇAR
          </Button>
          <Button variant="ghost" className="justify-start rounded-xl" onClick={toggleDark}>
            {profile?.is_dark_mode ? <Sun className="h-4 w-4 mr-2" /> : <Moon className="h-4 w-4 mr-2" />}
            {profile?.is_dark_mode ? "Modo claro" : "Modo escuro"}
          </Button>
          <Button variant="ghost" className="justify-start rounded-xl" onClick={logout}>
            <LogOut className="h-4 w-4 mr-2" /> Sair
          </Button>
        </div>
      </aside>

      <div className="md:hidden fixed top-0 inset-x-0 z-30 flex items-center justify-between p-4 bg-background/80 backdrop-blur border-b border-border">
        <Link to="/dashboard" className="flex items-center gap-2">
          <img src={profile?.logo_url || bizioLogo} alt="biz.io" className="h-9 w-9 rounded-full object-cover" />
          <span className="font-black text-base tracking-tight text-bizio-gradient" style={{ letterSpacing: "-0.03em" }}>
            biz.io
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setQuickOpen(true)}
            size="sm"
            className="rounded-xl h-9 px-3 font-semibold tracking-wider bg-bizio-gradient hover:opacity-90 text-white border-0"
          >
            <Plus className="h-4 w-4 mr-1" /> LANÇAR
          </Button>
          <Button size="icon" variant="ghost" onClick={toggleDark} className="rounded-xl">
            {profile?.is_dark_mode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      <main className="flex-1 md:py-8 pt-20 pb-24 md:pb-12 px-4 md:px-10 max-w-6xl mx-auto w-full">
        <Outlet />
      </main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-background/95 backdrop-blur border-t border-border flex">
        {navItems.map((it) => {
          const active = path.startsWith(it.to);
          return (
            <Link
              key={it.to}
              to={it.to}
              className={`flex-1 py-3 flex flex-col items-center gap-1 text-[9px] uppercase tracking-wider ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <it.icon className="h-[18px] w-[18px]" />
              {it.label}
            </Link>
          );
        })}
      </nav>

      <QuickAddSheet open={quickOpen} onOpenChange={setQuickOpen} />
    </div>
  );
}
