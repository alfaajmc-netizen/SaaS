'use client'
import { useState } from 'react'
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
    if (error || !data.session) { setBusy(false); return setErr(error?.message || 'Desative "Confirm email" no Supabase (Auth > Providers > Email).') }
    const slug = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 5)
    const { data: fp } = await sb.from('plans').select('id').eq('active', true).order('price').limit(1)
    const { data: b, error: e2 } = await sb.from('businesses').insert({ plan_id: fp?.[0]?.id, owner: data.user.id, slug, type, name: f.name, city: f.city, whatsapp: (f.wa || '').replace(/\D/g, ''), hours: f.hours }).select().single()
    if (e2) { setBusy(false); return setErr(e2.message) }
    await sb.from('services').insert(N[type].svc.map(s => ({ business_id: b.id, name: s[0], price: s[1], duration: s[2] })))
    location.href = '/dashboard'
  }
  return <div className="wrap" style={{ '--ac': N[type].color }}><div className="card">
    <h2>Qual é o teu tipo de negócio?</h2>
    <div className="g3">{Object.entries(N).map(([k, v]) => <div key={k} className={'nc' + (k === type ? ' on' : '')} style={{ '--ac': v.color }} onClick={() => setType(k)}><b>{v.icon}</b>{v.name}</div>)}</div>
    {[['name', 'Nome do negócio'], ['city', 'Cidade'], ['wa', 'WhatsApp (244...)'], ['hours', 'Horário (08h–20h)'], ['email', 'Email'], ['pass', 'Palavra-passe']].map(([k, l]) => <label key={k}>{l}<input type={k === 'pass' ? 'password' : 'text'} onChange={set(k)} /></label>)}
    <div className="er">{err}</div><button style={{ width: '100%' }} disabled={busy} onClick={go}>{busy ? 'A criar…' : 'Criar conta grátis'}</button></div></div>
}
