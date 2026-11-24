'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, Mail, MapPin, Scissors, Stethoscope, UtensilsCrossed, Clock3, LockKeyhole, Store, Phone } from 'lucide-react'
import AuthShell from '../../components/auth-shell'
import { authClient } from '../../lib/auth-client'
import { apiRequest, jsonBody } from '../../lib/api'
import { N } from '../../lib/niches'
import { COUNTRIES, currencyForCountry, isCurrencyAllowedForCountry } from '../../lib/countries'

const nicheIcons = {
  barbearia: Scissors,
  clinica: Stethoscope,
  hamburgueria: UtensilsCrossed,
}

export default function Signup() {
  const router = useRouter()
  const [type, setType] = useState('barbearia')
  const [form, setForm] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }))

  useEffect(() => {
    const requestedType = new URLSearchParams(window.location.search).get('n')
    if (requestedType && N[requestedType]) setType(requestedType)
  }, [])

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!currencyForCountry(form.country) || !isCurrencyAllowedForCountry(form.country, form.currency)) {
      setError('Seleciona o país e a moeda da vitrine.')
      return
    }
    if ((form.password || '').length < 8) {
      setError('A palavra-passe deve ter pelo menos 8 caracteres.')
      return
    }

    setBusy(true)
    try {
      const result = await authClient.signUp.email({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      })
      if (result.error) throw new Error('Não foi possível criar a conta com estes dados.')

      await apiRequest('/api/data', {
        method: 'POST',
        body: jsonBody({
          action: 'signup-business',
          name: form.name,
          email: form.email,
          type,
          country: form.country,
          currency: form.currency,
          city: form.city,
          whatsapp: form.whatsapp,
          hours: form.hours,
        }),
      })
      router.replace('/dashboard')
      router.refresh()
    } catch (failure) {
      setError(failure.message || 'Não foi possível concluir o cadastro. Tente novamente.')
      setBusy(false)
    }
  }

  return (
    <AuthShell
      accent={N[type].color}
      kicker="Começa hoje"
      headline="Mais tempo para o que faz o teu negócio crescer."
      description="Cria a tua conta e reúne agenda, clientes e pedidos num espaço simples de usar."
    >
      <div className="auth-form-heading">
        <span className="auth-eyebrow">7 dias grátis</span>
        <h2>Cria a tua conta</h2>
        <p>Escolhe o teu negócio e configura o essencial.</p>
      </div>
      <form className="auth-form" onSubmit={submit}>
        <fieldset className="auth-type-fieldset">
          <legend>Que tipo de negócio tens?</legend>
          <div className="auth-choice-grid">
            {Object.entries(N).map(([key, niche]) => {
              const Icon = nicheIcons[key] || Store
              return (
                <button
                  type="button"
                  key={key}
                  className={`auth-choice${type === key ? ' auth-choice--active' : ''}`}
                  aria-pressed={type === key}
                  onClick={() => setType(key)}
                >
                  <Icon aria-hidden="true" />
                  <span>{niche.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="auth-field">
          <label htmlFor="signup-name">Nome do negócio</label>
          <div className="auth-input-wrap"><Store aria-hidden="true" /><input id="signup-name" autoComplete="organization" placeholder="Ex.: Barbearia Central" value={form.name || ''} onChange={set('name')} required /></div>
        </div>
        <div className="auth-field">
          <label htmlFor="signup-country">País do negócio</label>
          <div className="auth-input-wrap"><MapPin aria-hidden="true" /><select id="signup-country" autoComplete="country" value={form.country || ''} onChange={event => {
            const country = event.target.value
            setForm(current => ({ ...current, country, currency: currencyForCountry(country) }))
          }} required>
            <option value="" disabled>Seleciona o teu país</option>
            {COUNTRIES.map(country => <option key={country.code} value={country.code}>{country.name} · {country.currency}</option>)}
          </select></div>
          {form.country && <>
            <label htmlFor="signup-currency">Moeda da vitrine</label>
            <div className="auth-input-wrap"><select id="signup-currency" value={form.currency || currencyForCountry(form.country)} onChange={set('currency')}>
              <option value={currencyForCountry(form.country)}>{currencyForCountry(form.country)} · moeda local</option>
              {currencyForCountry(form.country) !== 'USD' && <option value="USD">USD · dólar americano</option>}
            </select></div>
            <small className="auth-country-hint">Esta será a moeda mostrada aos clientes e usada nos pagamentos.</small>
          </>}
        </div>
        <div className="auth-fields-row">
          <div className="auth-field">
            <label htmlFor="signup-city">Cidade <span className="auth-optional">Opcional</span></label>
            <div className="auth-input-wrap"><MapPin aria-hidden="true" /><input id="signup-city" autoComplete="address-level2" placeholder="A tua cidade" value={form.city || ''} onChange={set('city')} /></div>
          </div>
          <div className="auth-field">
            <label htmlFor="signup-whatsapp">WhatsApp <span className="auth-optional">Opcional</span></label>
            <div className="auth-input-wrap"><Phone aria-hidden="true" /><input id="signup-whatsapp" type="tel" autoComplete="tel" inputMode="tel" placeholder="244 9xx xxx xxx" value={form.whatsapp || ''} onChange={set('whatsapp')} /></div>
          </div>
        </div>
        <div className="auth-field">
          <label htmlFor="signup-hours">Horário de funcionamento <span className="auth-optional">Opcional</span></label>
          <div className="auth-input-wrap"><Clock3 aria-hidden="true" /><input id="signup-hours" placeholder="Ex.: Seg–Sáb, 08h–20h" value={form.hours || ''} onChange={set('hours')} /></div>
        </div>
        <div className="auth-field">
          <label htmlFor="signup-email">Email</label>
          <div className="auth-input-wrap"><Mail aria-hidden="true" /><input id="signup-email" type="email" autoComplete="email" inputMode="email" placeholder="nome@exemplo.com" value={form.email || ''} onChange={set('email')} required /></div>
        </div>
        <div className="auth-field">
          <label htmlFor="signup-password">Palavra-passe</label>
          <div className="auth-input-wrap">
            <LockKeyhole aria-hidden="true" />
            <input id="signup-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} placeholder="Pelo menos 8 caracteres" value={form.password || ''} onChange={set('password')} required />
            <button className="auth-visibility" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}>
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? 'A criar conta…' : 'Criar conta grátis'} {!busy && <ArrowRight aria-hidden="true" />}
        </button>
        <p className="auth-terms">Ao continuar, confirmas que leste os <a href="/politicas/termos-de-uso">termos de uso</a> e a <a href="/politicas/politica-de-privacidade">política de privacidade</a>.</p>
      </form>
      <p className="auth-switch">Já tens conta? <a href="/login">Entrar</a></p>
      <a className="auth-back" href="/">Voltar à página inicial</a>
    </AuthShell>
  )
}
