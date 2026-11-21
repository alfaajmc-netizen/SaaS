import 'server-only'
import Stripe from 'stripe'

export function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) throw new Error('A integração Stripe está conectada, mas a chave privada ainda não está disponível no ambiente.')
  return new Stripe(secretKey)
}
