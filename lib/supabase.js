import { createClient } from '@supabase/supabase-js'

let client

function getClient() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    if (!url || !key) {
      throw new Error('Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.')
    }

    client = createClient(url, key)
  }

  return client
}

export const sb = new Proxy({}, {
  get(_target, property) {
    const value = getClient()[property]
    return typeof value === 'function' ? value.bind(getClient()) : value
  },
})
