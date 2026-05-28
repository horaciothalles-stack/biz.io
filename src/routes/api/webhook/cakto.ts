import { createAPIFileRoute } from '@tanstack/react-start/api'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
)

// Mapeie aqui os IDs dos produtos da Cakto após criá-los
const PLAN_MAP: Record<string, 'essencial' | 'pro'> = {
  '215050b3-7f26-4ec4-ac6a-dfc6d67ee69c': 'essencial',
  '3abdc06e-e7b6-492d-a862-ff028cfd987e': 'pro',
}

export const APIRoute = createAPIFileRoute('/api/webhook/cakto')({
  POST: async ({ request }) => {
    try {
      const body = await request.json() as Record<string, unknown>

      // Valida evento
      if (body.event !== 'payment.approved') {
        return new Response('ignored', { status: 200 })
      }

      const data = body.data as Record<string, unknown>
      const customer = data.customer as Record<string, unknown>
      const product = data.product as Record<string, unknown>

      const email = customer?.email as string
      const productId = product?.id as string

      if (!email || !productId) {
        return new Response('missing fields', { status: 400 })
      }

      const plan = PLAN_MAP[productId]
      if (!plan) {
        return new Response('unknown product', { status: 400 })
      }

      // Busca o usuário pelo email
      const { data: users, error: userError } = await supabase.auth.admin.listUsers()
      if (userError) throw userError

      const user = users.users.find(u => u.email === email)
      if (!user) {
        return new Response('user not found', { status: 404 })
      }

      // Atualiza o plano
      const { error } = await supabase
        .from('profiles')
        .update({ plan })
        .eq('user_id', user.id)

      if (error) throw error

      return new Response('ok', { status: 200 })
    } catch (err) {
      console.error('Webhook error:', err)
      return new Response('error', { status: 500 })
    }
  }
})
