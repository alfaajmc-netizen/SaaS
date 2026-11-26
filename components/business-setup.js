'use client'

import { useState } from 'react'
import { apiRequest, jsonBody } from '../lib/api'
import { N } from '../lib/niches'
import { COUNTRIES, currencyForCountry, isCurrencyAllowedForCountry } from '../lib/countries'

export default function BusinessSetup({ onCreated }) {
  const [form, setForm] = useState({ type: 'ecommerce' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!currencyForCountry(form.country) || !isCurrencyAllowedForCountry(form.country, form.currency)) {
      setError('Seleciona o país e a moeda da loja.')
      return
    }

    setBusy(true)
    try {
      await apiRequest('/api/data', {
        method: 'POST',
        body: jsonBody({
          action: 'signup-business',
          name: form.name,
          type: form.type,
          country: form.country,
          currency: form.currency,
          city: form.city,
          whatsapp: form.whatsapp,
          hours: form.hours,
        }),
      })
      await onCreated()
    } catch (failure) {
      setError(failure.message || 'Não foi possível concluir a configuração. Tente novamente.')
      setBusy(false)
    }
  }

  return <main className="wrap">
    <section className="card" aria-labelledby="business-setup-heading">
      <span className="auth-eyebrow">Configuração da loja</span>
      <h1 id="business-setup-heading">Falta configurar o teu negócio</h1>
      <p>A tua conta de acesso está ativa, mas ainda não há um negócio ligado a ela. Preenche estes dados para abrir o painel da loja.</p>
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-field">
          <label htmlFor="setup-name">Nome do negócio</label>
          <input id="setup-name" autoComplete="organization" maxLength={100} placeholder="Ex.: Loja Central" value={form.name || ''} onChange={set('name')} required />
        </div>
        <div className="auth-field">
          <label htmlFor="setup-type">Tipo de negócio</label>
          <select id="setup-type" value={form.type} onChange={set('type')} required>
            {Object.entries(N).map(([key, niche]) => <option key={key} value={key}>{niche.name}</option>)}
          </select>
        </div>
        <div className="auth-field">
          <label htmlFor="setup-country">País do negócio</label>
          <select id="setup-country" autoComplete="country" value={form.country || ''} onChange={event => {
            const country = event.target.value
            setForm(current => ({ ...current, country, currency: currencyForCountry(country) }))
          }} required>
            <option value="" disabled>Seleciona o teu país</option>
            {COUNTRIES.map(country => <option key={country.code} value={country.code}>{country.name} · {country.currency}</option>)}
          </select>
        </div>
        {form.country && <div className="auth-field">
          <label htmlFor="setup-currency">Moeda da loja</label>
          <select id="setup-currency" value={form.currency || currencyForCountry(form.country)} onChange={set('currency')} required>
            <option value={currencyForCountry(form.country)}>{currencyForCountry(form.country)} · moeda local</option>
            {currencyForCountry(form.country) !== 'USD' && <option value="USD">USD · dólar americano</option>}
          </select>
        </div>}
        <div className="auth-field">
          <label htmlFor="setup-city">Cidade <span className="auth-optional">Opcional</span></label>
          <input id="setup-city" autoComplete="address-level2" maxLength={100} placeholder="A tua cidade" value={form.city || ''} onChange={set('city')} />
        </div>
        <div className="auth-field">
          <label htmlFor="setup-whatsapp">WhatsApp <span className="auth-optional">Opcional</span></label>
          <input id="setup-whatsapp" type="tel" autoComplete="tel" inputMode="tel" maxLength={40} placeholder="244 9xx xxx xxx" value={form.whatsapp || ''} onChange={set('whatsapp')} />
        </div>
        <div className="auth-field">
          <label htmlFor="setup-hours">Horário de funcionamento <span className="auth-optional">Opcional</span></label>
          <input id="setup-hours" maxLength={100} placeholder="Ex.: Seg–Sáb, 08h–20h" value={form.hours || ''} onChange={set('hours')} />
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? 'A configurar…' : 'Abrir painel da loja'}
        </button>
      </form>
    </section>
  </main>
}
