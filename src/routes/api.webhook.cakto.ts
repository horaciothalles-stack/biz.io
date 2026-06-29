import { createAPIFileRoute } from '@tanstack/react-start/api'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
)

const PLAN_MAP: Record<string, 'essencial' | 'pro'> = {
  '215050b3-7f26-4ec4-ac6a-dfc6d67ee69c': 'essencial',
  '3abdc06e-e7b6-492d-a862-ff028cfd987e': 'pro',
}

const CANCEL_EVENTS = new Set([
  'payment.canceled',
  'payment.cancelled',
  'subscription.canceled',
  'subscription.cancelled',
  'payment.refunded',
  'payment.chargeback',
])

export const APIRoute = createAPIFileRoute('/api/webhook/cakto')({
  POST: async ({ request }) => {
    try {
      // LOG: todos os headers recebidos
      const headersObj: Record<string, string> = {}
      request.headers.forEach((v, k) => { headersObj[k] = v })
      console.log('Webhook headers:', JSON.stringify(headersObj))

      const body = await request.json() as Record<string, unknown>

      // LOG: body completo
      console.log('Webhook body:', JSON.stringify(body))

      const eventType = body.event as string
      if (!eventType) {
        return new Response('missing event', { status: 400 })
      }

      const data = (body.data ?? body) as Record<string, unknown>
      const customer = (data.customer ?? data) as Record<string, unknown>
      const product = (data.product ?? {}) as Record<string, unknown>

      const email = (customer?.email ?? body.email) as string
      const productId = (product?.id ?? data.product_id) as string | undefined

      console.log(`Webhook: event=${eventType} email=${email} productId=${productId}`)

      if (!email) {
        return new Response('missing email', { status: 400 })
      }

      // Resolve usuário
      const { data: users } = await supabase.auth.admin.listUsers({ perPage: 1000 })
      const matchedUser = (users?.users ?? []).find(
        (u) => u.email?.toLowerCase() === email.toLowerCase()
      )
      const userId = matchedUser?.id ?? null
      console.log(`Webhook: userId resolvido = ${userId}`)

      // Salva evento sempre
      const { error: insertError } = await supabase.from('payment_events').insert({
        user_id:     userId,
        email:       email.toLowerCase(),
        event_type:  eventType,
        product_id:  productId ?? null,
        plan:        productId ? (PLAN_MAP[productId] ?? null) : null,
        raw_payload: body,
      })

      if (insertError) {
        console.error('Erro ao salvar payment_events:', insertError)
      } else {
        console.log('payment_events: evento salvo com sucesso')
      }

      const isApproved = eventType === 'payment.approved'
      const isCanceled = CANCEL_EVENTS.has(eventType)

      if (!isApproved && !isCanceled) {
        return new Response('logged', { status: 200 })
      }

      if (!userId) {
        console.warn(`Webhook: email "${email}" não encontrado.`)
        return new Response('user not found', { status: 404 })
      }

      if (isApproved) {
        const plan = productId ? PLAN_MAP[productId] : undefined
        if (!plan) {
          return new Response('unknown product', { status: 400 })
        }

        const { error } = await supabase
          .from('profiles')
          .update({ plan, trial_ends_at: null })
          .eq('user_id', userId)

        if (error) throw error
        console.log(`Webhook: plano "${plan}" ativado para ${userId}`)
        return new Response('ok', { status: 200 })
      }

      if (isCanceled) {
        const { error } = await supabase
          .from('profiles')
          .update({ plan: 'trial', trial_ends_at: new Date(0).toISOString() })
          .eq('user_id', userId)

        if (error) throw error
        return new Response('ok', { status: 200 })
      }

      return new Response('ok', { status: 200 })
    } catch (err) {
      console.error('Webhook error:', err)
      return new Response('internal error', { status: 500 })
    }
  },
})