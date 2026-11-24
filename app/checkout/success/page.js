'use client'
import { Suspense } from 'react'
import useSWR from 'swr'
import { useSearchParams } from 'next/navigation'
import { apiRequest } from '../../../lib/api'
import { kz } from '../../../lib/niches'

function CheckoutResult() {
  const params = useSearchParams()
  const sessionId = params.get('session_id')
  const businessSlug = params.get('business')
  const { data, error } = useSWR(sessionId ? `/api/data?resource=checkout-session&session_id=${encodeURIComponent(sessionId)}` : null, apiRequest, {
    refreshInterval: result => result?.paid ? 0 : 2000,
    shouldRetryOnError: false,
  })

  return <main className="wrap">
    <div className="card" style={{ maxWidth: 520, margin: '10vh auto', textAlign: 'center' }}>
      {error ? <><h1>Não foi possível confirmar o pagamento</h1><p>{error.message}</p></> : data?.paid ? <><h1>Pagamento confirmado</h1><p>O pedido foi registado e o pagamento verificado pelo Stripe.</p><p>{data.booking.service} · {kz(data.booking.price, data.booking.currency, data.booking.country)}</p><a className="btn" href={businessSlug ? `/b/${encodeURIComponent(businessSlug)}` : '/'}>Voltar ao negócio</a></> : <><h1>A confirmar pagamento…</h1><p>Estamos a verificar a sessão segura do Stripe.</p></>}
    </div>
  </main>
}

export default function CheckoutSuccess() {
  return <Suspense fallback={<main className="wrap"><div className="card">A carregar confirmação…</div></main>}><CheckoutResult /></Suspense>
}
