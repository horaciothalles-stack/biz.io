import { useState } from 'react'
import { AgendaEvent } from '@/hooks/useAgenda'

interface Props {
  onSave: (event: Omit<AgendaEvent, 'id' | 'user_id'>) => void
  onCancel: () => void
}

export function EventForm({ onSave, onCancel }: Props) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [description, setDescription] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title || !date || !time) return
    onSave({ title, date, time, description })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-4 border rounded-lg bg-card">
      <h3 className="font-medium text-base">Novo evento</h3>

      <input
        className="border rounded px-3 py-2 text-sm bg-background"
        placeholder="Título do evento"
        value={title}
        onChange={e => setTitle(e.target.value)}
        required
      />
      <div className="flex gap-2">
        <input
          type="date"
          className="border rounded px-3 py-2 text-sm bg-background flex-1"
          value={date}
          onChange={e => setDate(e.target.value)}
          required
        />
        <input
          type="time"
          className="border rounded px-3 py-2 text-sm bg-background flex-1"
          value={time}
          onChange={e => setTime(e.target.value)}
          required
        />
      </div>
      <textarea
        className="border rounded px-3 py-2 text-sm bg-background resize-none"
        placeholder="Descrição (opcional)"
        rows={2}
        value={description}
        onChange={e => setDescription(e.target.value)}
      />

      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm rounded border hover:bg-muted"
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="px-4 py-2 text-sm rounded bg-primary text-primary-foreground hover:opacity-90"
        >
          Salvar
        </button>
      </div>
    </form>
  )
}
