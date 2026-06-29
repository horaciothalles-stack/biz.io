import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { useAgenda } from "@/hooks/useAgenda";
import { CalendarView } from "@/components/agenda/CalendarView";
import { EventForm } from "@/components/agenda/EventForm";

export const Route = createFileRoute("/_app/agenda")({
  component: Agenda,
});

function Agenda() {
  const { profile, loading } = useApp();
  const nav = useNavigate();
  const { events, loading: eventsLoading, addEvent, deleteEvent } = useAgenda();
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!loading && profile?.plan !== "pro" && profile?.plan !== "trial") {
      nav({ to: "/dashboard" });
    }
  }, [loading, profile, nav]);

  async function handleSave(event: Parameters<typeof addEvent>[0]) {
    await addEvent(event);
    setShowForm(false);
  }

  async function handleDelete(id: string) {
    const confirmed = window.confirm(
      "Remover este evento? Se foi agendado pelo link público, o horário voltará a ficar disponível."
    );
    if (!confirmed) return;
    await deleteEvent(id);
  }

  if (loading) return null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Agenda</h1>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 text-sm rounded-xl bg-bizio-gradient text-white font-semibold hover:opacity-90 transition-opacity"
        >
          + Novo evento
        </button>
      </div>

      {showForm && (
        <EventForm
          onSave={handleSave}
          onCancel={() => setShowForm(false)}
        />
      )}

      {eventsLoading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : (
        <CalendarView events={events} onDelete={handleDelete} />
      )}
    </div>
  );
}
