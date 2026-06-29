import { useEffect, useState } from 'react'
import { supabase } from '@/integrations/supabase/client'

export interface AgendaEvent {
  id: string
  user_id: string
  title: string
  date: string
  time: string
  description: string
  client_name: string
  service: string
  value: number
}

export function useAgenda() {
  const [events, setEvents] = useState<AgendaEvent[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchEvents()
  }, [])

  async function fetchEvents() {
    setLoading(true)
    const { data, error } = await supabase
      .from('agenda_events')
      .select('*')
      .order('date', { ascending: true })
      .order('time', { ascending: true })

    if (!error && data) setEvents(data as AgendaEvent[])
    setLoading(false)
  }

  async function addEvent(event: Omit<AgendaEvent, 'id' | 'user_id'>) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data, error } = await supabase
      .from('agenda_events')
      .insert({ ...event, user_id: user.id })
      .select()
      .single()

    if (!error && data) setEvents(prev => [...prev, data as AgendaEvent])
  }

  async function deleteEvent(id: string) {
    // 1. Cancela o booking vinculado (libera o horário na página pública)
    await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('agenda_event_id', id)

    // 2. Deleta o evento da agenda
    await supabase.from('agenda_events').delete().eq('id', id)
    setEvents(prev => prev.filter(e => e.id !== id))
  }

  function getMonthlyForecast(monthKey: string): number {
    const today = new Date().toISOString().slice(0, 10)
    return events
      .filter(e => e.date.startsWith(monthKey) && e.date >= today && e.value > 0)
      .reduce((sum, e) => sum + Number(e.value), 0)
  }

  return { events, loading, addEvent, deleteEvent, refetch: fetchEvents, getMonthlyForecast }
}
