import { useEffect, useState } from 'react'
import { supabase } from '@/integrations/supabase/client'

export interface AgendaEvent {
  id: string
  title: string
  date: string       // ISO: "2026-05-25"
  time: string       // "09:00"
  description: string
  user_id: string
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

    if (!error && data) setEvents(data)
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

    if (!error && data) setEvents(prev => [...prev, data])
  }

  async function deleteEvent(id: string) {
    await supabase.from('agenda_events').delete().eq('id', id)
    setEvents(prev => prev.filter(e => e.id !== id))
  }

  return { events, loading, addEvent, deleteEvent, refetch: fetchEvents }
}
