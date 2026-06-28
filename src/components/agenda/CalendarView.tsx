import { AgendaEvent } from '@/hooks/useAgenda'

interface Props {
  events: AgendaEvent[]
  onDelete: (id: string) => void
}

const fmt = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function CalendarView({ events, onDelete }: Props) {
  if (events.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        Nenhum evento cadastrado ainda.
      </div>
    )
  }

  // Agrupar por data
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
            {/* Cabeçalho do dia */}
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
              {dayEvents.map(event => (
                <div
                  key={event.id}
                  className={`flex items-start justify-between p-3 border rounded-xl bg-card hover:bg-muted/40 transition-colors ${isPast ? 'opacity-60' : ''}`}
                >
                  <div className="flex gap-3 items-start">
                    {/* Horário */}
                    <div className="flex flex-col items-center min-w-[44px]">
                      <span className="text-sm font-bold tabular-nums text-primary">{event.time}</span>
                    </div>

                    {/* Conteúdo */}
                    <div className="flex flex-col gap-0.5">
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

                  <button
                    onClick={() => onDelete(event.id)}
                    className="text-xs text-destructive hover:underline ml-4 flex-shrink-0 mt-0.5"
                  >
                    Remover
                  </button>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
