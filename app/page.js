'use client'
import { useState, useEffect } from 'react'
import { sb } from '../lib/supabase'
import { N, APP } from '../lib/niches'
export default function Home() {
  const [n, setN] = useState('barbearia'), t = N[n], [pl, setPl] = useState([['Grátis', '0 Kz', '7 dias com tudo'], ['Básico', '15.000 Kz', 'por mês'], ['Pro', '35.000 Kz', 'equipa ilimitada']])
  useEffect(() => { sb.from('plans').select('*').eq('active', true).order('price').then(({ data }) => data?.length && setPl(data.map(p => [p.name, (+p.price).toLocaleString('pt-PT') + ' Kz', p.features || (p.trial_days ? p.trial_days + ' dias grátis' : 'por mês')]))) }, [])
  return <div style={{ '--ac': t.color }}>
    <header className="hero"><h1>Um sistema para o teu negócio</h1>
      <p>Agenda, clientes, pedidos e página pública num só lugar.</p>
      <a className="btn w" href={`/signup?n=${n}`}>Criar conta grátis</a>
      <p style={{ fontSize: 13 }}>7 dias grátis · <a href="/login">Entrar</a></p></header>
    <main className="wrap">
      <div className="g3">{Object.entries(N).map(([k, v]) => <div key={k} className={'nc' + (k === n ? ' on' : '')} style={{ '--ac': v.color }} onClick={() => setN(k)}><b>{v.icon}</b>{v.name}</div>)}</div>
      <div className="card"><h2>{t.icon} {APP} para {t.name}</h2>{t.feat.map(f => <p key={f}>✓ {f}</p>)}</div>
      <h2>Preços</h2><div className="g3">
        {pl.map(([a, b, c]) => <div className="card" key={a} style={{ textAlign: 'center' }}><b>{a}</b><h2>{b}</h2>{c}</div>)}</div>
    </main>
    <a className="wa" href={`https://wa.me/${process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP}`}>💬</a></div>
}
