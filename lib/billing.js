import 'server-only'
import { and, asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { businesses, businessSubscriptions, plans } from '@/lib/db/schema'

const entitledStatuses = new Set(['active', 'trialing', 'past_due'])

export async function syncStripeSubscription(subscription) {
  const [stored] = await db.select().from(businessSubscriptions)
    .where(eq(businessSubscriptions.stripe_subscription_id, subscription.id)).limit(1)

  const userId = subscription.metadata?.userId || stored?.userId
  const businessId = subscription.metadata?.businessId || stored?.business_id
  const planId = subscription.metadata?.planId || stored?.plan_id
  if (!userId || !businessId || !planId) return null

  const [business] = await db.select({ id: businesses.id })
    .from(businesses)
    .where(and(eq(businesses.id, businessId), eq(businesses.owner, userId)))
    .limit(1)
  const [plan] = await db.select({ id: plans.id, name: plans.name })
    .from(plans).where(eq(plans.id, planId)).limit(1)
  if (!business || !plan) return null

  const customerId = typeof subscription.customer === 'string'
    ? subscription.customer
    : subscription.customer?.id || stored?.stripe_customer_id || null
  const periodEnd = Number.isFinite(subscription.current_period_end)
    ? new Date(subscription.current_period_end * 1000)
    : null
  const values = {
    userId,
    business_id: businessId,
    plan_id: planId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    status: subscription.status,
    current_period_end: periodEnd,
    cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
    updated_at: new Date(),
  }

  await db.insert(businessSubscriptions).values(values).onConflictDoUpdate({
    target: businessSubscriptions.stripe_subscription_id,
    set: {
      userId,
      business_id: businessId,
      plan_id: planId,
      stripe_customer_id: customerId,
      status: subscription.status,
      current_period_end: periodEnd,
      cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
      updated_at: new Date(),
    },
  })

  if (entitledStatuses.has(subscription.status)) {
    await db.update(businesses).set({ plan_id: planId })
      .where(and(eq(businesses.id, businessId), eq(businesses.owner, userId)))
  } else if (['canceled', 'unpaid', 'incomplete_expired'].includes(subscription.status)) {
    const [freePlan] = await db.select({ id: plans.id }).from(plans)
      .where(eq(plans.active, true)).orderBy(asc(plans.price)).limit(1)
    await db.update(businesses).set({ plan_id: freePlan?.id || null })
      .where(and(eq(businesses.id, businessId), eq(businesses.owner, userId)))
  }

  return { status: subscription.status, planName: plan.name, customerId }
}
