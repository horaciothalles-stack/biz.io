import { useState } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { AgendaEvent } from '@/hooks/useAgenda'
import { toast } from 'sonner'
import { ArrowUpCircle, XCircle } from 'lucide-react'

interface Props {
  events: AgendaEvent[]
  onDelete: (id: string) => void
}

const fmt = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function CalendarView({ events, onDelete }: Props) {
  const [launching, setLaunching] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [launched, setLaunched] = useState<Set<string>>(new Set())

 async function launchAsTransaction(event: AgendaEvent) {
  if (launched.has(event.id)) return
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

    // Atualiza booking para concluído
    await supabase
      .from('bookings')
      .update({ status: 'completed' })
      .eq('agenda_event_id', event.id)

    // Remove da agenda → sai da previsão
    await supabase.from('agenda_events').delete().eq('id', event.id)

    onDelete(event.id)
    toast.success('Lançado no financeiro!')
  } catch (err) {
    console.error(err)
    toast.error('Erro ao lançar. Tente novamente.')
  } finally {
    setLaunching(null)
  }
}

      if (error) throw error

      setLaunched(prev => new Set(prev).add(event.id))
      toast.success('Lançado no financeiro!')
    } catch (err) {
      console.error(err)
      toast.error('Erro ao lançar. Tente novamente.')
    } finally {
      setLaunching(null)
    }
  }

  async function cancelBooking(event: AgendaEvent) {
    if (!confirm(`Cancelar o atendimento de ${event.client_name || event.title}?`)) return
    setCancelling(event.id)
    try {
      // Cancela o booking vinculado
      await supabase
        .from('bookings')
        .update({ status: 'cancelled' })
        .eq('agenda_event_id', event.id)

      // Deleta o evento da agenda (libera slot e some da previsão)
      await supabase
        .from('agenda_events')
        .delete()
        .eq('id', event.id)

      onDelete(event.id)
      toast.success('Atendimento cancelado e horário liberado.')
    } catch (err) {
      console.error(err)
      toast.error('Erro ao cancelar. Tente novamente.')
    } finally {
      setCancelling(null)
    }
  }

  if (events.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        Nenhum evento cadastrado ainda.
      </div>
    )
  }

  const grouped = events.reduce<Record<string, AgendaEvent[]>>((acc, e) => {
    if (!acc[e.date]) acc[e.date] = []
    acc[e.date].push(e)
    return acc
  }, {})

  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="flex flex-col gap-6">
      {Object.entries(grouped).map(([date, dayEvents]) => {
        const isPast = date < today
        const dateLabel = new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', {
          weekday: 'long',
          day: '2-digit',
          month: 'long',
        })
        const dayTotal = dayEvents.reduce((s, e) => s + Number(e.value), 0)

        return (
          <div key={date}>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-bold uppercase tracking-wider capitalize ${isPast ? 'text-muted-foreground' : 'text-foreground'}`}>
                {dateLabel}
              </span>
              {dayTotal > 0 && (
                <span className={`text-xs font-semibold tabular-nums ${isPast ? 'text-muted-foreground' : 'text-emerald-500'}`}>
                  {fmt(dayTotal)}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {dayEvents.map(event => {
                const isLaunched = launched.has(event.id)
                const isLaunching = launching === event.id
                const isCancelling = cancelling === event.id

                return (
                  <div
                    key={event.id}
                    className={`flex items-start justify-between p-3 border rounded-xl bg-card hover:bg-muted/40 transition-colors ${isPast ? 'opacity-60' : ''}`}
                  >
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
                          <span className="text-xs text-muted-foreground mt-1">{event.description}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 ml-3 flex-shrink-0">
                      {/* Botão lançar — aparece em qualquer evento com valor */}
                      {event.value > 0 && (
                        <button
                          onClick={() => launchAsTransaction(event)}
                          disabled={isLaunched || isLaunching}
                          className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                            isLaunched
                              ? 'bg-emerald-500/10 text-emerald-500 cursor-default'
                              : 'bg-blue-500/10 text-blue-400 hover:bg-blue-500/20'
                          }`}
                        >
                          <ArrowUpCircle className="h-3 w-3" />
                          {isLaunching ? 'Lançando…' : isLaunched ? 'Lançado ✓' : 'Lançar'}
                        </button>
                      )}

                      {/* Botão cancelar — só para eventos futuros/hoje */}
                      {!isPast && (
                        <button
                          onClick={() => cancelBooking(event)}
                          disabled={isCancelling}
                          className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg font-medium bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                        >
                          <XCircle className="h-3 w-3" />
                          {isCancelling ? 'Cancelando…' : 'Cancelar'}
                        </button>
                      )}

                      {/* Botão remover — sempre disponível */}
                      <button
                        onClick={() => onDelete(event.id)}
                        className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
