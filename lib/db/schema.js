import { boolean, integer, jsonb, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

export const plans = pgTable('plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  price: numeric('price').notNull().default('0'),
  trial_days: integer('trial_days').notNull().default(0),
  features: text('features'),
  active: boolean('active').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const businesses = pgTable('businesses', {
  id: uuid('id').defaultRandom().primaryKey(),
  owner: text('owner').notNull(),
  slug: text('slug').notNull().unique(),
  type: text('type').notNull(),
  name: text('name').notNull(),
  country: text('country'),
  currency: text('currency').notNull().default('AOA'),
  stripe_account_id: text('stripe_account_id'),
  payment_methods: jsonb('payment_methods').notNull().default([]),
  city: text('city'),
  whatsapp: text('whatsapp'),
  hours: text('hours'),
  plan_id: uuid('plan_id'),
  status: text('status').notNull().default('active'),
  policy_reason: text('policy_reason'),
  blocked_at: timestamp('blocked_at', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const businessNotifications = pgTable('business_notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  business_id: uuid('business_id').notNull(),
  owner_id: text('owner_id').notNull(),
  kind: text('kind').notNull(),
  message: text('message').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  read_at: timestamp('read_at', { withTimezone: true }),
})

export const services = pgTable('services', {
  id: uuid('id').defaultRandom().primaryKey(),
  business_id: uuid('business_id').notNull(),
  name: text('name').notNull(),
  price: numeric('price').notNull().default('0'),
  duration: integer('duration').notNull().default(0),
  description: text('description'),
  image_url: text('image_url'),
})

export const products = pgTable('products', {
  id: uuid('id').defaultRandom().primaryKey(),
  business_id: uuid('business_id').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  price: numeric('price', { precision: 14, scale: 2 }).notNull().default('0'),
  stock: integer('stock').notNull().default(0),
  category: text('category'),
  image_url: text('image_url'),
  published: boolean('published').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const productVariants = pgTable('product_variants', {
  id: uuid('id').defaultRandom().primaryKey(),
  product_id: uuid('product_id').notNull(),
  name: text('name').notNull(),
  price: numeric('price', { precision: 14, scale: 2 }).notNull(),
  stock: integer('stock').notNull().default(0),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const bookings = pgTable('bookings', {
  id: uuid('id').defaultRandom().primaryKey(),
  business_id: uuid('business_id').notNull(),
  customer: text('customer').notNull(),
  phone: text('phone'),
  service: text('service'),
  price: numeric('price').notNull().default('0'),
  scheduled_at: timestamp('scheduled_at', { withTimezone: true }).notNull(),
  status: text('status').notNull(),
  address: text('address'),
  payment: text('payment'),
  payment_reference: text('payment_reference'),
  payment_proof_path: text('payment_proof_path'),
  payment_status: text('payment_status').notNull().default('unpaid'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const businessSubscriptions = pgTable('business_subscriptions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('userId').notNull(),
  business_id: uuid('business_id').notNull(),
  plan_id: uuid('plan_id').notNull(),
  stripe_customer_id: text('stripe_customer_id'),
  stripe_subscription_id: text('stripe_subscription_id').notNull().unique(),
  status: text('status').notNull(),
  current_period_end: timestamp('current_period_end', { withTimezone: true }),
  cancel_at_period_end: boolean('cancel_at_period_end').notNull().default(false),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const invoices = pgTable('invoices', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('userId').notNull(),
  business_id: uuid('business_id').notNull(),
  source_booking_id: uuid('source_booking_id'),
  invoice_number: text('invoice_number').notNull(),
  customer_name: text('customer_name').notNull(),
  customer_email: text('customer_email'),
  customer_phone: text('customer_phone'),
  items: jsonb('items').notNull().default([]),
  subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  total: numeric('total', { precision: 14, scale: 2 }).notNull(),
  currency: text('currency').notNull().default('AOA'),
  status: text('status').notNull().default('issued'),
  paid_at: timestamp('paid_at', { withTimezone: true }),
  due_at: timestamp('due_at', { withTimezone: true }),
  notes: text('notes'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const admins = pgTable('admins', {
  email: text('email').primaryKey(),
})
