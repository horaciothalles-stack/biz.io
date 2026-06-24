import { useState } from 'react'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { CalendarIcon } from 'lucide-react'
import { AgendaEvent } from '@/hooks/useAgenda'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'

interface Props {
  onSave: (event: Omit<AgendaEvent, 'id' | 'user_id'>) => void
  onCancel: () => void
}

export function EventForm({ onSave, onCancel }: Props) {
  const [title, setTitle] = useState('')
  const [clientName, setClientName] = useState('')
  const [service, setService] = useState('')
  const [value, setValue] = useState('')
  const [date, setDate] = useState<Date | undefined>(undefined)
  const [time, setTime] = useState('')
  const [description, setDescription] = useState('')
  const [open, setOpen] = useState(false)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title || !date || !time) return
    onSave({
      title,
      date: format(date, 'yyyy-MM-dd'),
      time,
      description,
      client_name: clientName,
      service,
      value: parseFloat(value.replace(',', '.')) || 0,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-4 border rounded-xl bg-card">
      <h3 className="font-medium text-base">Novo evento</h3>

      <input
        className="border rounded-xl px-3 py-2 text-sm bg-background"
        placeholder="Título do evento"
        value={title}
        onChange={e => setTitle(e.target.value)}
        required
      />

      <div className="grid grid-cols-2 gap-2">
        <input
          className="border rounded-xl px-3 py-2 text-sm bg-background"
          placeholder="Nome do cliente"
          value={clientName}
          onChange={e => setClientName(e.target.value)}
        />
        <input
          className="border rounded-xl px-3 py-2 text-sm bg-background"
          placeholder="Serviço"
          value={service}
          onChange={e => setService(e.target.value)}
        />
      </div>

      <input
        className="border rounded-xl px-3 py-2 text-sm bg-background"
        placeholder="Valor do atendimento (R$)"
        inputMode="decimal"
        value={value}
        onChange={e => setValue(e.target.value)}
      />

      <div className="flex gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="flex-1 justify-start rounded-xl text-sm font-normal"
            >
              <CalendarIcon className="h-4 w-4 mr-2 opacity-50" />
              {date
                ? format(date, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                : 'Selecionar data'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={date}
              onSelect={(d) => { setDate(d); setOpen(false) }}
              locale={ptBR}
              initialFocus
            />
          </PopoverContent>
        </Popover>

        <input
          type="time"
          className="border rounded-xl px-3 py-2 text-sm bg-background w-32"
          value={time}
          onChange={e => setTime(e.target.value)}
          required
        />
      </div>

      <textarea
        className="border rounded-xl px-3 py-2 text-sm bg-background resize-none"
        placeholder="Observações (opcional)"
        rows={2}
        value={description}
        onChange={e => setDescription(e.target.value)}
      />

      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm rounded-xl border hover:bg-muted"
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="px-4 py-2 text-sm rounded-xl bg-primary text-primary-foreground hover:opacity-90"
        >
          Salvar
        </button>
      </div>
    </form>
  )
}
