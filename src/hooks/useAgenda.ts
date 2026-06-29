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

export interface HistoryEvent {
  id: string
  client_name: string
  service: string
  date: string
  time: string
  value: number
  status: 'completed' | 'cancelled'
}

export function useAgenda() {
  const [events, setEvents] = useState<AgendaEvent[]>([])
  const [history, setHistory] = useState<HistoryEvent[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchEvents()
    fetchHistory()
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

  async function fetchHistory() {
    const { data } = await supabase
      .from('bookings')
      .select('id, client_name, service, date, time, value, status')
      .in('status', ['completed', 'cancelled'])
      .order('date', { ascending: false })
    if (data) setHistory(data as HistoryEvent[])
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
    await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('agenda_event_id', id)
    await supabase.from('agenda_events').delete().eq('id', id)
    setEvents(prev => prev.filter(e => e.id !== id))
  }

  function getMonthlyForecast(monthKey: string): number {
    const today = new Date().toISOString().slice(0, 10)
    return events
      .filter(e => e.date.startsWith(monthKey) && e.date >= today && e.value > 0)
      .reduce((sum, e) => sum + Number(e.value), 0)
  }

  return { events, history, loading, addEvent, deleteEvent, refetch: fetchEvents, fetchHistory, getMonthlyForecast }
}
