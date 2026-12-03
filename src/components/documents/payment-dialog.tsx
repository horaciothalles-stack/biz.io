import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { registerPayment } from "@/lib/documents-api";
import {
  docLabel,
  fmtMoney,
  parseDecimal,
  round2,
  todayISO,
  type DocRecord,
} from "@/lib/documents";

export function PaymentDialog({
  order,
  onClose,
  onDone,
}: {
  order: DocRecord | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { userId } = useApp();
  const remaining = order ? round2(Math.max(0, order.total - Number(order.amount_paid || 0))) : 0;

  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
  const incomeCats = categories.filter((c) => c.type === "income");

  useEffect(() => {
    if (order) {
      setAmount(String(remaining).replace(".", ","));
      setDate(todayISO());
    }
  }, [order, remaining]);

  useEffect(() => {
    if (incomeCats.length && !incomeCats.find((c) => c.name === category))
      setCategory(incomeCats[0].name);
  }, [incomeCats, category]);

  const submit = async () => {
    if (!order || !userId) return;
    const value = parseDecimal(amount);
    if (!Number.isFinite(value) || value <= 0) return toast.error("Informe um valor válido");
    if (value > remaining + 0.005)
      return toast.error(`O valor passa do restante (${fmtMoney(remaining)})`);
    if (!category) return toast.error("Selecione uma categoria");
    setSaving(true);
    try {
      await registerPayment({ userId, order, amount: round2(value), date, category });
      toast.success("Pagamento registrado e lançado no financeiro");
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível registrar o pagamento");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!order} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>Registrar pagamento</DialogTitle>
          <DialogDescription>
            {order ? `${docLabel("order", order.number)} · ${order.client_name}` : ""}
            <br />
            Restante a receber: <strong>{fmtMoney(remaining)}</strong>. O valor entra
            automaticamente como entrada no seu extrato.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Valor recebido (R$)</Label>
            <Input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              className="rounded-xl h-11 font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Data</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-xl h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="rounded-xl h-11">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  {incomeCats.map((c) => (
                    <SelectItem key={c.id} value={c.name}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button className="rounded-xl" onClick={submit} disabled={saving}>
            {saving ? "Registrando…" : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
