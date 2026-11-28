import { and, asc, desc, eq, gte, inArray, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { auth, isTrustedRequestOrigin } from '@/lib/auth'
import { hasAdminSession } from '@/lib/admin-session'
import { db } from '@/lib/db'
import { admins, bookings, businesses, businessNotifications, businessSubscriptions, invoices, plans, products, productVariants, services, user as authUsers } from '@/lib/db/schema'
import { syncStripeSubscription } from '@/lib/billing'
import { N } from '@/lib/niches'
import { COUNTRIES, currencyForCountry, isCurrencyAllowedForCountry } from '@/lib/countries'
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

async function currentUser(request) {
  const session = await auth.api.getSession({ headers: request.headers })
  return session?.user ? { user: session.user } : null
}

async function requireAdmin(request) {
  return hasAdminSession(request) ? { admin: true } : null
}

function sameOrigin(request) {
  return isTrustedRequestOrigin(request.headers.get('origin'), new URL(request.url).origin)
}

async function businessForOwner(ownerId) {
  const [business] = await db.select().from(businesses).where(eq(businesses.owner, ownerId)).limit(1)
  return business || null
}

function normalizeProductVariants(value) {
  if (!Array.isArray(value) || value.length > 30) return null
  const variants = value.map(variant => {
    const name = text(variant?.name, 80)
    const priceValue = String(variant?.price ?? '')
    const price = Number(priceValue)
    const stock = Number(variant?.stock)
    return { id: variant?.id, name, price, stock, validPrice: /^\d+(?:\.\d{1,2})?$/.test(priceValue) && Number.isFinite(price) && price > 0 && price <= 999999999999.99 }
  })
  const names = variants.map(variant => variant.name.toLocaleLowerCase())
  const ids = variants.filter(variant => variant.id !== undefined).map(variant => variant.id)
  if (variants.some(variant => !variant.name || !variant.validPrice || !Number.isSafeInteger(variant.stock) || variant.stock < 0 || variant.stock > 1_000_000 || (variant.id !== undefined && !validUuid(variant.id))) || new Set(names).size !== names.length || new Set(ids).size !== ids.length) return null
  return variants.map(({ validPrice, ...variant }) => variant)
}

async function addProductVariants(productRows) {
  if (!productRows.length) return []
  const variantRows = await db.select().from(productVariants).where(inArray(productVariants.product_id, productRows.map(product => product.id))).orderBy(asc(productVariants.created_at))
  const variantsByProduct = new Map()
  for (const variant of variantRows) {
    const list = variantsByProduct.get(variant.product_id) || []
    list.push(variant)
    variantsByProduct.set(variant.product_id, list)
  }
  return productRows.map(product => ({ ...product, variants: variantsByProduct.get(product.id) || [] }))
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const resource = searchParams.get('resource')

    if (resource === 'marketplace') {
      const vendorRows = await db.select({
        id: businesses.id,
        slug: businesses.slug,
        country: businesses.country,
        currency: businesses.currency,
        type: businesses.type,
        name: businesses.name,
        city: businesses.city,
        hours: businesses.hours,
      }).from(businesses).where(eq(businesses.status, 'active')).orderBy(desc(businesses.created_at)).limit(72)

      if (!vendorRows.length) return response({ vendors: [] })

      const serviceRows = await db.select({
        id: services.id,
        business_id: services.business_id,
        name: services.name,
        price: services.price,
        duration: services.duration,
        description: services.description,
        image_url: services.image_url,
      }).from(services)
        .where(inArray(services.business_id, vendorRows.map(vendor => vendor.id)))
        .orderBy(asc(services.name))

      const productRows = await db.select({
        id: products.id,
        business_id: products.business_id,
        name: products.name,
        description: products.description,
        price: products.price,
        stock: products.stock,
        category: products.category,
        image_url: products.image_url,
      }).from(products).where(and(inArray(products.business_id, vendorRows.map(vendor => vendor.id)), eq(products.published, true))).orderBy(desc(products.created_at))

      const servicesByBusiness = new Map()
      for (const service of serviceRows) {
        const list = servicesByBusiness.get(service.business_id) || []
        list.push(service)
        servicesByBusiness.set(service.business_id, list)
      }
      const productsByBusiness = new Map()
      for (const product of await addProductVariants(productRows)) {
        const list = productsByBusiness.get(product.business_id) || []
        list.push(product)
        productsByBusiness.set(product.business_id, list)
      }

      return response({ vendors: vendorRows.map(vendor => ({
        ...vendor,
        services: servicesByBusiness.get(vendor.id) || [],
        products: productsByBusiness.get(vendor.id) || [],
      })) })
    }

    if (resource === 'plans') {
      const data = await db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.price))
      return response({ plans: data })
    }

    if (resource === 'plan-session') {
      const authenticated = await currentUser(request)
      if (!authenticated) return response({ error: 'Sessão expirada. Entre novamente.' }, 401)
      const sessionId = text(searchParams.get('session_id'), 255)
      if (!sessionId.startsWith('cs_')) return response({ error: 'Sessão de pagamento inválida.' }, 400)
      const checkoutSession = await getStripe().checkout.sessions.retrieve(sessionId)
      const metadata = checkoutSession.metadata || {}
      const business = await businessForOwner(authenticated.user.id)
      if (checkoutSession.status !== 'complete' || checkoutSession.mode !== 'subscription' || !business || metadata.userId !== authenticated.user.id || metadata.businessId !== business.id || checkoutSession.client_reference_id !== business.id) {
        return response({ paid: false }, 202)
      }
      const subscriptionId = typeof checkoutSession.subscription === 'string' ? checkoutSession.subscription : checkoutSession.subscription?.id
      if (!subscriptionId) return response({ paid: false }, 202)
      const subscription = await getStripe().subscriptions.retrieve(subscriptionId)
      const synced = await syncStripeSubscription(subscription)
      const paid = Boolean(synced && ['active', 'trialing', 'past_due'].includes(synced.status))
      return response({ paid, planName: synced?.planName }, paid ? 200 : 202)
    }

    if (resource === 'checkout-session') {
      const sessionId = text(searchParams.get('session_id'), 255)
      if (!sessionId.startsWith('cs_')) return response({ error: 'Sessão de pagamento inválida.' }, 400)
      const checkoutSession = await getStripe().checkout.sessions.retrieve(sessionId)
      if (checkoutSession.payment_status !== 'paid' || !validUuid(checkoutSession.metadata?.bookingId)) return response({ paid: false }, 202)
      const bookingId = checkoutSession.metadata.bookingId
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1)
      if (!booking || checkoutSession.metadata?.businessId !== booking.business_id) return response({ error: 'Pedido não encontrado.' }, 404)
      const [business] = await db.select({ currency: businesses.currency, country: businesses.country }).from(businesses).where(eq(businesses.id, booking.business_id)).limit(1)
      await db.update(bookings).set({ payment: 'Stripe · pago' }).where(eq(bookings.id, bookingId))
      return response({ paid: true, booking: { id: booking.id, service: booking.service, price: booking.price, currency: business?.currency || 'AOA', country: business?.country || null } })
    }

    if (resource === 'business') {
      const slug = text(searchParams.get('slug'), 120)
      const [business] = await db.select({
        id: businesses.id,
        slug: businesses.slug,
        country: businesses.country,
        currency: businesses.currency,
        type: businesses.type,
        name: businesses.name,
        city: businesses.city,
        whatsapp: businesses.whatsapp,
        hours: businesses.hours,
        payment_methods: businesses.payment_methods,
        stripe_account_id: businesses.stripe_account_id,
      }).from(businesses).where(and(eq(businesses.slug, slug), eq(businesses.status, 'active'))).limit(1)
      if (!business) return response({ business: null, services: [] })
      let stripePaymentsReady = false
      if (business.stripe_account_id) {
        try {
          const connectedAccount = await getStripe().accounts.retrieve(business.stripe_account_id)
          stripePaymentsReady = Boolean(connectedAccount.charges_enabled && connectedAccount.payouts_enabled)
        } catch {
          stripePaymentsReady = false
        }
      }
      const { stripe_account_id: _, ...publicBusiness } = business
      const [serviceRows, productRows] = await Promise.all([
        db.select({ id: services.id, business_id: services.business_id, name: services.name, price: services.price, duration: services.duration, description: services.description, image_url: services.image_url })
          .from(services).where(eq(services.business_id, business.id)).orderBy(asc(services.name)),
        db.select().from(products).where(and(eq(products.business_id, business.id), eq(products.published, true))).orderBy(desc(products.created_at)),
      ])
      return response({ business: { ...publicBusiness, stripe_payments_ready: stripePaymentsReady }, services: serviceRows, products: await addProductVariants(productRows) })
    }

    if (resource === 'connect-status') {
      const authenticated = await currentUser(request)
      if (!authenticated) return response({ error: 'Sessão expirada. Entre novamente.' }, 401)
      const business = await businessForOwner(authenticated.user.id)
      if (!business || !business.stripe_account_id) return response({ connected: false, detailsSubmitted: false, payoutsEnabled: false })
      const account = await getStripe().accounts.retrieve(business.stripe_account_id)
      return response({ connected: true, detailsSubmitted: account.details_submitted, payoutsEnabled: account.payouts_enabled, chargesEnabled: account.charges_enabled })
    }

    if (resource === 'invoices') {
      const authenticated = await currentUser(request)
      if (!authenticated) return response({ error: 'Sessão expirada. Entre novamente.' }, 401)
      const business = await businessForOwner(authenticated.user.id)
      if (!business) return response({ invoices: [] })
      const invoiceRows = await db.select().from(invoices)
        .where(and(eq(invoices.userId, authenticated.user.id), eq(invoices.business_id, business.id)))
        .orderBy(desc(invoices.created_at))
      return response({ invoices: invoiceRows, business })
    }

    if (resource === 'dashboard') {
      const auth = await currentUser(request)
      if (!auth) return response({ error: 'Sessão expirada. Entre novamente.' }, 401)
      const business = await businessForOwner(auth.user.id)
      if (!business) return response({ business: null, bookings: [], services: [], products: [], plans: [], subscription: null, notifications: [], owner: { name: auth.user.name, email: auth.user.email } })
      const owner = { name: auth.user.name, email: auth.user.email }
      if (business.status === 'blocked') {
        const notificationRows = await db.select().from(businessNotifications)
          .where(and(eq(businessNotifications.business_id, business.id), eq(businessNotifications.owner_id, auth.user.id)))
          .orderBy(desc(businessNotifications.created_at)).limit(30)
        return response({ business, bookings: [], services: [], products: [], plans: [], subscription: null, notifications: notificationRows, owner })
      }
      const [bookingRows, serviceRows, productRows, planRows, subscriptionRows, notificationRows] = await Promise.all([
        db.select().from(bookings).where(eq(bookings.business_id, business.id)).orderBy(desc(bookings.scheduled_at)),
        db.select().from(services).where(eq(services.business_id, business.id)).orderBy(asc(services.name)),
        db.select().from(products).where(eq(products.business_id, business.id)).orderBy(desc(products.created_at)),
        db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.price)),
        db.select().from(businessSubscriptions)
          .where(and(eq(businessSubscriptions.userId, auth.user.id), eq(businessSubscriptions.business_id, business.id)))
          .orderBy(desc(businessSubscriptions.created_at)).limit(1),
        db.select().from(businessNotifications)
          .where(and(eq(businessNotifications.business_id, business.id), eq(businessNotifications.owner_id, auth.user.id)))
          .orderBy(desc(businessNotifications.created_at)).limit(30),
      ])
      return response({ business, bookings: bookingRows, services: serviceRows, products: await addProductVariants(productRows), plans: planRows, subscription: subscriptionRows[0] || null, notifications: notificationRows, owner })
    }

    if (resource === 'admin') {
      if (!await requireAdmin(request)) return response({ error: 'Acesso negado.' }, 403)
      const [businessRows, bookingRows, planRows, ownerRows, subscriptionRows, notificationRows] = await Promise.all([
        db.select().from(businesses).orderBy(desc(businesses.created_at)),
        db.select({ business_id: bookings.business_id, price: bookings.price, status: bookings.status, created_at: bookings.created_at }).from(bookings).orderBy(desc(bookings.created_at)).limit(50_000),
        db.select().from(plans).orderBy(asc(plans.price)),
        db.select({ id: authUsers.id, email: authUsers.email }).from(authUsers),
        db.select().from(businessSubscriptions).orderBy(desc(businessSubscriptions.created_at)),
        db.select({ business_id: businessNotifications.business_id, kind: businessNotifications.kind })
          .from(businessNotifications),
      ])
      const warningCounts = new Map()
      for (const notification of notificationRows) {
        if (notification.kind === 'warning') warningCounts.set(notification.business_id, (warningCounts.get(notification.business_id) || 0) + 1)
      }
      const ownerEmails = new Map(ownerRows.map(owner => [owner.id, owner.email]))
      const latestSubscriptions = new Map()
      for (const subscription of subscriptionRows) {
        if (!latestSubscriptions.has(subscription.business_id)) latestSubscriptions.set(subscription.business_id, subscription)
      }
      const businessesWithAccount = businessRows.map(business => ({
        ...business,
        owner_email: ownerEmails.get(business.owner) || null,
        subscription_status: latestSubscriptions.get(business.id)?.status || 'none',
        policy_warning_count: warningCounts.get(business.id) || 0,
      }))
      return response({ businesses: businessesWithAccount, bookings: bookingRows, plans: planRows })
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

    if (action === 'checkout' || action === 'public-booking') {
      const businessId = text(body.businessId, 40)
      const customer = text(body.customer, 100)
      const phone = text(body.phone, 40)
      const address = text(body.address, 300)
      const email = text(body.email, 254).toLowerCase()
      const requestId = text(body.requestId, 100)
      const isStripeCheckout = action === 'checkout'
      if (!validUuid(businessId) || !customer || (isStripeCheckout && (!address || !/^[-a-zA-Z0-9]{16,100}$/.test(requestId) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))))) {
        return response({ error: 'Revise o nome, telefone, morada e email do pedido.' }, 400)
      }
      const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId)).limit(1)
      if (!business || business.status !== 'active') return response({ error: 'Este negócio não está disponível.' }, 404)
      const isBurger = business.type === 'hamburgueria'
      const isProductOrder = isBurger || business.type === 'ecommerce' || (Array.isArray(body.items) && body.items.length > 0)
      const items = Array.isArray(body.items) ? body.items : []
      const paymentMethods = Array.isArray(business.payment_methods) ? business.payment_methods : []
      const selectedPaymentMethod = paymentMethods.find(method => method.id === text(body.paymentMethodId, 80))
      const manualPayment = Boolean(selectedPaymentMethod && ['bank_transfer', 'unitel_money'].includes(selectedPaymentMethod.type))
      const paymentReference = text(body.paymentReference, 120)
      if (body.paymentMethodId && !selectedPaymentMethod) return response({ error: 'O método de pagamento já não está disponível.' }, 409)
      if (manualPayment && !paymentReference && body.hasPaymentProof !== true) return response({ error: 'Informe o número da ordem de transferência ou anexe o comprovativo PDF.' }, 400)
      if (isProductOrder && (!items.length || !address)) return response({ error: 'Escolha itens e informe a morada de entrega.' }, 400)
      if (isStripeCheckout && (!isBurger || !process.env.STRIPE_SECRET_KEY || !business.stripe_account_id)) return response({ error: 'O checkout Stripe não está disponível para este vendedor.' }, 409)
      const connectedAccount = isStripeCheckout ? await getStripe().accounts.retrieve(business.stripe_account_id) : null
      if (isStripeCheckout && (!connectedAccount.charges_enabled || !connectedAccount.payouts_enabled)) return response({ error: 'O vendedor ainda está a concluir a verificação da conta Stripe.' }, 409)
      const quantityTotal = items.reduce((sum, item) => sum + (Number.isInteger(item?.quantity) && item.quantity > 0 ? item.quantity : 0), 0)
      if (quantityTotal > 50 || items.some(item => !item || typeof item !== 'object' || Array.isArray(item) || !validUuid(item.id) || (item.variantId !== undefined && !validUuid(item.variantId)) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)) {
        return response({ error: 'Revise os itens e as quantidades do pedido.' }, 400)
      }
      let orderLines = []
      let total = 0
      let serviceName = ''
      let scheduledAt = new Date()
      if (isProductOrder) {
        const ids = [...new Set(items.map(item => item.id))]
        const catalogItems = isBurger
          ? await db.select().from(services).where(and(eq(services.business_id, business.id), inArray(services.id, ids)))
          : await db.select().from(products).where(and(eq(products.business_id, business.id), eq(products.published, true), inArray(products.id, ids)))
        if (catalogItems.length !== ids.length) return response({ error: 'Um dos itens já não está disponível.' }, 400)
        const byId = new Map(catalogItems.map(item => [item.id, item]))
        const variantRows = isBurger ? [] : await db.select().from(productVariants).where(inArray(productVariants.product_id, ids))
        const variantsByProduct = new Map()
        for (const variant of variantRows) {
          const list = variantsByProduct.get(variant.product_id) || []
          list.push(variant)
          variantsByProduct.set(variant.product_id, list)
        }
        orderLines = items.map(item => {
          const product = byId.get(item.id)
          const variants = variantsByProduct.get(item.id) || []
          const variant = item.variantId ? variants.find(option => option.id === item.variantId) : null
          return { item: product, variant, hasVariants: variants.length > 0, quantity: item.quantity }
        })
        if (!isBurger && orderLines.some(line => (line.hasVariants && !line.variant) || (!line.hasVariants && items.find(item => item.id === line.item.id)?.variantId))) return response({ error: 'Escolha uma variação válida para cada produto.' }, 400)
        if (!isBurger && orderLines.some(line => (line.variant?.stock ?? line.item.stock) < line.quantity)) return response({ error: 'A quantidade pedida excede o estoque disponível.' }, 409)
        total = orderLines.reduce((sum, line) => sum + Number(line.variant?.price ?? line.item.price) * line.quantity, 0)
        serviceName = orderLines.map(line => `${line.quantity}x ${line.item.name}${line.variant ? ` (${line.variant.name})` : ''}`).join(', ')
        if (text(body.coupon, 32).toUpperCase() === 'PRIMEIRO10') total = Math.round(total * 0.9)
        if (!Number.isSafeInteger(Math.round(total * 100)) || total <= 0) return response({ error: 'O valor do pedido é inválido.' }, 400)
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

      const createBooking = async tx => {
        if (isProductOrder && !isBurger) {
          for (const line of orderLines) {
            const [publishedProduct] = await tx.select({ id: products.id }).from(products)
              .where(and(eq(products.id, line.item.id), eq(products.business_id, business.id), eq(products.published, true))).limit(1)
            if (!publishedProduct) throw Object.assign(new Error('PRODUCT_UNAVAILABLE'), { code: 'INSUFFICIENT_STOCK' })
            const [updated] = line.variant
              ? await tx.update(productVariants).set({ stock: sql`${productVariants.stock} - ${line.quantity}` })
                .where(and(eq(productVariants.id, line.variant.id), eq(productVariants.product_id, line.item.id), gte(productVariants.stock, line.quantity)))
                .returning({ id: productVariants.id })
              : await tx.update(products).set({ stock: sql`${products.stock} - ${line.quantity}` })
                .where(and(eq(products.id, line.item.id), eq(products.business_id, business.id), eq(products.published, true), gte(products.stock, line.quantity)))
                .returning({ id: products.id })
            if (!updated) throw Object.assign(new Error('INSUFFICIENT_STOCK'), { code: 'INSUFFICIENT_STOCK' })
          }
        }
        const [created] = await tx.insert(bookings).values({
          business_id: business.id,
          customer,
          phone: phone || null,
          service: serviceName,
          price: String(total),
          scheduled_at: scheduledAt,
          status: N[business.type]?.status[0] || 'Novo',
          address: isProductOrder ? address : null,
          payment: isProductOrder ? (selectedPaymentMethod?.label || text(body.payment, 80) || null) : null,
          payment_reference: manualPayment ? paymentReference || null : null,
          payment_status: manualPayment ? (paymentReference ? 'under_review' : 'awaiting_proof') : 'unpaid',
        }).returning()
        return created
      }
      const created = isProductOrder ? await db.transaction(createBooking) : await createBooking(db)
      if (isStripeCheckout) {
        const origin = request.headers.get('origin') || new URL(request.url).origin
        const session = await getStripe().checkout.sessions.create({
          mode: 'payment',
          line_items: [{ price_data: { currency: business.currency.toLowerCase(), product_data: { name: `Pedido em ${business.name}`, description: serviceName.slice(0, 500) }, unit_amount: Math.round(total * 100) }, quantity: 1 }],
          customer_email: email || undefined,
          client_reference_id: created.id,
          payment_intent_data: { transfer_data: { destination: business.stripe_account_id } },
          metadata: { bookingId: created.id, businessId: business.id },
          success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}&business=${encodeURIComponent(business.slug)}`,
          cancel_url: `${origin}/b/${business.slug}?payment=cancelled`,
        }, { idempotencyKey: `burger-order-${requestId}` })
        if (!session.url) return response({ error: 'O Stripe não devolveu um endereço seguro para o checkout.' }, 502)
        return response({ url: session.url, bookingId: created.id }, 201)
      }
      return response({ booking: created }, 201)
    }

    const auth = await currentUser(request)
    if (!auth) return response({ error: 'Sessão expirada. Entre novamente.' }, 401)

    if (action === 'signup-business') {
      const name = text(body.name, 100)
      const type = text(body.type, 40)
      const country = text(body.country, 2).toUpperCase()
      const currency = text(body.currency, 3).toUpperCase()
      if (!name || !N[type] || !currencyForCountry(country) || !isCurrencyAllowedForCountry(country, currency)) return response({ error: 'Informe um país e uma moeda válidos para o negócio.' }, 400)
      const city = text(body.city, 100)
      const whatsapp = text(body.whatsapp, 40).replace(/\D/g, '')
      const hours = text(body.hours, 100)
      const baseSlug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'negocio'
      const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 5)}`
      const [plan] = await db.select({ id: plans.id }).from(plans).where(eq(plans.active, true)).orderBy(asc(plans.price)).limit(1)
      let alreadyExists = false
      const createdBusiness = await db.transaction(async tx => {
        const [existing] = await tx.select().from(businesses).where(eq(businesses.owner, auth.user.id)).limit(1)
        if (existing) {
          alreadyExists = true
          return existing
        }
        const [business] = await tx.insert(businesses).values({ owner: auth.user.id, slug, type, name, country, currency, city: city || null, whatsapp: whatsapp || null, hours: hours || null, plan_id: plan?.id || null }).returning()
        const defaultServices = N[type].svc
        if (defaultServices.length) {
          await tx.insert(services).values(defaultServices.map(item => ({ business_id: business.id, name: item[0], price: String(item[1]), duration: item[2] })))
        }
        return business
      })
      return response({ business: createdBusiness }, alreadyExists ? 200 : 201)
    }

    const business = await businessForOwner(auth.user.id)
    if (!business) return response({ error: 'Negócio não encontrado.' }, 404)
    if (business.status === 'blocked') return response({ error: 'A conta está bloqueada. Consulte as notificações no painel.' }, 403)

    if (action === 'connect-onboarding') {
      const country = text(business.country, 2).toUpperCase()
      if (!COUNTRIES.some(item => item.code === country)) return response({ error: 'Atualize o país do negócio antes de configurar pagamentos.' }, 409)
      const stripe = getStripe()
      let accountId = business.stripe_account_id
      if (accountId) {
        const account = await stripe.accounts.retrieve(accountId)
        if (account.country !== country) return response({ error: 'O país da conta Stripe não corresponde ao país do negócio.' }, 409)
      } else {
        const account = await stripe.accounts.create({
          type: 'express',
          country,
          email: auth.user.email,
          capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        }, { idempotencyKey: `connect-account-${business.id}` })
        accountId = account.id
        await db.update(businesses).set({ stripe_account_id: accountId })
          .where(and(eq(businesses.id, business.id), eq(businesses.owner, auth.user.id)))
      }
      const origin = request.headers.get('origin') || new URL(request.url).origin
      const link = await stripe.accountLinks.create({
        account: accountId,
        refresh_url: `${origin}/dashboard?connect=refresh`,
        return_url: `${origin}/dashboard?connect=complete`,
        type: 'account_onboarding',
      })
      return response({ url: link.url }, 201)
    }

    if (action === 'connect-dashboard') {
      if (!business.stripe_account_id) return response({ error: 'Configura a tua conta Stripe primeiro.' }, 409)
      const loginLink = await getStripe().accounts.createLoginLink(business.stripe_account_id)
      return response({ url: loginLink.url }, 201)
    }

    if (action === 'plan-checkout') {
      const planId = text(body.planId, 40)
      const requestId = text(body.requestId, 100)
      if (!validUuid(planId) || !/^[-a-zA-Z0-9]{16,100}$/.test(requestId)) return response({ error: 'Plano ou pedido inválido.' }, 400)
      const [plan] = await db.select().from(plans)
        .where(and(eq(plans.id, planId), eq(plans.active, true))).limit(1)
      if (!plan) return response({ error: 'Este plano não está disponível.' }, 404)

      const [existingSubscription] = await db.select().from(businessSubscriptions)
        .where(and(
          eq(businessSubscriptions.userId, auth.user.id),
          eq(businessSubscriptions.business_id, business.id),
          inArray(businessSubscriptions.status, ['active', 'trialing', 'past_due', 'incomplete']),
        )).limit(1)
      if (existingSubscription) return response({ error: 'Já existe uma assinatura ativa. Use “Gerir assinatura” para atualizar o plano ou cancelar a renovação.' }, 409)

      const amount = Number(plan.price)
      if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100))) return response({ error: 'O preço deste plano é inválido.' }, 400)
      if (amount === 0) {
        await db.update(businesses).set({ plan_id: plan.id })
          .where(and(eq(businesses.id, business.id), eq(businesses.owner, auth.user.id)))
        return response({ ok: true, planName: plan.name })
      }

      const previousSubscription = await db.select({ id: businessSubscriptions.id }).from(businessSubscriptions)
        .where(and(
          eq(businessSubscriptions.userId, auth.user.id),
          eq(businessSubscriptions.business_id, business.id),
        )).limit(1)
      const origin = request.headers.get('origin') || new URL(request.url).origin
      const session = await getStripe().checkout.sessions.create({
        ui_mode: 'hosted_page',
        mode: 'subscription',
        client_reference_id: business.id,
        customer_email: auth.user.email,
        line_items: [{
          price_data: {
            currency: business.currency.toLowerCase(),
            product_data: { name: `UniBook ${plan.name}`, description: `Plano mensal para ${business.name}` },
            unit_amount: Math.round(amount * 100),
            recurring: { interval: 'month' },
          },
          quantity: 1,
        }],
        metadata: { userId: auth.user.id, businessId: business.id, planId: plan.id },
        subscription_data: {
          metadata: { userId: auth.user.id, businessId: business.id, planId: plan.id },
          ...(!previousSubscription.length && plan.trial_days > 0 ? { trial_period_days: plan.trial_days } : {}),
        },
        success_url: `${origin}/dashboard?billing=success&plan_session={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/dashboard?billing=cancelled`,
      }, { idempotencyKey: `premium-${business.id}-${plan.id}-${requestId}` })
      if (!session.url) return response({ error: 'O Stripe não devolveu um endereço seguro para pagamento.' }, 502)
      return response({ url: session.url }, 201)
    }

    if (action === 'billing-portal') {
      const [subscription] = await db.select().from(businessSubscriptions)
        .where(and(
          eq(businessSubscriptions.userId, auth.user.id),
          eq(businessSubscriptions.business_id, business.id),
          inArray(businessSubscriptions.status, ['active', 'trialing', 'past_due']),
        )).orderBy(desc(businessSubscriptions.created_at)).limit(1)
      if (!subscription?.stripe_customer_id) return response({ error: 'Ainda não existe uma assinatura para gerir.' }, 404)
      const origin = request.headers.get('origin') || new URL(request.url).origin
      const portal = await getStripe().billingPortal.sessions.create({
        customer: subscription.stripe_customer_id,
        return_url: `${origin}/dashboard?tab=plan`,
      })
      return response({ url: portal.url })
    }

    if (action === 'invoice-create') {
      const sourceBookingId = validUuid(body.bookingId) ? body.bookingId : null
      const customerName = text(body.customerName, 100)
      const customerEmail = text(body.customerEmail, 254).toLowerCase()
      const customerPhone = text(body.customerPhone, 40)
      const dueAt = body.dueAt ? validDate(body.dueAt) : null
      const notes = text(body.notes, 1000)
      if (body.dueAt && !dueAt) return response({ error: 'A data de vencimento é inválida.' }, 400)
      if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) return response({ error: 'O email do cliente é inválido.' }, 400)

      let lineItems
      let resolvedCustomer = { name: customerName, email: customerEmail || null, phone: customerPhone || null }
      if (sourceBookingId) {
        const [sourceBooking] = await db.select().from(bookings)
          .where(and(eq(bookings.id, sourceBookingId), eq(bookings.business_id, business.id))).limit(1)
        if (!sourceBooking) return response({ error: 'Marcação ou pedido não encontrado.' }, 404)
        const [existingInvoice] = await db.select({ id: invoices.id }).from(invoices)
          .where(and(eq(invoices.business_id, business.id), eq(invoices.source_booking_id, sourceBooking.id))).limit(1)
        if (existingInvoice) return response({ error: 'Já existe uma fatura para esta marcação ou pedido.' }, 409)
        resolvedCustomer = { name: sourceBooking.customer, email: customerEmail || null, phone: sourceBooking.phone || null }
        lineItems = [{ description: text(sourceBooking.service, 200) || 'Serviço', quantity: 1, unitPrice: Number(sourceBooking.price) }]
      } else {
        const submittedItems = Array.isArray(body.items) ? body.items : []
        if (!customerName || !submittedItems.length || submittedItems.length > 20) return response({ error: 'Informe o cliente e pelo menos um item.' }, 400)
        lineItems = submittedItems.map(item => ({
          description: text(item.description, 200),
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
        }))
        if (lineItems.some(item => !item.description || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100 || !Number.isFinite(item.unitPrice) || item.unitPrice < 0)) {
          return response({ error: 'Revise a descrição, quantidade e preço dos itens.' }, 400)
        }
        if (lineItems.reduce((sum, item) => sum + item.quantity, 0) > 200) return response({ error: 'A fatura excede o limite de itens.' }, 400)
      }

      const total = Math.round(lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0) * 100) / 100
      if (!resolvedCustomer.name || !Number.isSafeInteger(Math.round(total * 100)) || total <= 0 || total > 1_000_000_000) {
        return response({ error: 'O cliente e um valor total válido são obrigatórios.' }, 400)
      }
      const invoiceNumber = `UB-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
      const [created] = await db.insert(invoices).values({
        userId: auth.user.id,
        business_id: business.id,
        source_booking_id: sourceBookingId,
        invoice_number: invoiceNumber,
        customer_name: resolvedCustomer.name,
        customer_email: resolvedCustomer.email,
        customer_phone: resolvedCustomer.phone,
        items: lineItems.map(item => ({ ...item, total: Math.round(item.quantity * item.unitPrice * 100) / 100 })),
        subtotal: String(total),
        total: String(total),
        currency: business.currency || 'AOA',
        status: 'issued',
        due_at: dueAt,
        notes: notes || null,
      }).onConflictDoNothing().returning()
      if (!created) return response({ error: 'Esta fatura já foi criada.' }, 409)
      return response({ invoice: created }, 201)
    }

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
      const description = text(body.description, 1200)
      const price = Number(body.price)
      const duration = Number(body.duration || 0)
      if (!name || !Number.isFinite(price) || price < 0 || !Number.isInteger(duration) || duration < 0 || duration > 720) return response({ error: 'Revise o nome, preço e duração do serviço.' }, 400)
      const [created] = await db.insert(services).values({ business_id: business.id, name, description: description || null, price: String(price), duration }).returning()
      return response({ service: created }, 201)
    }

    if (action === 'product-create') {
      const name = text(body.name, 120)
      const description = text(body.description, 1200)
      const category = text(body.category, 80)
      const price = Number(body.price)
      const stock = Number(body.stock)
      const imageUrl = text(body.imageUrl, 2048)
      const variants = normalizeProductVariants(body.variants ?? [])
      if (!name || !Number.isFinite(price) || price <= 0 || !Number.isSafeInteger(stock) || stock < 0 || stock > 1_000_000 || !variants || variants.some(variant => variant.id)) return response({ error: 'Informe nome, preço base, estoque e variações válidas.' }, 400)
      if (imageUrl && (!imageUrl.startsWith('https://') || !imageUrl.includes('.public.blob.vercel-storage.com/'))) return response({ error: 'A imagem precisa ser enviada pelo formulário seguro da loja.' }, 400)
      const created = await db.transaction(async tx => {
        const [product] = await tx.insert(products).values({ business_id: business.id, name, description: description || null, category: category || null, price: String(price), stock, image_url: imageUrl || null, published: body.published !== false }).returning()
        if (variants.length) await tx.insert(productVariants).values(variants.map(variant => ({ product_id: product.id, name: variant.name, price: String(variant.price), stock: variant.stock })))
        return product
      })
      return response({ product: created }, 201)
    }

    return response({ error: 'Ação não encontrada.' }, 404)
  } catch (error) {
    if (error?.code === 'INSUFFICIENT_STOCK') return response({ error: 'O estoque mudou. Atualize o carrinho e tente novamente.' }, 409)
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

    if (action === 'seller-unblock') {
      if (!await requireAdmin(request)) return response({ error: 'Acesso negado.' }, 403)
      if (!validUuid(body.businessId)) return response({ error: 'Negócio inválido.' }, 400)
      const [business] = await db.select().from(businesses).where(eq(businesses.id, body.businessId)).limit(1)
      if (!business) return response({ error: 'Negócio não encontrado.' }, 404)
      if (business.status !== 'blocked') return response({ error: 'Esta conta não está bloqueada.' }, 409)
      await db.transaction(async tx => {
        await tx.update(businesses).set({ status: 'active', policy_reason: null, blocked_at: null }).where(eq(businesses.id, business.id))
        await tx.insert(businessNotifications).values({ business_id: business.id, owner_id: business.owner, kind: 'unblocked', message: 'A sua conta foi desbloqueada e está novamente ativa na plataforma.' })
      })
      return response({ ok: true })
    }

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
    if (action === 'policy-notifications-read') {
      await db.update(businessNotifications).set({ read_at: new Date() }).where(and(
        eq(businessNotifications.business_id, business.id),
        eq(businessNotifications.owner_id, auth.user.id),
      ))
      return response({ ok: true })
    }
    if (action === 'notification-status') {
      if (!validUuid(body.id) || typeof body.read !== 'boolean') return response({ error: 'Notificação inválida.' }, 400)
      const [updated] = await db.update(businessNotifications).set({ read_at: body.read ? new Date() : null }).where(and(
        eq(businessNotifications.id, body.id),
        eq(businessNotifications.business_id, business.id),
        eq(businessNotifications.owner_id, auth.user.id),
      )).returning({ id: businessNotifications.id })
      if (!updated) return response({ error: 'Notificação não encontrada.' }, 404)
      return response({ ok: true })
    }
    if (action === 'owner-profile') {
      const ownerName = text(body.ownerName, 80)
      const businessName = text(body.businessName, 100)
      const city = text(body.city, 100)
      const whatsapp = text(body.whatsapp, 40)
      const hours = text(body.hours, 100)
      if (!ownerName || !businessName) return response({ error: 'Informe o seu nome e o nome do negócio.' }, 400)
      if (whatsapp && (whatsapp.match(/[0-9]/g) || []).length < 7) return response({ error: 'Informe um número de WhatsApp válido.' }, 400)
      await db.transaction(async tx => {
        await tx.update(authUsers).set({ name: ownerName, updatedAt: new Date() }).where(eq(authUsers.id, auth.user.id))
        await tx.update(businesses).set({ name: businessName, city: city || null, whatsapp: whatsapp || null, hours: hours || null })
          .where(and(eq(businesses.id, business.id), eq(businesses.owner, auth.user.id)))
      })
      return response({ ok: true })
    }
    if (business.status === 'blocked') return response({ error: 'A conta está bloqueada. Consulte as notificações no painel.' }, 403)

    if (action === 'payment-methods') {
      if (!Array.isArray(body.methods) || body.methods.length > 6) return response({ error: 'Pode configurar até seis métodos de pagamento.' }, 400)
      const ids = new Set()
      const methods = body.methods.map(method => {
        if (!method || typeof method !== 'object' || Array.isArray(method)) return null
        const id = text(method.id, 80)
        const type = text(method.type, 30)
        if (!id || ids.has(id)) return null
        ids.add(id)
        if (type === 'bank_transfer') {
          const bankName = text(method.bankName, 100)
          const iban = text(method.iban, 64).replaceAll(' ', '').toUpperCase()
          const accountName = text(method.accountName, 100)
          if (!bankName || !/^[A-Z0-9]{10,34}$/i.test(iban) || !accountName) return null
          return { id, type, label: `Transferência bancária · ${bankName}`, bankName, iban, accountName, instructions: text(method.instructions, 500) }
        }
        if (type === 'unitel_money' && business.country === 'AO') {
          const phone = text(method.phone, 24)
          if (!/^\+?[0-9][0-9 -]{7,20}$/.test(phone)) return null
          return { id, type, label: `Unitel Money · ${phone}`, phone, entity: '930', instructions: text(method.instructions, 500) }
        }
        return null
      })
      if (methods.some(method => !method)) return response({ error: 'Revise os dados dos métodos de pagamento.' }, 400)
      await db.update(businesses).set({ payment_methods: methods }).where(and(eq(businesses.id, business.id), eq(businesses.owner, auth.user.id)))
      return response({ methods })
    }

    if (action === 'manual-payment-status') {
      const bookingId = text(body.bookingId, 40)
      const paymentStatus = text(body.paymentStatus, 20)
      if (!validUuid(bookingId) || !['paid', 'rejected'].includes(paymentStatus)) return response({ error: 'Estado ou pedido de pagamento inválido.' }, 400)
      const [updated] = await db.update(bookings).set({ payment_status: paymentStatus })
        .where(and(eq(bookings.id, bookingId), eq(bookings.business_id, business.id), eq(bookings.payment_status, 'under_review'))).returning({ id: bookings.id })
      if (!updated) return response({ error: 'Não existe um comprovativo pendente para este pedido.' }, 404)
      return response({ ok: true })
    }

    if (action === 'invoice-paid') {
      if (!validUuid(body.id)) return response({ error: 'Fatura inválida.' }, 400)
      const [updated] = await db.update(invoices).set({ status: 'paid', paid_at: new Date() })
        .where(and(
          eq(invoices.id, body.id),
          eq(invoices.userId, auth.user.id),
          eq(invoices.business_id, business.id),
          eq(invoices.status, 'issued'),
        )).returning({ id: invoices.id })
      if (!updated) return response({ error: 'Fatura não encontrada ou já paga.' }, 404)
      return response({ ok: true })
    }

    if (action === 'booking-status') {
      const status = text(body.status, 40)
      if (!validUuid(body.id) || !N[business.type]?.status.includes(status)) return response({ error: 'Estado de marcação/pedido inválido.' }, 400)
      const [booking] = await db.select({ payment: bookings.payment, payment_status: bookings.payment_status }).from(bookings).where(and(eq(bookings.id, body.id), eq(bookings.business_id, business.id))).limit(1)
      if (!booking) return response({ error: 'Marcação ou pedido não encontrado.' }, 404)
      if (booking.payment?.startsWith('Stripe · pendente') || ['awaiting_proof', 'under_review'].includes(booking.payment_status)) return response({ error: 'Este pedido aguarda confirmação do pagamento.' }, 409)
      await db.update(bookings).set({ status }).where(and(eq(bookings.id, body.id), eq(bookings.business_id, business.id)))
      return response({ ok: true })
    }

    if (action === 'service-details') {
      const description = text(body.description, 1200)
      const imageUrl = text(body.imageUrl, 2048)
      const price = Number(body.price)
      if (!validUuid(body.id) || !Number.isFinite(price) || price < 0) return response({ error: 'Revise o preço e o serviço.' }, 400)
      if (imageUrl && (!imageUrl.startsWith('https://') || !imageUrl.includes('.public.blob.vercel-storage.com/'))) return response({ error: 'A foto precisa ser enviada ou gerada pela plataforma.' }, 400)
      const [updated] = await db.update(services).set({ description: description || null, image_url: imageUrl || null, price: String(price) })
        .where(and(eq(services.id, body.id), eq(services.business_id, business.id))).returning({ id: services.id })
      if (!updated) return response({ error: 'Serviço não encontrado.' }, 404)
      return response({ ok: true })
    }

    if (action === 'service-price') {
      const price = Number(body.price)
      if (!validUuid(body.id) || !Number.isFinite(price) || price < 0) return response({ error: 'Preço inválido.' }, 400)
      await db.update(services).set({ price: String(price) }).where(and(eq(services.id, body.id), eq(services.business_id, business.id)))
      return response({ ok: true })
    }

    if (action === 'product-update') {
      if (!validUuid(body.id)) return response({ error: 'Produto inválido.' }, 400)
      const name = text(body.name, 120)
      const price = Number(body.price)
      const stock = Number(body.stock)
      const variants = body.variants === undefined ? undefined : normalizeProductVariants(body.variants)
      if (!name || !Number.isFinite(price) || price <= 0 || !Number.isSafeInteger(stock) || stock < 0 || stock > 1_000_000 || typeof body.published !== 'boolean' || (body.variants !== undefined && !variants)) return response({ error: 'Revise nome, preço, estoque e variações.' }, 400)
      const imageUrl = body.imageUrl === undefined ? undefined : text(body.imageUrl, 2048)
      if (imageUrl && (!imageUrl.startsWith('https://') || !imageUrl.includes('.public.blob.vercel-storage.com/'))) return response({ error: 'A imagem precisa ser enviada pelo formulário seguro da loja.' }, 400)
      const result = await db.transaction(async tx => {
        const existingVariants = variants === undefined ? [] : await tx.select({ id: productVariants.id }).from(productVariants).where(eq(productVariants.product_id, body.id))
        const existingIds = new Set(existingVariants.map(variant => variant.id))
        if (variants?.some(variant => variant.id && !existingIds.has(variant.id))) return 'invalid-variants'
        const [updated] = await tx.update(products).set({ name, price: String(price), stock, published: body.published, ...(imageUrl !== undefined ? { image_url: imageUrl || null } : {}) })
          .where(and(eq(products.id, body.id), eq(products.business_id, business.id))).returning({ id: products.id })
        if (!updated) return 'missing-product'
        if (variants !== undefined) {
          const retainedIds = new Set(variants.filter(variant => variant.id).map(variant => variant.id))
          for (const existingVariant of existingVariants) {
            if (!retainedIds.has(existingVariant.id)) await tx.delete(productVariants).where(and(eq(productVariants.id, existingVariant.id), eq(productVariants.product_id, body.id)))
          }
          for (const variant of variants) {
            const values = { name: variant.name, price: String(variant.price), stock: variant.stock }
            if (variant.id) await tx.update(productVariants).set(values).where(and(eq(productVariants.id, variant.id), eq(productVariants.product_id, body.id)))
            else await tx.insert(productVariants).values({ product_id: body.id, ...values })
          }
        }
        return 'ok'
      })
      if (result === 'invalid-variants') return response({ error: 'Uma variação não pertence a este produto. Atualize a página e tente novamente.' }, 400)
      if (result === 'missing-product') return response({ error: 'Produto não encontrado.' }, 404)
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

    if (action === 'business-account') {
      if (!await requireAdmin(request)) return response({ error: 'Acesso negado.' }, 403)
      if (!validUuid(id)) return response({ error: 'Conta de negócio inválida.' }, 400)
      const [business] = await db.select().from(businesses).where(eq(businesses.id, id)).limit(1)
      if (!business) return response({ error: 'Conta de negócio não encontrada.' }, 404)
      const [priorWarning] = await db.select({ id: businessNotifications.id }).from(businessNotifications)
        .where(and(eq(businessNotifications.business_id, business.id), eq(businessNotifications.kind, 'warning'))).limit(1)
      if (!priorWarning) return response({ error: 'Envie uma advertência ao vendedor antes de eliminar a conta.' }, 409)
      const subscriptions = await db.select().from(businessSubscriptions)
        .where(eq(businessSubscriptions.business_id, business.id))
      const reason = text(searchParams.get('reason'), 20)
      const isPolicyRemoval = reason === 'policy'
      if (!isPolicyRemoval && subscriptions.some(subscription => ['active', 'trialing'].includes(subscription.status))) {
        return response({ error: 'Esta conta tem uma assinatura ativa ou em período de avaliação e não pode ser removida por falta de pagamento.' }, 409)
      }
      for (const subscription of subscriptions) {
        const cancellableStatuses = isPolicyRemoval ? ['active', 'trialing', 'past_due', 'incomplete'] : ['past_due', 'incomplete']
        if (cancellableStatuses.includes(subscription.status) && subscription.stripe_subscription_id) {
          await getStripe().subscriptions.cancel(subscription.stripe_subscription_id)
        }
      }
      const ownedBusinesses = await db.select({ id: businesses.id }).from(businesses)
        .where(eq(businesses.owner, business.owner))
      await db.transaction(async tx => {
        await tx.delete(invoices).where(eq(invoices.business_id, business.id))
        await tx.delete(businessNotifications).where(eq(businessNotifications.business_id, business.id))
        await tx.delete(bookings).where(eq(bookings.business_id, business.id))
        const businessProducts = await tx.select({ id: products.id }).from(products).where(eq(products.business_id, business.id))
        if (businessProducts.length) await tx.delete(productVariants).where(inArray(productVariants.product_id, businessProducts.map(product => product.id)))
        await tx.delete(products).where(eq(products.business_id, business.id))
        await tx.delete(services).where(eq(services.business_id, business.id))
        await tx.delete(businessSubscriptions).where(eq(businessSubscriptions.business_id, business.id))
        await tx.delete(businesses).where(eq(businesses.id, business.id))
        if (ownedBusinesses.length === 1 && ownedBusinesses[0].id === business.id) {
          const [owner] = await tx.select({ email: authUsers.email }).from(authUsers).where(eq(authUsers.id, business.owner)).limit(1)
          const [admin] = owner?.email ? await tx.select({ email: admins.email }).from(admins).where(eq(admins.email, owner.email.toLowerCase())).limit(1) : []
          if (owner && !admin) await tx.delete(authUsers).where(eq(authUsers.id, business.owner))
        }
      })
      return response({ ok: true })
    }

    if (action === 'notification') {
      if (!validUuid(id)) return response({ error: 'Notificação inválida.' }, 400)
      const business = await businessForOwner(auth.user.id)
      if (!business) return response({ error: 'Negócio não encontrado.' }, 404)
      const [deleted] = await db.delete(businessNotifications).where(and(
        eq(businessNotifications.id, id),
        eq(businessNotifications.business_id, business.id),
        eq(businessNotifications.owner_id, auth.user.id),
      )).returning({ id: businessNotifications.id })
      if (!deleted) return response({ error: 'Notificação não encontrada.' }, 404)
      return response({ ok: true })
    }
    if (!validUuid(id) || !['service', 'product'].includes(action)) return response({ error: 'Ação inválida.' }, 400)
    const business = await businessForOwner(auth.user.id)
    if (!business) return response({ error: 'Negócio não encontrado.' }, 404)
    if (business.status === 'blocked') return response({ error: 'A conta está bloqueada. Consulte as notificações no painel.' }, 403)
    if (action === 'product') {
      const deleted = await db.transaction(async tx => {
        const [product] = await tx.select({ id: products.id }).from(products).where(and(eq(products.id, id), eq(products.business_id, business.id))).limit(1)
        if (!product) return false
        await tx.delete(productVariants).where(eq(productVariants.product_id, product.id))
        await tx.delete(products).where(and(eq(products.id, product.id), eq(products.business_id, business.id)))
        return true
      })
      if (!deleted) return response({ error: 'Produto não encontrado.' }, 404)
    } else {
      await db.delete(services).where(and(eq(services.id, id), eq(services.business_id, business.id)))
    }
    return response({ ok: true })
  } catch {
    return response({ error: 'Erro ao remover os dados.' }, 500)
  }
}
