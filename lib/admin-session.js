import { createHmac, timingSafeEqual } from 'node:crypto'

export const ADMIN_SESSION_COOKIE = 'unibook_admin_session'
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 8

function signature(expiresAt) {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret) return null
  return createHmac('sha256', secret).update(`admin:${expiresAt}`).digest('base64url')
}

export function createAdminSession() {
  const expiresAt = Math.floor(Date.now() / 1000) + ADMIN_SESSION_MAX_AGE
  const signed = signature(expiresAt)
  return signed ? `${expiresAt}.${signed}` : null
}

export function hasAdminSession(request) {
  const cookieHeader = request.headers.get('cookie') || ''
  const cookie = cookieHeader.split(';').map(value => value.trim()).find(value => value.startsWith(`${ADMIN_SESSION_COOKIE}=`))
  const token = cookie?.slice(ADMIN_SESSION_COOKIE.length + 1)
  if (!token) return false

  const [expiresAt, suppliedSignature, extra] = token.split('.')
  if (!expiresAt || !suppliedSignature || extra || !/^\d+$/.test(expiresAt)) return false
  const expiry = Number(expiresAt)
  const now = Math.floor(Date.now() / 1000)
  if (expiry <= now || expiry > now + ADMIN_SESSION_MAX_AGE) return false

  const expectedSignature = signature(expiresAt)
  if (!expectedSignature || suppliedSignature.length !== expectedSignature.length) return false
  return timingSafeEqual(Buffer.from(suppliedSignature), Buffer.from(expectedSignature))
}
