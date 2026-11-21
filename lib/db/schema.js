import { boolean, integer, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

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
  owner: uuid('owner').notNull(),
  slug: text('slug').notNull().unique(),
  type: text('type').notNull(),
  name: text('name').notNull(),
  city: text('city'),
  whatsapp: text('whatsapp'),
  hours: text('hours'),
  plan_id: uuid('plan_id'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const services = pgTable('services', {
  id: uuid('id').defaultRandom().primaryKey(),
  business_id: uuid('business_id').notNull(),
  name: text('name').notNull(),
  price: numeric('price').notNull().default('0'),
  duration: integer('duration').notNull().default(0),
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
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const admins = pgTable('admins', {
  email: text('email').primaryKey(),
})
