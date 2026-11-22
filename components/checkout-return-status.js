'use client'

import { useEffect, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { apiRequest } from '../lib/api'

export default function CheckoutReturnStatus() {
  const [sessionId, setSessionId] = useState('')
  const [cancelled, setCancelled] = useState(false)
  const { mutate: mutateCache } = useSWRConfig()
  const key = sessionId ? `/api/data?resource=plan-session&session_id=${encodeURIComponent(sessionId)}` : null
  const { data, error } = useSWR(key, apiRequest, {
    refreshInterval: result => result?.paid ? 0 : 2000,
    revalidateOnFocus: false,
    onSuccess(result) {
      if (result?.paid) mutateCache('/api/data?resource=dashboard')
    },
  })

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setSessionId(params.get('plan_session') || '')
    setCancelled(params.get('billing') === 'cancelled')
  }, [])

  if (cancelled) return <div className="billing-return" role="status">O checkout foi cancelado. O teu plano atual não foi alterado.</div>
  if (!sessionId) return null
  if (error) return <div className="billing-return billing-return--error" role="alert">Não foi possível confirmar a assinatura. Atualiza o painel ou contacta o suporte.</div>
  if (data?.paid) return <div className="billing-return" role="status">Assinatura {data.planName ? `do plano ${data.planName} ` : ''}confirmada. O painel foi atualizado.</div>
  return <div className="billing-return" role="status">A confirmar o pagamento seguro com a Stripe…</div>
}
