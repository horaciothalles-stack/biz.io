import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Sun, Moon, LayoutDashboard, ListOrdered, Settings,
  LogOut, Plus, Package, Target, CalendarDays, Gift, Users, FileText, ClipboardList,
} from "lucide-react";
import { QuickAddSheet } from "@/components/quick-add-sheet";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const { userId, loading, profile, hasAccess, isTrial, trialDaysLeft, toggleDark } = useApp();
  const nav = useNavigate();
  const [quickOpen, setQuickOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      nav({ to: "/auth" });
      return;
    }
    if (userId && profile !== null && !hasAccess) {
      nav({ to: "/upgrade" });
      return;
    }
  }, [loading, userId, hasAccess, profile, nav]);

  if (loading || !userId || !hasAccess) {
    return (
      <div className="min-h-screen grid place-items-center text-muted-foreground">
        Carregando…
      </div>
    );
  }

  const isPro = profile?.plan === "pro" || profile?.plan === "trial";
  const businessName = profile?.business_name?.trim() || "Meu Negócio";
  const initial = businessName[0].toUpperCase();

  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/extrato", label: "Extrato", icon: ListOrdered },
    { to: "/orcamentos", label: "Orçamentos", icon: FileText },
    { to: "/pedidos", label: "Pedidos", icon: ClipboardList },
    { to: "/produtos", label: "Produtos", icon: Package },
    { to: "/orcamentos", label: "Orçamentos", icon: FileText },
    { to: "/pedidos", label: "Pedidos", icon: ClipboardList },
    { to: "/metas", label: "Metas", icon: Target },
    ...(isPro
      ? [
          { to: "/agenda", label: "Agenda", icon: CalendarDays } as const,
          { to: "/clientes", label: "Clientes", icon: Users } as const,
        ]
      : []),
    { to: "/configuracoes", label: "Ajustes", icon: Settings },
  ] as const;

  const logout = async () => {
    await supabase.auth.signOut();
    nav({ to: "/auth" });
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar desktop */}
      <aside className="hidden md:flex w-60 flex-col border-r border-border bg-sidebar p-4 sticky top-0 h-screen">
        <Link to="/dashboard" className="flex items-center gap-3 px-2 mb-8 group">
          {/* Logo do cliente ou avatar com inicial */}
          {profile?.logo_url ? (
            <img
              src={profile.logo_url}
              alt={businessName}
              className="h-10 w-10 rounded-full object-cover flex-shrink-0"
            />
          ) : (
            <div
              className="h-10 w-10 rounded-full flex items-center justify-center text-white font-bold text-base flex-shrink-0"
              style={{ backgroundColor: "var(--primary)" }}
            >
              {initial}
            </div>
          )}
          <div className="flex flex-col leading-tight min-w-0">
            <span
              className="font-black text-base tracking-tight text-foreground truncate"
              style={{ letterSpacing: "-0.02em" }}
            >
              {businessName}
            </span>
            <span className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              by biz.io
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
                    ? "bg-primary text-primary-foreground font-semibold shadow-[0_8px_25px_-10px_color-mix(in_srgb,var(--primary)_60%,transparent)]"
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
            className="rounded-xl h-11 font-semibold tracking-wider bg-primary hover:opacity-90 text-primary-foreground border-0 mb-2"
          >
            <Plus className="h-4 w-4 mr-1" /> LANÇAR
          </Button>
          <Button variant="ghost" className="justify-start rounded-xl" onClick={toggleDark}>
            {profile?.is_dark_mode ? (
              <Sun className="h-4 w-4 mr-2" />
            ) : (
              <Moon className="h-4 w-4 mr-2" />
            )}
            {profile?.is_dark_mode ? "Modo claro" : "Modo escuro"}
          </Button>
          <Button variant="ghost" className="justify-start rounded-xl" onClick={logout}>
            <LogOut className="h-4 w-4 mr-2" /> Sair
          </Button>
        </div>
      </aside>

      {/* Header mobile */}
      <div className="md:hidden fixed top-0 inset-x-0 z-30 flex items-center justify-between p-4 bg-background/80 backdrop-blur border-b border-border">
        <Link to="/dashboard" className="flex items-center gap-2 min-w-0">
          {profile?.logo_url ? (
            <img
              src={profile.logo_url}
              alt={businessName}
              className="h-9 w-9 rounded-full object-cover flex-shrink-0"
            />
          ) : (
            <div
              className="h-9 w-9 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
              style={{ backgroundColor: "var(--primary)" }}
            >
              {initial}
            </div>
          )}
          <span
            className="font-black text-base tracking-tight text-foreground truncate max-w-[140px]"
            style={{ letterSpacing: "-0.02em" }}
          >
            {businessName}
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setQuickOpen(true)}
            size="sm"
            className="rounded-xl h-9 px-3 font-semibold tracking-wider bg-primary hover:opacity-90 text-primary-foreground border-0"
          >
            <Plus className="h-4 w-4 mr-1" /> LANÇAR
          </Button>
          <Button size="icon" variant="ghost" onClick={toggleDark} className="rounded-xl">
            {profile?.is_dark_mode ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </Button>
        </div>
      </div>

      {/* Conteúdo principal */}
      <main className="flex-1 md:py-8 pt-20 pb-24 md:pb-12 px-4 md:px-10 max-w-6xl mx-auto w-full">
        {isTrial && trialDaysLeft > 0 && (
          <div className="mb-6 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="text-amber-400 text-sm">
                Período de teste —{" "}
                <strong>
                  {trialDaysLeft} {trialDaysLeft === 1 ? "dia" : "dias"}
                </strong>{" "}
                restante{trialDaysLeft !== 1 ? "s" : ""}
              </span>
            </div>
            <a
              href="https://pay.cakto.com.br/6g8orex_903726"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-amber-400 border border-amber-400/40 px-3 py-1 rounded-lg hover:bg-amber-400/10 transition-all shrink-0"
            >
              Assinar agora
            </a>
          </div>
        )}
        <Outlet />
      </main>

      {/* Nav mobile */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-background/95 backdrop-blur border-t border-border flex overflow-x-auto">
        {navItems.map((it) => {
          const active = path.startsWith(it.to);
          return (
            <Link
              key={it.to}
              to={it.to}
              className={`flex-1 min-w-[56px] py-3 flex flex-col items-center gap-1 text-[9px] uppercase tracking-wider ${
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
