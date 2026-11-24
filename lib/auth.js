import { betterAuth } from 'better-auth'
import { pool } from './db'

const baseURL =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : null) ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ??
  process.env.V0_RUNTIME_URL ??
  'http://localhost:3000'

function normalizeOrigin(value) {
  if (!value) return null
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

const previewOrigins = [
  process.env.V0_RUNTIME_URL,
  process.env.V0_DEV_APP_URL,
  process.env.V0_BUILD_URL,
  process.env.V0_SANDBOX_URL,
  'https://falha-no-deploy-99dda08e23089ba5.v0.build',
]

export const authTrustedOrigins = [
  ...(process.env.NODE_ENV === 'development'
    ? ['http://localhost:3000', ...previewOrigins]
    : []),
  ...(process.env.NODE_ENV === 'production'
    ? [
        process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
        process.env.VERCEL_PROJECT_PRODUCTION_URL
          ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
          : null,
        process.env.BETTER_AUTH_URL,
      ]
    : []),
].map(normalizeOrigin).filter(Boolean)

export function isTrustedRequestOrigin(origin, requestOrigin) {
  if (!origin) return true
  const normalizedOrigin = normalizeOrigin(origin)
  return Boolean(normalizedOrigin && (
    normalizedOrigin === normalizeOrigin(requestOrigin) ||
    authTrustedOrigins.includes(normalizedOrigin)
  ))
}

export const auth = betterAuth({
  database: pool,
  baseURL,
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    requireEmailVerification: false,
  },
  trustedOrigins: authTrustedOrigins,
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  ...(process.env.NODE_ENV === 'development'
    ? {
        advanced: {
          defaultCookieAttributes: {
            sameSite: 'none',
            secure: true,
          },
        },
      }
    : {}),
})
