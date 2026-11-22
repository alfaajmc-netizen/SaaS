import { NextResponse } from 'next/server'
import { syncStripeSubscription } from '@/lib/billing'
import { getStripe } from '@/lib/stripe'

export const runtime = 'nodejs'

export async function POST(request) {
  const signature = request.headers.get('stripe-signature')
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!signature || !webhookSecret) {
    return NextResponse.json({ error: 'Webhook Stripe não configurado.' }, { status: 503 })
  }

  let event
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, webhookSecret)
  } catch {
    return NextResponse.json({ error: 'Assinatura Stripe inválida.' }, { status: 400 })
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const checkout = event.data.object
      if (checkout.mode === 'subscription' && typeof checkout.subscription === 'string') {
        const subscription = await getStripe().subscriptions.retrieve(checkout.subscription)
        await syncStripeSubscription(subscription)
      }
    } else if (event.type.startsWith('customer.subscription.')) {
      await syncStripeSubscription(event.data.object)
    }
    return NextResponse.json({ received: true })
  } catch {
    return NextResponse.json({ error: 'Não foi possível sincronizar a assinatura.' }, { status: 500 })
  }
}
