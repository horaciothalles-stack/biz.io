import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { format, addDays, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, Clock, CheckCircle2, ChevronLeft, ChevronRight, Check } from "lucide-react";

export const Route = createFileRoute("/agendar/$slug")({
  component: BookingPage,
});

interface BookingSettings {
  user_id: string;
  available_days: number[];
  open_time: string;
  close_time: string;
  slot_duration: number;
  max_per_slot: number;
  whatsapp: string;
  active: boolean;
}

interface Profile {
  user_id: string;
  business_name: string;
  logo_url: string | null;
  theme_color: string;
}

interface Product {
  id: string;
  name: string;
  price: number;
}

function generateSlots(openTime: string, closeTime: string, durationMin: number): string[] {
  const slots: string[] = [];
  const [oh, om] = openTime.split(":").map(Number);
  const [ch, cm] = closeTime.split(":").map(Number);
  let cur = oh * 60 + om;
  const end = ch * 60 + cm;
  while (cur + durationMin <= end) {
    const h = Math.floor(cur / 60);
    const m = cur % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    cur += durationMin;
  }
  return slots;
}

// Converte hex para rgb para usar em rgba()
function hexToRgb(hex: string): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

const fmtCurrency = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function BookingPage() {
  const { slug } = Route.useParams();
  const [settings, setSettings] = useState<BookingSettings | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<Profile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<"date" | "time" | "form" | "done">("date");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [takenSlots, setTakenSlots] = useState<Record<string, number>>({});
  const [selectedServices, setSelectedServices] = useState<Product[]>([]);
  const [form, setForm] = useState({ name: "", email: "", whatsapp: "" });
  const [submitting, setSubmitting] = useState(false);
  const [calendarOffset, setCalendarOffset] = useState(0);

  useEffect(() => {
    async function load() {
      setLoading(true);
      let profileData: Profile | null = null;

      const { data: bySlug } = await supabase
        .from("profiles")
        .select("user_id, business_name, logo_url, theme_color")
        .eq("slug", slug)
        .maybeSingle();

      if (bySlug) {
        profileData = bySlug as Profile;
      } else {
        const { data: byId } = await supabase
          .from("profiles")
          .select("user_id, business_name, logo_url, theme_color")
          .eq("user_id", slug)
          .maybeSingle();
        profileData = byId as Profile | null;
      }

      if (!profileData) { setLoading(false); return; }
      setOwnerProfile(profileData);

      const { data: settingsData } = await supabase
        .from("booking_settings")
        .select("*")
        .eq("user_id", profileData.user_id)
        .maybeSingle();
      if (!settingsData) { setSettings(null); setLoading(false); return; }
      setSettings(settingsData as BookingSettings);

      const { data: productsData } = await supabase
        .from("products")
        .select("id, name, price")
        .eq("user_id", profileData.user_id)
        .order("name");
      setProducts((productsData || []) as Product[]);

      setLoading(false);
    }
    load();
  }, [slug]);

  useEffect(() => {
    if (!settings || !ownerProfile) return;
    const today = format(new Date(), "yyyy-MM-dd");
    const future = format(addDays(new Date(), 60), "yyyy-MM-dd");
    supabase
      .from("bookings")
      .select("date, time")
      .eq("owner_id", ownerProfile.user_id)
      .gte("date", today)
      .lte("date", future)
      .not("status", "in", '("cancelled","no_show")')
      .then(({ data }) => {
        const counts: Record<string, number> = {};
        (data || []).forEach(b => {
          const key = `${b.date}-${b.time}`;
          counts[key] = (counts[key] || 0) + 1;
        });
        setTakenSlots(counts);
      });
  }, [settings, ownerProfile]);

  const availableDates = useMemo(() => {
    if (!settings) return [];
    const dates: Date[] = [];
    const today = startOfDay(new Date());
    for (let i = 1; i <= 60 && dates.length < 28; i++) {
      const d = addDays(today, i);
      if (settings.available_days.includes(d.getDay())) dates.push(d);
    }
    return dates;
  }, [settings]);

  const weekDates = useMemo(() => {
    const start = calendarOffset * 7;
    return availableDates.slice(start, start + 7);
  }, [availableDates, calendarOffset]);

  const slots = useMemo(() => {
    if (!settings) return [];
    return generateSlots(settings.open_time, settings.close_time, settings.slot_duration);
  }, [settings]);

  const isSlotFull = (time: string) => {
    if (!settings || !selectedDate) return false;
    const key = `${selectedDate}-${time}`;
    return (takenSlots[key] || 0) >= settings.max_per_slot;
  };

  const totalValue = useMemo(() => selectedServices.reduce((s, p) => s + p.price, 0), [selectedServices]);

  const toggleService = (product: Product) => {
    setSelectedServices(prev =>
      prev.find(p => p.id === product.id)
        ? prev.filter(p => p.id !== product.id)
        : [...prev, product]
    );
  };

  const submit = async () => {
    if (!ownerProfile || !settings) return;
    if (!form.name.trim() || !form.email.trim() || !form.whatsapp.trim()) return;
    setSubmitting(true);

    const serviceLabel = selectedServices.map(s => s.name).join(", ") || "Atendimento";
    const cleanWhatsapp = form.whatsapp.replace(/\D/g, "");

    try {
      const { data: agendaData, error: agendaError } = await supabase
        .from("agenda_events")
        .insert({
          user_id: ownerProfile.user_id,
          title: serviceLabel,
          date: selectedDate,
          time: selectedTime,
          description: `Agendado pelo link público. WhatsApp: ${cleanWhatsapp}`,
          client_name: form.name,
          service: serviceLabel,
          value: totalValue,
        })
        .select("id")
        .single();

      if (agendaError) throw agendaError;

      const { error: bookingError } = await supabase
        .from("bookings")
        .insert({
          owner_id: ownerProfile.user_id,
          client_name: form.name,
          client_email: form.email.toLowerCase().trim(),
          client_whatsapp: cleanWhatsapp,
          service: serviceLabel,
          date: selectedDate,
          time: selectedTime,
          status: "pending",
          agenda_event_id: agendaData.id,
          value: totalValue,
        });

      if (bookingError) {
        if (bookingError.code === "23505") {
          alert("Este horário acabou de ser preenchido. Por favor, escolha outro.");
          setStep("time");
          return;
        }
        throw bookingError;
      }

      await supabase.from("clients").insert({
        user_id: ownerProfile.user_id,
        name: form.name,
        phone: cleanWhatsapp,
        email: form.email.toLowerCase().trim(),
        whatsapp: cleanWhatsapp,
        last_appointment: selectedDate,
      });

      setStep("done");
    } catch (err) {
      console.error("Erro ao confirmar:", err);
      alert("Erro ao confirmar agendamento. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappConfirmUrl = useMemo(() => {
    if (!settings?.whatsapp || !selectedDate || !selectedTime) return "";
    const dateLabel = format(new Date(selectedDate + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR });
    const serviceLabel = selectedServices.length > 0 ? selectedServices.map(s => s.name).join(", ") : "atendimento";
    const msg = encodeURIComponent(
      `Olá! Acabei de agendar um horário para ${serviceLabel} no dia ${dateLabel} às ${selectedTime}. Pode confirmar?`
    );
    return `https://wa.me/${settings.whatsapp.replace(/\D/g, "")}?text=${msg}`;
  }, [settings?.whatsapp, selectedDate, selectedTime, selectedServices]);

  // Cor da marca do dono — fallback para laranja do biz.io
  const brand = ownerProfile?.theme_color || "#F2490C";
  const brandRgb = hexToRgb(brand);

  // CSS variables aplicadas inline para whitelabel total
  const brandVars = {
    "--brand": brand,
    "--brand-rgb": brandRgb,
  } as React.CSSProperties;

  if (loading) return (
    <div className="min-h-screen bg-[#0D0D0D] flex items-center justify-center">
      <p className="text-white/40 text-sm">Carregando…</p>
    </div>
  );

  if (!ownerProfile || !settings) return (
    <div className="min-h-screen bg-[#0D0D0D] flex items-center justify-center p-4">
      <p className="text-white/40 text-sm text-center">Página de agendamento não encontrada.</p>
    </div>
  );

  if (!settings.active) return (
    <div className="min-h-screen bg-[#0D0D0D] flex items-center justify-center p-4" style={brandVars}>
      <div className="text-center space-y-3">
        {ownerProfile.logo_url
          ? <img src={ownerProfile.logo_url} alt={ownerProfile.business_name} className="h-20 w-20 rounded-full mx-auto object-cover" />
          : <div className="h-20 w-20 rounded-full mx-auto flex items-center justify-center text-white font-bold text-2xl" style={{ backgroundColor: brand }}>{ownerProfile.business_name[0]}</div>
        }
        <p className="text-white font-semibold">{ownerProfile.business_name}</p>
        <p className="text-white/40 text-sm">Agendamento temporariamente indisponível.</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0D0D0D] flex flex-col items-center py-8 px-4" style={brandVars}>
      {/* Header com identidade do dono */}
      <div className="flex flex-col items-center gap-3 mb-8">
        {ownerProfile.logo_url
          ? <img src={ownerProfile.logo_url} alt={ownerProfile.business_name} className="h-20 w-20 rounded-full object-cover ring-2" style={{ ringColor: brand }} />
          : <div className="h-20 w-20 rounded-full flex items-center justify-center text-white font-bold text-2xl" style={{ backgroundColor: brand }}>{ownerProfile.business_name[0]}</div>
        }
        <h1 className="text-white font-bold text-xl">{ownerProfile.business_name}</h1>
        <p className="text-white/40 text-sm">Agende seu horário</p>
      </div>

      <div className="w-full max-w-md">
        {/* STEP: data */}
        {step === "date" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-white font-semibold flex items-center gap-2">
                <CalendarDays className="h-4 w-4" style={{ color: brand }} /> Escolha uma data
              </h2>
              <div className="flex gap-1">
                <button onClick={() => setCalendarOffset(v => Math.max(0, v - 1))} disabled={calendarOffset === 0} className="p-1.5 rounded-lg text-white/40 hover:text-white disabled:opacity-20">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button onClick={() => setCalendarOffset(v => v + 1)} disabled={(calendarOffset + 1) * 7 >= availableDates.length} className="p-1.5 rounded-lg text-white/40 hover:text-white disabled:opacity-20">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {weekDates.map(d => {
                const key = format(d, "yyyy-MM-dd");
                return (
                  <button key={key} onClick={() => { setSelectedDate(key); setStep("time"); }}
                    className="p-4 rounded-xl border border-white/10 bg-[#161616] transition-all text-left hover:opacity-90"
                    style={{ ["--tw-border-opacity" as string]: "1" }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLElement).style.borderColor = brand;
                      (e.currentTarget as HTMLElement).style.backgroundColor = `rgba(${brandRgb}, 0.1)`;
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.1)";
                      (e.currentTarget as HTMLElement).style.backgroundColor = "#161616";
                    }}
                  >
                    <p className="text-white/50 text-xs capitalize">{format(d, "EEE", { locale: ptBR })}</p>
                    <p className="text-white font-bold text-lg">{format(d, "dd")}</p>
                    <p className="text-white/50 text-xs capitalize">{format(d, "MMMM", { locale: ptBR })}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP: horário */}
        {step === "time" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <button onClick={() => setStep("date")} className="text-white/40 hover:text-white">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <h2 className="text-white font-semibold flex items-center gap-2">
                <Clock className="h-4 w-4" style={{ color: brand }} />
                {format(new Date(selectedDate + "T12:00:00"), "dd 'de' MMMM", { locale: ptBR })}
              </h2>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {slots.map(slot => {
                const full = isSlotFull(slot);
                return (
                  <button key={slot} disabled={full}
                    onClick={() => { setSelectedTime(slot); setStep("form"); }}
                    className={`p-3 rounded-xl border text-sm font-semibold transition-all ${full ? "border-white/5 bg-white/5 text-white/20 cursor-not-allowed" : "border-white/10 bg-[#161616] text-white"}`}
                    onMouseEnter={e => {
                      if (!full) {
                        (e.currentTarget as HTMLElement).style.borderColor = brand;
                        (e.currentTarget as HTMLElement).style.backgroundColor = `rgba(${brandRgb}, 0.1)`;
                      }
                    }}
                    onMouseLeave={e => {
                      if (!full) {
                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.1)";
                        (e.currentTarget as HTMLElement).style.backgroundColor = "#161616";
                      }
                    }}
                  >
                    {slot}
                    {full && <span className="block text-[10px] font-normal">Lotado</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP: formulário */}
        {step === "form" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <button onClick={() => setStep("time")} className="text-white/40 hover:text-white">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div>
                <h2 className="text-white font-semibold">Seus dados</h2>
                <p className="text-white/40 text-xs">{format(new Date(selectedDate + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })} às {selectedTime}</p>
              </div>
            </div>

            {products.length > 0 && (
              <div className="space-y-2">
                <p className="text-white/60 text-xs font-medium uppercase tracking-wide">Serviços (opcional)</p>
                <div className="space-y-2">
                  {products.map(product => {
                    const selected = !!selectedServices.find(s => s.id === product.id);
                    return (
                      <button key={product.id} onClick={() => toggleService(product)}
                        className="w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all"
                        style={{
                          borderColor: selected ? brand : "rgba(255,255,255,0.1)",
                          backgroundColor: selected ? `rgba(${brandRgb}, 0.1)` : "#161616",
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0"
                            style={{
                              borderColor: selected ? brand : "rgba(255,255,255,0.3)",
                              backgroundColor: selected ? brand : "transparent",
                            }}
                          >
                            {selected && <Check className="h-3 w-3 text-white" />}
                          </div>
                          <span className="text-white text-sm">{product.name}</span>
                        </div>
                        <span className="text-sm font-semibold" style={{ color: brand }}>{fmtCurrency(product.price)}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedServices.length > 0 && (
                  <div className="flex justify-between items-center px-1 pt-1">
                    <span className="text-white/50 text-xs">{selectedServices.length} serviço(s) selecionado(s)</span>
                    <span className="text-white font-semibold text-sm">{fmtCurrency(totalValue)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3">
              {[
                { placeholder: "Seu nome *", value: form.name, key: "name", type: "text" },
                { placeholder: "Seu email *", value: form.email, key: "email", type: "email" },
                { placeholder: "Seu WhatsApp * (com DDD)", value: form.whatsapp, key: "whatsapp", type: "tel" },
              ].map(field => (
                <input
                  key={field.key}
                  type={field.type}
                  inputMode={field.key === "whatsapp" ? "tel" : undefined}
                  className="w-full border border-white/10 rounded-xl px-4 py-3 text-sm bg-[#161616] text-white placeholder:text-white/30 outline-none transition-colors"
                  placeholder={field.placeholder}
                  value={field.value}
                  onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                  onFocus={e => (e.currentTarget.style.borderColor = brand)}
                  onBlur={e => (e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)")}
                />
              ))}
            </div>

            <button
              onClick={submit}
              disabled={submitting || !form.name || !form.email || !form.whatsapp}
              className="w-full py-3.5 rounded-xl text-white font-bold transition-opacity disabled:opacity-40 hover:opacity-90"
              style={{ backgroundColor: brand }}
            >
              {submitting ? "Confirmando…" : `Confirmar agendamento${totalValue > 0 ? " · " + fmtCurrency(totalValue) : ""}`}
            </button>
          </div>
        )}

        {/* STEP: confirmado */}
        {step === "done" && (
          <div className="text-center space-y-5 py-4">
            <CheckCircle2 className="h-16 w-16 mx-auto" style={{ color: brand }} />
            <div>
              <h2 className="text-white font-bold text-xl">Agendamento confirmado!</h2>
              <p className="text-white/50 text-sm mt-1">{format(new Date(selectedDate + "T12:00:00"), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })} às {selectedTime}</p>
              {totalValue > 0 && <p className="font-semibold mt-1" style={{ color: brand }}>{fmtCurrency(totalValue)}</p>}
            </div>
            {settings.whatsapp && (
              <div className="space-y-2">
                <p className="text-white/60 text-sm">Clique abaixo para confirmar com o estabelecimento pelo WhatsApp:</p>
                <a href={whatsappConfirmUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl text-white font-bold hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: brand }}
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  Confirmar pelo WhatsApp
                </a>
              </div>
            )}
            <p className="text-white/30 text-xs">Até logo, {form.name.split(" ")[0]}! 👋</p>
          </div>
        )}
      </div>
    </div>
  );
}
