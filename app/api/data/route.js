import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { admins, bookings, businesses, plans, services } from '@/lib/db/schema'
import { N } from '@/lib/niches'
import { getStripe } from '@/lib/stripe'

export const runtime = 'nodejs'

const response = (body, status = 200) => NextResponse.json(body, { status })
const text = (value, max = 200) => typeof value === 'string' ? value.trim().slice(0, max) : ''
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const validUuid = value => typeof value === 'string' && uuidPattern.test(value)
const validDate = value => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function supabaseForToken(token) {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
}

async function currentUser(request) {
  const authorization = request.headers.get('authorization') || ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!token) return null
  const client = supabaseForToken(token)
  if (!client) return null
  const { data, error } = await client.auth.getUser(token)
  return error || !data.user ? null : { user: data.user, client }
}

async function requireAdmin(request) {
  const auth = await currentUser(request)
  if (!auth?.user.email) return null
  const email = auth.user.email.toLowerCase()
  const [neonAdmin] = await db.select({ email: admins.email }).from(admins).where(eq(admins.email, email)).limit(1)
  if (neonAdmin) return auth
  const { data, error } = await auth.client.rpc('is_admin')
  return !error && data === true ? auth : null
}

function sameOrigin(request) {
  const origin = request.headers.get('origin')
  return !origin || origin === new URL(request.url).origin
}

async function businessForOwner(ownerId) {
  const [business] = await db.select().from(businesses).where(eq(businesses.owner, ownerId)).limit(1)
  return business || null
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const resource = searchParams.get('resource')

    if (resource === 'plans') {
      const data = await db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.price))
      return response({ plans: data })
    }

    if (resource === 'checkout-session') {
      const sessionId = text(searchParams.get('session_id'), 255)
      if (!sessionId.startsWith('cs_')) return response({ error: 'Sessão de pagamento inválida.' }, 400)
      const checkoutSession = await getStripe().checkout.sessions.retrieve(sessionId)
      if (checkoutSession.payment_status !== 'paid' || !validUuid(checkoutSession.metadata?.bookingId)) return response({ paid: false }, 202)
      const bookingId = checkoutSession.metadata.bookingId
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1)
      if (!booking || checkoutSession.metadata?.businessId !== booking.business_id) return response({ error: 'Pedido não encontrado.' }, 404)
      await db.update(bookings).set({ payment: 'Stripe · pago' }).where(eq(bookings.id, bookingId))
      return response({ paid: true, booking: { id: booking.id, service: booking.service, price: booking.price } })
    }

    if (resource === 'business') {
      const slug = text(searchParams.get('slug'), 120)
      const [business] = await db.select().from(businesses).where(eq(businesses.slug, slug)).limit(1)
      if (!business) return response({ business: null, services: [] })
      const data = await db.select().from(services).where(eq(services.business_id, business.id)).orderBy(asc(services.name))
      return response({ business, services: data })
    }

    if (resource === 'dashboard') {
      const auth = await currentUser(request)
      if (!auth) return response({ error: 'Sessão expirada. Entre novamente.' }, 401)
      const business = await businessForOwner(auth.user.id)
      if (!business) return response({ business: null, bookings: [], services: [] })
      const [bookingRows, serviceRows] = await Promise.all([
        db.select().from(bookings).where(eq(bookings.business_id, business.id)).orderBy(desc(bookings.scheduled_at)),
        db.select().from(services).where(eq(services.business_id, business.id)).orderBy(asc(services.name)),
      ])
      return response({ business, bookings: bookingRows, services: serviceRows })
    }

    if (resource === 'admin') {
      if (!await requireAdmin(request)) return response({ error: 'Acesso negado.' }, 403)
      const [businessRows, bookingRows, planRows] = await Promise.all([
        db.select().from(businesses).orderBy(desc(businesses.created_at)),
        db.select({ business_id: bookings.business_id, price: bookings.price, status: bookings.status, created_at: bookings.created_at }).from(bookings).orderBy(desc(bookings.created_at)).limit(50_000),
        db.select().from(plans).orderBy(asc(plans.price)),
      ])
      return response({ businesses: businessRows, bookings: bookingRows, plans: planRows })
    }

    return response({ error: 'Recurso não encontrado.' }, 404)
  } catch {
    return response({ error: 'Erro ao consultar os dados.' }, 500)
  }
}

export async function POST(request) {
  try {
    if (!sameOrigin(request)) return response({ error: 'Origem inválida.' }, 403)
    const body = await request.json()
    const action = text(body.action, 40)

    if (action === 'checkout') {
      const businessId = text(body.businessId, 40)
      const customer = text(body.customer, 100)
      const phone = text(body.phone, 40)
      const address = text(body.address, 300)
      const email = text(body.email, 254).toLowerCase()
      const requestId = text(body.requestId, 100)
      if (!validUuid(businessId) || !customer || !address || !/^[-a-zA-Z0-9]{16,100}$/.test(requestId) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        return response({ error: 'Revise o nome, telefone, morada e email do pedido.' }, 400)
      }
      const items = Array.isArray(body.items) ? body.items : []
      const quantityTotal = items.reduce((sum, item) => sum + (Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 0), 0)
      if (!items.length || quantityTotal > 50 || items.some(item => !validUuid(item.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)) {
        return response({ error: 'Revise os itens e as quantidades do pedido.' }, 400)
      }
      if (!process.env.STRIPE_SECRET_KEY) return response({ error: 'Stripe está conectado, mas a chave segura ainda não está disponível para o checkout.' }, 503)
      const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId)).limit(1)
      if (!business || business.type !== 'hamburgueria') return response({ error: 'Esta opção de pagamento está disponível para pedidos de hamburgueria.' }, 400)
      const ids = [...new Set(items.map(item => item.id))]
      const menuItems = await db.select().from(services).where(and(eq(services.business_id, business.id), inArray(services.id, ids)))
      if (menuItems.length !== ids.length) return response({ error: 'Um dos itens já não está disponível.' }, 400)
      const byId = new Map(menuItems.map(item => [item.id, item]))
      const lines = items.map(item => ({ item: byId.get(item.id), quantity: item.quantity }))
      const subtotal = lines.reduce((sum, line) => sum + Number(line.item.price) * line.quantity, 0)
      const total = text(body.coupon, 32).toUpperCase() === 'PRIMEIRO10' ? Math.round(subtotal * 0.9) : subtotal
      const serviceName = lines.map(line => `${line.quantity}x ${line.item.name}`).join(', ')
      if (!Number.isSafeInteger(Math.round(total * 100)) || total <= 0) return response({ error: 'O valor do pedido é inválido.' }, 400)
      const paymentMarker = `Stripe · pendente · ${requestId}`
      let [booking] = await db.select().from(bookings).where(and(eq(bookings.business_id, business.id), eq(bookings.payment, paymentMarker))).limit(1)
      if (!booking) {
        [booking] = await db.insert(bookings).values({ business_id: business.id, customer, phone: phone || null, service: serviceName, price: String(total), scheduled_at: new Date(), status: 'Novo', address, payment: paymentMarker }).returning()
      }
      const checkoutSession = await getStripe().checkout.sessions.create({
        ui_mode: 'hosted_page',
        mode: 'payment',
        line_items: [{
          price_data: { currency: 'aoa', product_data: { name: `Pedido em ${business.name}`, description: serviceName.slice(0, 500) }, unit_amount: Math.round(total * 100) },
          quantity: 1,
        }],
        customer_email: email || undefined,
        client_reference_id: booking.id,
        metadata: { bookingId: booking.id, businessId: business.id },
        success_url: `${new URL(request.url).origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}&business=${encodeURIComponent(business.slug)}`,
        cancel_url: `${new URL(request.url).origin}/b/${business.slug}?payment=cancelled`,
      }, { idempotencyKey: `burger-order-${requestId}` })
      if (!checkoutSession.url) return response({ error: 'O Stripe não devolveu um endereço seguro para pagamento.' }, 502)
      return response({ url: checkoutSession.url, bookingId: booking.id }, 201)
    }

    if (action === 'admin-plan') {
      if (!await requireAdmin(request)) return response({ error: 'Acesso negado.' }, 403)
      if (body.businessId && (!validUuid(body.businessId) || (body.planId && !validUuid(body.planId)))) return response({ error: 'Plano ou negócio inválido.' }, 400)
      if (body.businessId) await db.update(businesses).set({ plan_id: validUuid(body.planId) ? body.planId : null }).where(eq(businesses.id, body.businessId))
      if (body.name) {
        const name = text(body.name, 80)
        const price = Number(body.price)
        const trialDays = Number(body.trialDays || 0)
        if (!name || !Number.isFinite(price) || price < 0 || !Number.isInteger(trialDays) || trialDays < 0 || trialDays > 365) return response({ error: 'Plano inválido.' }, 400)
        const [created] = await db.insert(plans).values({ name, price: String(price), trial_days: trialDays, features: text(body.features, 400) || null }).returning()
        return response({ plan: created }, 201)
      }
      return response({ ok: true })
    }

    if (action === 'public-booking') {
      const businessId = text(body.businessId, 40)
      const customer = text(body.customer, 100)
      const phone = text(body.phone, 40)
      if (!validUuid(businessId) || !customer) return response({ error: 'Preencha o nome e os dados do pedido.' }, 400)
      const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId)).limit(1)
      if (!business) return response({ error: 'Negócio não encontrado.' }, 404)
      const isBurger = business.type === 'hamburgueria'
      if (isBurger && !text(body.address, 300)) return response({ error: 'Informe a morada de entrega.' }, 400)
      let serviceName = ''
      let total = 0
      let scheduledAt = new Date()

      if (isBurger) {
        const items = Array.isArray(body.items) ? body.items : []
        const quantityTotal = items.reduce((sum, item) => sum + (Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 0), 0)
        if (!items.length || quantityTotal > 50 || items.some(item => !validUuid(item.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)) {
          return response({ error: 'Revise os itens e as quantidades do pedido.' }, 400)
        }
        const ids = [...new Set(items.map(item => item.id))]
        const menuItems = await db.select().from(services).where(and(eq(services.business_id, business.id), inArray(services.id, ids)))
        if (menuItems.length !== ids.length) return response({ error: 'Um dos itens já não está disponível.' }, 400)
        const byId = new Map(menuItems.map(item => [item.id, item]))
        const lines = items.map(item => ({ item: byId.get(item.id), quantity: item.quantity }))
        total = lines.reduce((sum, line) => sum + Number(line.item.price) * line.quantity, 0)
        serviceName = lines.map(line => `${line.quantity}x ${line.item.name}`).join(', ')
        if (text(body.coupon, 32).toUpperCase() === 'PRIMEIRO10') total = Math.round(total * 0.9)
      } else {
        const serviceId = text(body.serviceId, 40)
        const appointment = validDate(body.scheduledAt)
        if (!validUuid(serviceId) || !appointment || !customer) return response({ error: 'Escolha um serviço e uma data válidos.' }, 400)
        const [service] = await db.select().from(services).where(and(eq(services.id, serviceId), eq(services.business_id, business.id))).limit(1)
        if (!service) return response({ error: 'Este serviço não está disponível.' }, 400)
        serviceName = service.name
        total = Number(service.price)
        scheduledAt = appointment
      }

      const [created] = await db.insert(bookings).values({
        business_id: business.id,
        customer,
        phone: phone || null,
        service: serviceName,
        price: String(total),
        scheduled_at: scheduledAt,
        status: N[business.type]?.status[0] || 'Novo',
        address: isBurger ? text(body.address, 300) || null : null,
        payment: isBurger ? text(body.payment, 80) || null : null,
      }).returning()
      return response({ booking: created }, 201)
    }

    const auth = await currentUser(request)
    if (!auth) return response({ error: 'Sessão expirada. Entre novamente.' }, 401)

    if (action === 'signup-business') {
      const name = text(body.name, 100)
      const type = text(body.type, 40)
      if (!name || !N[type] || !body.email) return response({ error: 'Dados do negócio inválidos.' }, 400)
      const city = text(body.city, 100)
      const whatsapp = text(body.whatsapp, 40).replace(/\D/g, '')
      const hours = text(body.hours, 100)
      const baseSlug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'negocio'
      const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 5)}`
      const [plan] = await db.select({ id: plans.id }).from(plans).where(eq(plans.active, true)).orderBy(asc(plans.price)).limit(1)
      const createdBusiness = await db.transaction(async tx => {
        const [business] = await tx.insert(businesses).values({ owner: auth.user.id, slug, type, name, city: city || null, whatsapp: whatsapp || null, hours: hours || null, plan_id: plan?.id || null }).returning()
        await tx.insert(services).values(N[type].svc.map(item => ({ business_id: business.id, name: item[0], price: String(item[1]), duration: item[2] })))
        return business
      })
      return response({ business: createdBusiness }, 201)
    }

    const business = await businessForOwner(auth.user.id)
    if (!business) return response({ error: 'Negócio não encontrado.' }, 404)

    if (action === 'owner-booking') {
      const customer = text(body.customer, 100)
      const serviceId = text(body.serviceId, 40)
      const scheduledAt = validDate(body.scheduledAt) || new Date()
      if (!customer || !validUuid(serviceId)) return response({ error: 'Preencha o cliente e o serviço.' }, 400)
      const [service] = await db.select().from(services).where(and(eq(services.id, serviceId), eq(services.business_id, business.id))).limit(1)
      if (!service) return response({ error: 'Serviço não encontrado.' }, 404)
      const [created] = await db.insert(bookings).values({ business_id: business.id, customer, phone: text(body.phone, 40) || null, service: service.name, price: service.price, scheduled_at: scheduledAt, status: N[business.type]?.status[0] || 'Novo' }).returning()
      return response({ booking: created }, 201)
    }

    if (action === 'owner-service') {
      const name = text(body.name, 100)
      const price = Number(body.price)
      const duration = Number(body.duration || 0)
      if (!name || !Number.isFinite(price) || price < 0 || !Number.isInteger(duration) || duration < 0 || duration > 720) return response({ error: 'Revise o nome, preço e duração do serviço.' }, 400)
      const [created] = await db.insert(services).values({ business_id: business.id, name, price: String(price), duration }).returning()
      return response({ service: created }, 201)
    }

    return response({ error: 'Ação não encontrada.' }, 404)
  } catch {
    return response({ error: 'Erro ao gravar os dados.' }, 500)
  }
}

export async function PATCH(request) {
  try {
    if (!sameOrigin(request)) return response({ error: 'Origem inválida.' }, 403)
    const auth = await currentUser(request)
    if (!auth) return response({ error: 'Sessão expirada. Entre novamente.' }, 401)
    const body = await request.json()
    const action = text(body.action, 40)

    if (action === 'admin-plan') {
      if (!await requireAdmin(request)) return response({ error: 'Acesso negado.' }, 403)
      if (!validUuid(body.id)) return response({ error: 'Plano inválido.' }, 400)
      const [plan] = await db.select().from(plans).where(eq(plans.id, body.id)).limit(1)
      if (!plan) return response({ error: 'Plano não encontrado.' }, 404)
      await db.update(plans).set({ active: !plan.active }).where(eq(plans.id, plan.id))
      return response({ ok: true })
    }

    if (action === 'business-plan') {
      if (!await requireAdmin(request)) return response({ error: 'Acesso negado.' }, 403)
      if (!validUuid(body.businessId) || (body.planId && !validUuid(body.planId))) return response({ error: 'Plano ou negócio inválido.' }, 400)
      await db.update(businesses).set({ plan_id: body.planId || null }).where(eq(businesses.id, body.businessId))
      return response({ ok: true })
    }

    const business = await businessForOwner(auth.user.id)
    if (!business) return response({ error: 'Negócio não encontrado.' }, 404)

    if (action === 'booking-status') {
      const status = text(body.status, 40)
      if (!validUuid(body.id) || !N[business.type]?.status.includes(status)) return response({ error: 'Estado de marcação/pedido inválido.' }, 400)
      const [booking] = await db.select({ payment: bookings.payment }).from(bookings).where(and(eq(bookings.id, body.id), eq(bookings.business_id, business.id))).limit(1)
      if (!booking) return response({ error: 'Marcação ou pedido não encontrado.' }, 404)
      if (booking.payment?.startsWith('Stripe · pendente')) return response({ error: 'Este pedido ainda aguarda confirmação do pagamento.' }, 409)
      await db.update(bookings).set({ status }).where(and(eq(bookings.id, body.id), eq(bookings.business_id, business.id)))
      return response({ ok: true })
    }

    if (action === 'service-price') {
      const price = Number(body.price)
      if (!validUuid(body.id) || !Number.isFinite(price) || price < 0) return response({ error: 'Preço inválido.' }, 400)
      await db.update(services).set({ price: String(price) }).where(and(eq(services.id, body.id), eq(services.business_id, business.id)))
      return response({ ok: true })
    }

    return response({ error: 'Ação não encontrada.' }, 404)
  } catch {
    return response({ error: 'Erro ao atualizar os dados.' }, 500)
  }
}

export async function DELETE(request) {
  try {
    if (!sameOrigin(request)) return response({ error: 'Origem inválida.' }, 403)
    const auth = await currentUser(request)
    if (!auth) return response({ error: 'Sessão expirada. Entre novamente.' }, 401)
    const { searchParams } = new URL(request.url)
    const action = text(searchParams.get('action'), 40)
    const id = text(searchParams.get('id'), 40)

    if (action === 'admin-plan') {
      if (!await requireAdmin(request)) return response({ error: 'Acesso negado.' }, 403)
      if (!validUuid(id)) return response({ error: 'Plano inválido.' }, 400)
      await db.delete(plans).where(eq(plans.id, id))
      return response({ ok: true })
    }

    if (action !== 'service' || !validUuid(id)) return response({ error: 'Ação inválida.' }, 400)
    const business = await businessForOwner(auth.user.id)
    if (!business) return response({ error: 'Negócio não encontrado.' }, 404)
    await db.delete(services).where(and(eq(services.id, id), eq(services.business_id, business.id)))
    return response({ ok: true })
  } catch {
    return response({ error: 'Erro ao remover os dados.' }, 500)
  }
}
