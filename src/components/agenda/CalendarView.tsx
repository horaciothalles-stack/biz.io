import { useState } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { AgendaEvent } from '@/hooks/useAgenda'
import { toast } from 'sonner'
import { ArrowUpCircle, XCircle, CheckCircle2, Ban } from 'lucide-react'

interface HistoryEvent extends AgendaEvent {
  _status: 'completed' | 'cancelled'
}

interface Props {
  events: AgendaEvent[]
  onDelete: (id: string) => void
}

const fmt = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const dateLabel = (date: string) =>
  new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  })

export function CalendarView({ events, onDelete }: Props) {
  const [tab, setTab] = useState<'agenda' | 'historico'>('agenda')
  const [launching, setLaunching] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [history, setHistory] = useState<HistoryEvent[]>([])

  const today = new Date().toISOString().slice(0, 10)

  async function launchAsTransaction(event: AgendaEvent) {
    setLaunching(event.id)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Não autenticado')

      const { error } = await supabase.from('transactions').insert({
        user_id: user.id,
        type: 'income',
        amount: event.value,
        description: event.client_name
          ? `${event.service || event.title} — ${event.client_name}`
          : event.service || event.title,
        category: 'Atendimento',
        date: event.date,
      })
      if (error) throw error

      await supabase
        .from('bookings')
        .update({ status: 'completed' })
        .eq('agenda_event_id', event.id)

      await supabase.from('agenda_events').delete().eq('id', event.id)

      setHistory(h => [...h, { ...event, _status: 'completed' }])
      onDelete(event.id)
      toast.success('Lançado no financeiro!')
    } catch (err) {
      console.error(err)
      toast.error('Erro ao lançar. Tente novamente.')
    } finally {
      setLaunching(null)
    }
  }

  async function cancelEvent(event: AgendaEvent) {
    if (!confirm(`Cancelar o atendimento de ${event.client_name || event.title}?`)) return
    setCancelling(event.id)
    try {
      await supabase
        .from('bookings')
        .update({ status: 'cancelled' })
        .eq('agenda_event_id', event.id)

      await supabase.from('agenda_events').delete().eq('id', event.id)

      setHistory(h => [...h, { ...event, _status: 'cancelled' }])
      onDelete(event.id)
      toast.success('Atendimento cancelado e horário liberado.')
    } catch (err) {
      console.error(err)
      toast.error('Erro ao cancelar. Tente novamente.')
    } finally {
      setCancelling(null)
    }
  }

  function groupByDate(list: AgendaEvent[]) {
    return list.reduce<Record<string, AgendaEvent[]>>((acc, e) => {
      if (!acc[e.date]) acc[e.date] = []
      acc[e.date].push(e)
      return acc
    }, {})
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-xl w-fit">
        <button
          onClick={() => setTab('agenda')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
            tab === 'agenda'
              ? 'bg-background shadow-sm text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Agendamentos
          {events.length > 0 && (
            <span className="ml-2 text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full">
              {events.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab('historico')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
            tab === 'historico'
              ? 'bg-background shadow-sm text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Histórico
          {history.length > 0 && (
            <span className="ml-2 text-xs bg-muted-foreground/20 text-muted-foreground px-1.5 py-0.5 rounded-full">
              {history.length}
            </span>
          )}
        </button>
      </div>

      {/* Aba: Agendamentos ativos */}
      {tab === 'agenda' && (
        <>
          {events.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              Nenhum agendamento ativo.
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {Object.entries(groupByDate(events)).map(([date, dayEvents]) => {
                const isPast = date < today
                const dayTotal = dayEvents.reduce((s, e) => s + Number(e.value), 0)
                return (
                  <div key={date}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-xs font-bold uppercase tracking-wider capitalize ${isPast ? 'text-muted-foreground' : 'text-foreground'}`}>
                        {dateLabel(date)}
                      </span>
                      {dayTotal > 0 && (
                        <span className={`text-xs font-semibold tabular-nums ${isPast ? 'text-muted-foreground' : 'text-emerald-500'}`}>
                          {fmt(dayTotal)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      {dayEvents.map(event => (
                        <EventCard
                          key={event.id}
                          event={event}
                          isPast={isPast}
                          launching={launching === event.id}
                          cancelling={cancelling === event.id}
                          onLaunch={() => launchAsTransaction(event)}
                          onCancel={() => cancelEvent(event)}
                          onRemove={() => onDelete(event.id)}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Aba: Histórico */}
      {tab === 'historico' && (
        <>
          {history.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              Nenhum registro no histórico ainda.
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {Object.entries(
                history.reduce<Record<string, HistoryEvent[]>>((acc, e) => {
                  if (!acc[e.date]) acc[e.date] = []
                  acc[e.date].push(e)
                  return acc
                }, {})
              ).sort(([a], [b]) => b.localeCompare(a)).map(([date, dayEvents]) => (
                <div key={date}>
                  <div className="mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider capitalize text-muted-foreground">
                      {dateLabel(date)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {(dayEvents as HistoryEvent[]).map(event => (
                      <div
                        key={event.id}
                        className={`flex items-start justify-between p-3 border rounded-xl transition-colors opacity-70 ${
                          event._status === 'completed'
                            ? 'border-emerald-500/20 bg-emerald-500/5'
                            : 'border-destructive/20 bg-destructive/5'
                        }`}
                      >
                        <div className="flex gap-3 items-start flex-1 min-w-0">
                          <div className="flex flex-col items-center min-w-[44px]">
                            <span className="text-sm font-bold tabular-nums text-muted-foreground">{event.time}</span>
                          </div>
                          <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                            <span className="font-semibold text-sm">{event.title}</span>
                            {event.client_name && (
                              <span className="text-xs text-muted-foreground">👤 {event.client_name}</span>
                            )}
                            {event.service && (
                              <span className="text-xs text-muted-foreground">🛠 {event.service}</span>
                            )}
                            {event.value > 0 && (
                              <span className={`text-xs font-semibold tabular-nums ${event._status === 'completed' ? 'text-emerald-500' : 'text-muted-foreground line-through'}`}>
                                {fmt(event.value)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="ml-3 flex-shrink-0">
                          {event._status === 'completed' ? (
                            <span className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 font-medium">
                              <CheckCircle2 className="h-3 w-3" /> Realizado
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-destructive/10 text-destructive font-medium">
                              <Ban className="h-3 w-3" /> Cancelado
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function EventCard({
  event, isPast, launching, cancelling, onLaunch, onCancel, onRemove,
}: {
  event: AgendaEvent
  isPast: boolean
  launching: boolean
  cancelling: boolean
  onLaunch: () => void
  onCancel: () => void
  onRemove: () => void
}) {
  const fmt = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  return (
    <div className={`flex items-start justify-between p-3 border rounded-xl bg-card hover:bg-muted/40 transition-colors ${isPast ? 'opacity-70' : ''}`}>
      <div className="flex gap-3 items-start flex-1 min-w-0">
        <div className="flex flex-col items-center min-w-[44px]">
          <span className="text-sm font-bold tabular-nums text-primary">{event.time}</span>
        </div>
        <div className="flex flex-col gap-0.5 flex-1 min-w-0">
          <span className="font-semibold text-sm">{event.title}</span>
          {event.client_name && (
            <span className="text-xs text-muted-foreground">👤 {event.client_name}</span>
          )}
          {event.service && (
            <span className="text-xs text-muted-foreground">🛠 {event.service}</span>
          )}
          {event.value > 0 && (
            <span className="text-xs font-semibold text-emerald-500 tabular-nums">{fmt(event.value)}</span>
          )}
          {event.description && (
            <span className="text-xs text-muted-foreground mt-1 truncate">{event.description}</span>
          )}
        </div>
      </div>

      <div className="flex flex-col items-end gap-1.5 ml-3 flex-shrink-0">
        {event.value > 0 && (
          <button
            onClick={onLaunch}
            disabled={launching}
            className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg font-medium bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors disabled:opacity-50"
          >
            <ArrowUpCircle className="h-3 w-3" />
            {launching ? 'Lançando…' : 'Lançar'}
          </button>
        )}
        <button
          onClick={onCancel}
          disabled={cancelling}
          className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg font-medium bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors disabled:opacity-50"
        >
          <XCircle className="h-3 w-3" />
          {cancelling ? 'Cancelando…' : 'Cancelar'}
        </button>
        <button
          onClick={onRemove}
          className="text-xs text-muted-foreground hover:text-destructive transition-colors"
        >
          Remover
        </button>
      </div>
    </div>
  )
}
