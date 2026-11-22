export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers)
  if (options.body) headers.set('Content-Type', 'application/json')

  const response = await fetch(path, { ...options, headers, credentials: 'same-origin' })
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
