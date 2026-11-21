'use client'
import { useState } from 'react'
import { apiRequest, jsonBody } from '../../lib/api'
import { sb } from '../../lib/supabase'
import { N } from '../../lib/niches'

export default function Signup() {
  const [type, setType] = useState('barbearia')
  const [f, setF] = useState({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })
  async function go() {
    if (!f.name || !f.email || (f.pass || '').length < 6) return setErr('Preencha nome, email e palavra-passe (mín. 6).')
    setBusy(true); setErr('')
    const { data, error } = await sb.auth.signUp({ email: f.email, password: f.pass })
    if (error || !data.session) { setBusy(false); return setErr(error?.message || 'A confirmação de email precisa estar desativada para entrar imediatamente.') }
    try {
      await apiRequest('/api/data', { method: 'POST', body: jsonBody({ action: 'signup-business', name: f.name, email: f.email, type, city: f.city, whatsapp: f.wa, hours: f.hours }) })
      location.href = '/dashboard'
    } catch (error) {
      setBusy(false)
      setErr(error.message)
    }
  }
  return <div className="wrap" style={{ '--ac': N[type].color }}><div className="card">
    <h2>Qual é o teu tipo de negócio?</h2>
    <div className="g3">{Object.entries(N).map(([k, v]) => <button type="button" key={k} className={'nc' + (k === type ? ' on' : '')} style={{ '--ac': v.color }} onClick={() => setType(k)}><b>{v.icon}</b>{v.name}</button>)}</div>
    {[['name', 'Nome do negócio'], ['city', 'Cidade'], ['wa', 'WhatsApp (244...)'], ['hours', 'Horário (08h–20h)'], ['email', 'Email'], ['pass', 'Palavra-passe']].map(([k, l]) => <label key={k}>{l}<input type={k === 'pass' ? 'password' : k === 'email' ? 'email' : 'text'} onChange={set(k)} /></label>)}
    <div className="er">{err}</div><button style={{ width: '100%' }} disabled={busy} onClick={go}>{busy ? 'A criar…' : 'Criar conta grátis'}</button></div></div>
}
