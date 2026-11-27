import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE, createAdminSession, hasAdminSession } from '@/lib/admin-session'
import { isTrustedRequestOrigin } from '@/lib/auth'

export const runtime = 'nodejs'

function validOrigin(request) {
  const origin = request.headers.get('origin')
  return Boolean(origin && isTrustedRequestOrigin(origin, new URL(request.url).origin))
}

function cookieOptions(maxAge) {
  const sameSite = process.env.NODE_ENV === 'development' ? 'None' : 'Lax'
  const secure = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'production'
  return `${ADMIN_SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=${sameSite}; Max-Age=${maxAge}${secure ? '; Secure' : ''}`
}

export async function GET(request) {
  return NextResponse.json({ authenticated: hasAdminSession(request) })
}

export async function POST(request) {
  if (!validOrigin(request)) return NextResponse.json({ error: 'Pedido inválido.' }, { status: 403 })

  const configuredPassword = process.env.ADMIN_PASSWORD
  if (!configuredPassword || !process.env.BETTER_AUTH_SECRET) {
    return NextResponse.json({ error: 'A senha administrativa ainda não está configurada no ambiente.' }, { status: 503 })
  }

  let password
  try {
    const body = await request.json()
    password = typeof body?.password === 'string' ? body.password : ''
  } catch {
    return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 400 })
  }

  const supplied = Buffer.from(password.slice(0, 1024))
  const expected = Buffer.from(configuredPassword)
  const matches = supplied.length === expected.length && timingSafeEqual(supplied, expected)
  if (!matches) return NextResponse.json({ error: 'Senha incorreta.' }, { status: 401 })

  const session = createAdminSession()
  if (!session) return NextResponse.json({ error: 'Não foi possível iniciar a sessão.' }, { status: 503 })

  const response = NextResponse.json({ authenticated: true })
  response.headers.set('Set-Cookie', `${ADMIN_SESSION_COOKIE}=${session}; HttpOnly; Path=/; SameSite=${process.env.NODE_ENV === 'development' ? 'None' : 'Lax'}; Max-Age=${ADMIN_SESSION_MAX_AGE};${process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'production' ? ' Secure;' : ''}`)
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export async function DELETE(request) {
  if (!validOrigin(request)) return NextResponse.json({ error: 'Pedido inválido.' }, { status: 403 })
  const response = NextResponse.json({ authenticated: false })
  response.headers.set('Set-Cookie', cookieOptions(0))
  response.headers.set('Cache-Control', 'no-store')
  return response
}
