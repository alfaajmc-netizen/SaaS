'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { apiRequest, jsonBody } from '../lib/api'

export default function StripeConnectPanel({ business }) {
  const { data, error, isLoading, mutate } = useSWR('/api/data?resource=connect-status', apiRequest, { shouldRetryOnError: false })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function openStripe(action) {
    setBusy(true)
    setMessage('')
    try {
      const result = await apiRequest('/api/data', { method: 'POST', body: jsonBody({ action }) })
      window.location.assign(result.url)
    } catch (failure) {
      setMessage(failure.message || 'Não foi possível abrir a Stripe. Tenta novamente.')
      setBusy(false)
    }
  }

  const ready = data?.connected && data?.detailsSubmitted && data?.chargesEnabled && data?.payoutsEnabled

  return (
    <section className="card stripe-connect-panel" aria-labelledby="stripe-connect-title">
      <span className="billing-kicker">Receber pagamentos</span>
      <h3 id="stripe-connect-title">A tua conta Stripe</h3>
      <p>Conecta uma conta Express e envia os teus dados bancários. A Stripe apresenta a verificação e as opções de payout disponíveis no país selecionado.</p>
      <p><strong>País:</strong> {business.country || 'Não definido'} <span aria-hidden="true">·</span> <strong>Moeda:</strong> {business.currency || '—'}</p>
      {isLoading ? <p role="status">A verificar a ligação segura…</p> : error ? <p className="billing-feedback billing-feedback--error" role="alert">Não foi possível verificar o estado da conta Stripe.</p> : (
        <p className="billing-status" role="status">
          {ready ? 'Conta ligada. Os pagamentos e os payouts estão ativos.' : data?.connected ? 'A configuração da conta ainda não foi concluída.' : 'Ainda não ligaste uma conta Stripe.'}
        </p>
      )}
      {message && <p className="billing-feedback billing-feedback--error" role="alert">{message}</p>}
      <div className="stripe-connect-actions">
        {!ready && <button type="button" disabled={busy || !business.country} onClick={() => openStripe('connect-onboarding')}>
          {busy ? 'A abrir Stripe…' : data?.connected ? 'Continuar configuração' : 'Configurar conta e banco'}
        </button>}
        {data?.connected && data?.detailsSubmitted && <button className="g" type="button" disabled={busy} onClick={() => openStripe('connect-dashboard')}>
          Abrir painel Stripe
        </button>}
      </div>
      {!business.country && <p className="billing-feedback billing-feedback--error">Seleciona um país nas definições do negócio para iniciar a configuração Stripe.</p>}
    </section>
  )
}
