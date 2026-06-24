import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { useAgenda } from "@/hooks/useAgenda";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowDownCircle, ArrowUpCircle, TrendingUp, Target, CalendarDays } from "lucide-react";
import { AreaChart, Area, XAxis, ResponsiveContainer, Tooltip } from "recharts";
import { format, startOfMonth, endOfMonth, addMonths, getDate, getDaysInMonth, isToday, isYesterday, parseISO, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";

export const Route = createFileRoute("/_app/dashboard")({
  component: DashboardPage,
});

const fmt = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function DashboardPage() {
  const { userId } = useApp();
  const now = new Date();
  const [monthKey, setMonthKey] = useState(() => format(now, "yyyy-MM"));

  const { getMonthlyForecast } = useAgenda();
  const forecast = getMonthlyForecast(monthKey);

  const monthOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    for (let i = -24; i <= 3; i++) {
      const d = addMonths(now, i);
      opts.push({
        value: format(d, "yyyy-MM"),
        label: format(d, "MMMM 'de' yyyy", { locale: ptBR }),
      });
    }
    return opts.reverse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [yy, mm] = monthKey.split("-").map(Number);
  const monthStart = startOfMonth(new Date(yy, mm - 1, 1));
  const monthEnd = endOfMonth(monthStart);

  const { data: txs = [] } = useQuery({
    queryKey: ["dashboard", userId, monthKey],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .gte("date", format(monthStart, "yyyy-MM-dd"))
        .lte("date", format(monthEnd, "yyyy-MM-dd"))
        .order("date", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: goal } = useQuery({
    queryKey: ["goal", userId, monthKey],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase
        .from("monthly_goals")
        .select("*")
        .eq("month", monthKey)
        .maybeSingle();
      return data;
    },
  });

  const income = txs.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const expense = txs.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
  const profit = income - expense;
  const targetNum = Number(goal?.revenue_target ?? 0);
  const progress = targetNum > 0 ? Math.min(100, (income / targetNum) * 100) : 0;
  const progressWithForecast = targetNum > 0 ? Math.min(100, ((income + forecast) / targetNum) * 100) : 0;

  // Aggregate per week (1-4/5)
  const totalDays = getDaysInMonth(monthStart);
  const weeks: { label: string; Saldo: number }[] = [];
  const weekRanges = [[1, 7], [8, 14], [15, 21], [22, totalDays]];
  weekRanges.forEach((range, i) => {
    const [a, b] = range;
    const sum = txs
      .filter((t) => {
        const d = getDate(parseISO(t.date));
        return d >= a && d <= b;
      })
      .reduce((s, t) => s + (t.type === "income" ? Number(t.amount) : -Number(t.amount)), 0);
    weeks.push({ label: `Sem ${i + 1}`, Saldo: sum });
  });

  // Recent flow (last 7 days, grouped)
  const recentDays: { key: string; label: string; total: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = subDays(new Date(), i);
    const key = format(d, "yyyy-MM-dd");
    const dayTx = txs.filter((t) => t.date === key);
    if (dayTx.length === 0 && i > 1) continue;
    const total = dayTx.reduce((s, t) => s + (t.type === "income" ? Number(t.amount) : -Number(t.amount)), 0);
    const label = isToday(d) ? "Hoje" : isYesterday(d) ? "Ontem" : format(d, "dd MMM", { locale: ptBR });
    recentDays.push({ key, label, total });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            Seja bem-vindo ao Bizio! <span aria-hidden>👋</span>
          </h1>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-1.5 font-semibold capitalize">
            {format(monthStart, "MMMM 'de' yyyy", { locale: ptBR })}
          </p>
        </div>
        <Select value={monthKey} onValueChange={setMonthKey}>
          <SelectTrigger className="rounded-xl h-11 w-full sm:w-56 capitalize">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            {monthOptions.map((o) => (
              <SelectItem key={o.value} value={o.value} className="capitalize">
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>

      {/* Meta do mês com previsão */}
      <Card className="rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
              Meta do mês
            </span>
          </div>
          {targetNum > 0 ? (
            <span className="text-sm font-bold tabular-nums">{progress.toFixed(0)}%</span>
          ) : (
            <Link to="/metas" className="text-xs font-medium text-primary hover:underline">
              Definir meta →
            </Link>
          )}
        </div>

        {/* Barra com realizado + previsto */}
        <div className="h-3 rounded-full bg-muted overflow-hidden relative">
          <div
            className="absolute h-full rounded-full bg-gradient-to-r from-success to-success/60 transition-all duration-700"
            style={{ width: `${progress}%` }}
          />
          {forecast > 0 && (
            <div
              className="absolute h-full rounded-full bg-blue-400/40 transition-all duration-700"
              style={{ left: `${progress}%`, width: `${Math.min(progressWithForecast - progress, 100 - progress)}%` }}
            />
          )}
        </div>

        <div className="flex justify-between mt-2 text-xs text-muted-foreground tabular-nums">
          <div className="flex items-center gap-3">
            <span><span className="font-bold text-foreground">{fmt(income)}</span> faturado</span>
            {forecast > 0 && (
              <span className="flex items-center gap-1">
                <CalendarDays className="h-3 w-3 text-blue-400" />
                <span className="font-bold text-blue-400">{fmt(forecast)}</span> previsto
              </span>
            )}
          </div>
          <span>meta <span className="font-bold text-foreground">{targetNum > 0 ? fmt(targetNum) : "—"}</span></span>
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label="Faturamento Bruto" value={fmt(income)} icon={ArrowUpCircle} tone="success" />
        <StatCard label="Despesas Totais" value={fmt(expense)} icon={ArrowDownCircle} tone="destructive" />
        <StatCard label="Lucro Real" value={fmt(profit)} icon={TrendingUp} tone="primary" />
      </div>

      {/* Faturamento Previsto (agenda) */}
      {forecast > 0 && (
        <Card className="rounded-2xl p-4 border-blue-500/20 bg-blue-500/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-blue-400" />
              <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
                Faturamento Previsto (Agenda)
              </span>
            </div>
            <Link to="/agenda" className="text-xs text-blue-400 hover:underline">Ver agenda →</Link>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-blue-400">{fmt(forecast)}</p>
          <p className="text-xs text-muted-foreground mt-1">Soma dos atendimentos futuros com valor cadastrado neste mês</p>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Card className="rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground">Tendência Semanal</h2>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">saldo / semana</span>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeks} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="biziogrd" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F2490C" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#F2490C" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  stroke="var(--muted-foreground)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    color: "var(--popover-foreground)",
                    fontSize: 12,
                  }}
                  formatter={(v: number) => fmt(v)}
                />
                <Area
                  type="monotone"
                  dataKey="Saldo"
                  stroke="#F2490C"
                  strokeWidth={2.5}
                  fill="url(#biziogrd)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground">Fluxo Recente</h2>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">últimos dias</span>
          </div>
          {recentDays.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Sem movimentações recentes.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recentDays.map((d) => (
                <li key={d.key} className="flex items-center justify-between py-2.5">
                  <span className="text-sm font-semibold tracking-wide text-foreground/80">{d.label}</span>
                  <span
                    className={`text-sm font-bold tabular-nums tracking-wider ${
                      d.total > 0 ? "text-emerald-500" : d.total < 0 ? "text-destructive" : "text-muted-foreground"
                    }`}
                  >
                    {d.total > 0 ? "+" : d.total < 0 ? "−" : ""} {fmt(Math.abs(d.total))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  label, value, icon: Icon, tone,
}: {
  label: string;
  value: string;
  icon: typeof ArrowUpCircle;
  tone: "success" | "destructive" | "primary";
}) {
  const toneClass =
    tone === "success" ? "text-success bg-success/10"
    : tone === "destructive" ? "text-destructive bg-destructive/10"
    : "text-primary bg-primary/10";
  return (
    <Card className="rounded-2xl p-4">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</span>
        <div className={`h-8 w-8 rounded-xl grid place-items-center ${toneClass}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
    </Card>
  );
}
