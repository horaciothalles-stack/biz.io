import { useEffect, useState } from 'react'
import { redirect } from '@remix-run/node'
import { useNavigate } from '@remix-run/react'
import { useAgenda } from '@/hooks/useAgenda'
import { CalendarView } from '@/components/agenda/CalendarView'
import { EventForm } from '@/components/agenda/EventForm'
import { requirePro } from '@/lib/planGuard'
import { supabase } from '@/integrations/supabase/client'

export default function Agenda() {
  const navigate = useNavigate()
  const { events, loading, addEvent, deleteEvent } = useAgenda()
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    async function checkPlan() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { navigate('/auth'); return }

      const { data: profile } = await supabase
        .from('profiles')
        .select('plan')
        .eq('id', user.id)
        .single()

      if (profile) requirePro(profile.plan, navigate)
    }
    checkPlan()
  }, [navigate])

  async function handleSave(event: Parameters<typeof addEvent>[0]) {
    await addEvent(event)
    setShowForm(false)
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-medium">Agenda</h1>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 text-sm rounded bg-primary text-primary-foreground hover:opacity-90"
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

      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : (
        <CalendarView events={events} onDelete={deleteEvent} />
      )}
    </div>
  )
}
