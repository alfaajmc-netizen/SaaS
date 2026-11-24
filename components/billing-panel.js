'use client'

import { useState } from 'react'
import { apiRequest, jsonBody } from '../lib/api'
import { kz } from '../lib/niches'

const activeStatuses = new Set(['active', 'trialing', 'past_due'])
const statusLabels = {
  active: 'Ativa',
  trialing: 'Em período de teste',
  past_due: 'Pagamento pendente',
  canceled: 'Cancelada',
  unpaid: 'Não paga',
  incomplete: 'Aguardando pagamento',
}

function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('pt-PT')
}

export default function BillingPanel({ business, plans = [], subscription, onRefresh }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const hasActiveSubscription = Boolean(subscription && activeStatuses.has(subscription.status))

  async function choosePlan(plan) {
    setBusy(plan.id)
    setError('')
    setNotice('')
    try {
      const result = await apiRequest('/api/data', {
        method: 'POST',
        body: jsonBody({ action: 'plan-checkout', planId: plan.id, requestId: crypto.randomUUID() }),
      })
      if (result.url) {
        window.location.assign(result.url)
        return
      }
      setNotice(`O plano ${result.planName || plan.name} foi ativado.`)
      await onRefresh?.()
    } catch (failure) {
      setError(failure.message || 'Não foi possível atualizar o plano.')
    } finally {
      setBusy('')
    }
  }

  async function manageSubscription() {
    setBusy('portal')
    setError('')
    try {
      const result = await apiRequest('/api/data', {
        method: 'POST',
        body: jsonBody({ action: 'billing-portal' }),
      })
      window.location.assign(result.url)
    } catch (failure) {
      setError(failure.message || 'Não foi possível abrir a gestão da assinatura.')
      setBusy('')
    }
  }

  return (
    <section className="card billing-panel" aria-labelledby="billing-title">
      <div className="billing-heading">
        <div>
          <span className="billing-kicker">Plano do negócio</span>
          <h3 id="billing-title">Escolhe como crescer</h3>
          <p>Os planos pagos renovam mensalmente. Podes gerir ou cancelar a renovação na área segura da Stripe.</p>
        </div>
        {hasActiveSubscription && (
          <button className="g s" type="button" onClick={manageSubscription} disabled={Boolean(busy)}>
            {busy === 'portal' ? 'A abrir…' : 'Gerir assinatura'}
          </button>
        )}
      </div>

      {subscription && (
        <div className="billing-status" role="status">
          <span><strong>Assinatura:</strong> {statusLabels[subscription.status] || subscription.status}</span>
          {subscription.current_period_end && <span>Próxima renovação: {formatDate(subscription.current_period_end)}</span>}
          {subscription.cancel_at_period_end && <span>A renovação automática está cancelada.</span>}
        </div>
      )}

      <div className="billing-plans">
        {plans.map(plan => {
          const current = business.plan_id === plan.id
          const features = (plan.features || '').split(/[\n,]/).map(value => value.trim()).filter(Boolean)
          return (
            <article className={`billing-plan${current ? ' billing-plan--current' : ''}`} key={plan.id}>
              <div className="billing-plan-topline">
                <h4>{plan.name}</h4>
                {current && <span className="billing-current-badge">Plano atual</span>}
              </div>
              <p className="billing-price">{Number(plan.price) === 0 ? 'Grátis' : <>{kz(plan.price, business.currency, business.country)}<small> / mês</small></>}</p>
              {Number(plan.trial_days) > 0 && <p className="billing-trial">{plan.trial_days} dias de teste em novas assinaturas</p>}
              {features.length > 0 && <ul>{features.map((feature, index) => <li key={`${plan.id}-${index}`}>{feature}</li>)}</ul>}
              <button
                className={current ? 'g' : ''}
                type="button"
                disabled={Boolean(busy) || current || hasActiveSubscription}
                onClick={() => choosePlan(plan)}
              >
                {busy === plan.id ? 'A preparar…' : current ? 'Selecionado' : hasActiveSubscription ? 'Gerir assinatura atual' : Number(plan.price) === 0 ? 'Escolher plano grátis' : 'Continuar para pagamento'}
              </button>
            </article>
          )
        })}
      </div>
      {error && <p className="billing-feedback billing-feedback--error" role="alert">{error}</p>}
      {notice && <p className="billing-feedback" role="status">{notice}</p>}
    </section>
  )
}
