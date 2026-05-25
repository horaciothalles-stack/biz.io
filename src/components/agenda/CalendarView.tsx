import { AgendaEvent } from '@/hooks/useAgenda'

interface Props {
  events: AgendaEvent[]
  onDelete: (id: string) => void
}

export function CalendarView({ events, onDelete }: Props) {
  if (events.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        Nenhum evento cadastrado ainda.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {events.map(event => (
        <div
          key={event.id}
          className="flex items-start justify-between p-3 border rounded-lg bg-card hover:bg-muted/40 transition-colors"
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-sm">{event.title}</span>
            <span className="text-xs text-muted-foreground">
              {new Date(event.date).toLocaleDateString('pt-BR')} às {event.time}
            </span>
            {event.description && (
              <span className="text-xs text-muted-foreground mt-1">{event.description}</span>
            )}
          </div>
          <button
            onClick={() => onDelete(event.id)}
            className="text-xs text-destructive hover:underline ml-4 flex-shrink-0"
          >
            Remover
          </button>
        </div>
      ))}
    </div>
  )
}
