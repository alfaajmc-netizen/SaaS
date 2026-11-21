import { sb } from './supabase'

export async function apiRequest(path, options = {}) {
  const { data: { session } } = await sb.auth.getSession()
  const headers = new Headers(options.headers)
  if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`)
  if (options.body) headers.set('Content-Type', 'application/json')

  const response = await fetch(path, { ...options, headers })
  const result = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(result.error || 'Não foi possível concluir o pedido.')
    error.status = response.status
    throw error
  }

  return result
}

export function jsonBody(value) {
  return JSON.stringify(value)
}
