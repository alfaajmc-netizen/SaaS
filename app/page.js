'use client'
import { useState } from 'react'
import useSWR from 'swr'
import { apiRequest } from '../lib/api'
import { MessageCircle } from 'lucide-react'
import { N, APP } from '../lib/niches'

export default function Home() {
  const [n, setN] = useState('barbearia')
  const t = N[n]
  const { data, isLoading, error } = useSWR('/api/data?resource=plans', apiRequest)
  const plans = data?.plans || []

  return <div style={{ '--ac': t.color }}>
    <header className="hero"><h1>Um sistema para o teu negócio</h1>
      <p>Agenda, clientes, pedidos e página pública num só lugar.</p>
      <a className="btn w" href={`/signup?n=${n}`}>Criar conta grátis</a>
      <p style={{ fontSize: 13 }}>7 dias grátis · <a href="/login">Entrar</a></p></header>
    <main className="wrap">
      <div className="g3">{Object.entries(N).map(([k, v]) => <button type="button" key={k} className={'nc' + (k === n ? ' on' : '')} style={{ '--ac': v.color }} onClick={() => setN(k)}><b>{v.icon}</b>{v.name}</button>)}</div>
      <div className="card"><h2>{t.icon} {APP} para {t.name}</h2>{t.feat.map(f => <p key={f}>✓ {f}</p>)}</div>
      <h2>Preços</h2><div className="g3">
        {isLoading ? <div className="card">A carregar planos…</div> : error ? <div className="card">Não foi possível carregar os planos. Tente novamente mais tarde.</div> : plans.length ? plans.map(p => <div className="card" key={p.id} style={{ textAlign: 'center' }}><b>{p.name}</b><h2>{Number(p.price).toLocaleString('pt-PT')} Kz</h2>{p.features || (p.trial_days ? `${p.trial_days} dias grátis` : 'por mês')}</div>) : <div className="card">Não há planos disponíveis neste momento.</div>}</div>
    </main>
    <a className="wa" href={`https://wa.me/${process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP}`} aria-label="Falar connosco no WhatsApp"><MessageCircle size={22} aria-hidden="true" /><span className="sr-only">Falar connosco no WhatsApp</span></a></div>
}
