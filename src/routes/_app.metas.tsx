import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { useAgenda } from "@/hooks/useAgenda";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, addMonths, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Target, TrendingUp, CalendarDays } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/metas")({
  component: MetasPage,
});

const fmt = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function MetasPage() {
  const { userId } = useApp();
  const qc = useQueryClient();
  const now = new Date();
  const [monthKey, setMonthKey] = useState(() => format(now, "yyyy-MM"));
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);

  const { getMonthlyForecast } = useAgenda();
  const forecast = getMonthlyForecast(monthKey);

  const monthOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    for (let i = -12; i <= 12; i++) {
      const d = addMonths(now, i);
      opts.push({ value: format(d, "yyyy-MM"), label: format(d, "MMMM 'de' yyyy", { locale: ptBR }) });
    }
    return opts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [yy, mm] = monthKey.split("-").map(Number);
  const mStart = startOfMonth(new Date(yy, mm - 1, 1));
  const mEnd = endOfMonth(mStart);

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

  const { data: txs = [] } = useQuery({
    queryKey: ["dashboard", userId, monthKey],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .gte("date", format(mStart, "yyyy-MM-dd"))
        .lte("date", format(mEnd, "yyyy-MM-dd"));
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    setTarget(goal?.revenue_target ? String(goal.revenue_target) : "");
  }, [goal]);

  const income = txs.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const targetNum = Number(goal?.revenue_target ?? 0);

  // Progresso considera realizado + previsto
  const combined = income + forecast;
  const progress = targetNum > 0 ? Math.min(100, (income / targetNum) * 100) : 0;
  const progressWithForecast = targetNum > 0 ? Math.min(100, (combined / targetNum) * 100) : 0;
  const remaining = Math.max(0, targetNum - combined);

  const save = async () => {
    if (!userId) return;
    const value = parseFloat(target.replace(",", "."));
    if (!value || value <= 0) return toast.error("Informe uma meta válida");
    setSaving(true);
    const { error } = await supabase.from("monthly_goals").upsert(
      { user_id: userId, month: monthKey, revenue_target: value },
      { onConflict: "user_id,month" }
    );
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Meta salva");
    qc.invalidateQueries({ queryKey: ["goal"] });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Metas do Mês</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Defina quanto quer faturar e acompanhe seu progresso em tempo real.
          </p>
        </div>
        <Select value={monthKey} onValueChange={setMonthKey}>
          <SelectTrigger className="rounded-xl h-11 sm:w-56 capitalize"><SelectValue /></SelectTrigger>
          <SelectContent className="max-h-80">
            {monthOptions.map((o) => (
              <SelectItem key={o.value} value={o.value} className="capitalize">{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>

      {/* Definir meta */}
      <Card className="rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary grid place-items-center">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Meta de faturamento</p>
            <p className="capitalize text-sm">{format(mStart, "MMMM 'de' yyyy", { locale: ptBR })}</p>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Quanto você quer faturar este mês? (R$)</Label>
          <div className="flex gap-2">
            <Input
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="0,00"
              className="rounded-xl h-12 text-lg font-bold"
            />
            <Button onClick={save} disabled={saving} className="rounded-xl h-12 px-6">
              {saving ? "Salvando…" : "Salvar"}
            </Button>
          </div>
        </div>
      </Card>

      {/* Progresso com previsão da agenda */}
      <Card className="rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-success" />
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Progresso</span>
          </div>
          <span className="text-sm font-bold tabular-nums">{progress.toFixed(0)}%</span>
        </div>

        {/* Barra de progresso: realizado + previsto */}
        <div className="space-y-1.5">
          <div className="h-4 rounded-full bg-muted overflow-hidden relative">
            {/* Realizado */}
            <div
              className="absolute h-full rounded-full bg-gradient-to-r from-success to-success/70 transition-all duration-700"
              style={{ width: `${progress}%` }}
            />
            {/* Previsto (agenda) */}
            {forecast > 0 && (
              <div
                className="absolute h-full rounded-full bg-blue-400/40 transition-all duration-700"
                style={{ left: `${progress}%`, width: `${Math.min(progressWithForecast - progress, 100 - progress)}%` }}
              />
            )}
          </div>
          {forecast > 0 && (
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="inline-block h-2 w-2 rounded-full bg-success/70" /> Realizado
              <span className="inline-block h-2 w-2 rounded-full bg-blue-400/60 ml-1" /> Previsto (agenda)
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Faturado</p>
            <p className="text-lg font-bold tabular-nums tracking-tight text-success">{fmt(income)}</p>
          </div>
          {forecast > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Previsto</p>
              <p className="text-lg font-bold tabular-nums tracking-tight text-blue-400">{fmt(forecast)}</p>
            </div>
          )}
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Meta</p>
            <p className="text-lg font-bold tabular-nums tracking-tight">{targetNum > 0 ? fmt(targetNum) : "—"}</p>
          </div>
          {targetNum > 0 && remaining > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Faltam</p>
              <p className="text-lg font-bold tabular-nums tracking-tight text-destructive">{fmt(remaining)}</p>
            </div>
          )}
        </div>

        {/* Insight estratégico */}
        {targetNum > 0 && remaining > 0 && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
            <CalendarDays className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
            <p className="text-xs text-blue-300">
              Com os agendamentos previstos, você chegará a <strong>{fmt(combined)}</strong>.
              {remaining > 0
                ? ` Ainda precisará de mais ${fmt(remaining)} para bater a meta.`
                : " Sua meta já está coberta! 🎉"}
            </p>
          </div>
        )}

        {targetNum > 0 && income >= targetNum && (
          <p className="text-center text-sm font-medium text-success">
            🎉 Meta batida! Continue assim.
          </p>
        )}
      </Card>
    </div>
  );
}
