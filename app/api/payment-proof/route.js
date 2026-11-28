import { get, put } from '@vercel/blob'
import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { auth, isTrustedRequestOrigin } from '@/lib/auth'
import { db } from '@/lib/db'
import { bookings, businesses } from '@/lib/db/schema'

export const runtime = 'nodejs'
const json = (body, status = 200) => NextResponse.json(body, { status })

export async function POST(request) {
  if (!isTrustedRequestOrigin(request.headers.get('origin'), new URL(request.url).origin)) return json({ error: 'Origem inválida.' }, 403)
  try {
    const form = await request.formData()
    const bookingId = String(form.get('bookingId') || '')
    const file = form.get('file')
    if (!/^[0-9a-f-]{36}$/i.test(bookingId)) return json({ error: 'Pedido inválido.' }, 400)
    if (!(file instanceof File) || file.size < 1 || file.size > 8 * 1024 * 1024 || file.type !== 'application/pdf') return json({ error: 'Escolha um PDF até 8 MB.' }, 400)
    const bytes = Buffer.from(await file.arrayBuffer())
    if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-') return json({ error: 'O ficheiro não é um PDF válido.' }, 400)
    const [booking] = await db.select({ id: bookings.id, payment: bookings.payment, payment_status: bookings.payment_status, payment_proof_path: bookings.payment_proof_path })
      .from(bookings).where(eq(bookings.id, bookingId)).limit(1)
    if (!booking || !booking.payment || !['awaiting_proof', 'under_review'].includes(booking.payment_status)) return json({ error: 'Pedido não encontrado ou já fechado.' }, 404)
    if (booking.payment_proof_path) return json({ error: 'Este pedido já tem um comprovativo enviado.' }, 409)
    const blob = await put(`payment-proofs/${booking.id}/${crypto.randomUUID()}.pdf`, file, { access: 'private', contentType: 'application/pdf', addRandomSuffix: false })
    await db.update(bookings).set({ payment_proof_path: blob.pathname, payment_status: 'under_review' }).where(eq(bookings.id, booking.id))
    return json({ uploaded: true }, 201)
  } catch {
    return json({ error: 'Não foi possível guardar o comprovativo. Tente novamente.' }, 500)
  }
}

export async function GET(request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Inicie sessão para consultar este comprovativo.' }, 401)
  const bookingId = new URL(request.url).searchParams.get('bookingId') || ''
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) return json({ error: 'Pedido inválido.' }, 400)
  const [business] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.owner, session.user.id)).limit(1)
  if (!business) return json({ error: 'Acesso negado.' }, 403)
  const [booking] = await db.select({ payment_proof_path: bookings.payment_proof_path }).from(bookings)
    .where(and(eq(bookings.id, bookingId), eq(bookings.business_id, business.id))).limit(1)
  if (!booking?.payment_proof_path) return json({ error: 'Comprovativo não encontrado.' }, 404)
  try {
    const result = await get(booking.payment_proof_path, { access: 'private' })
    if (!result || result.statusCode === 304) return json({ error: 'Comprovativo não encontrado.' }, 404)
    return new NextResponse(result.stream, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="comprovativo.pdf"', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
  } catch {
    return json({ error: 'Não foi possível abrir o comprovativo.' }, 500)
  }
}
