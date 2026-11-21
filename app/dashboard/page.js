'use client'
import { useEffect, useState } from 'react'
import { sb } from '../../lib/supabase'
import { N, done, kz } from '../../lib/niches'
export default function Dash() {
  const [b, setB] = useState(null), [bk, setBk] = useState([]), [sv, setSv] = useState([]), [tab, setTab] = useState('hoje'), [n, setNew] = useState({}), [ns, setNs] = useState({})
  async function load() {
    const { data: { session } } = await sb.auth.getSession(); if (!session) return (location.href = '/login')
    const { data: biz } = await sb.from('businesses').select('*').eq('owner', session.user.id).single(); setB(biz)
    const [x, y] = await Promise.all([sb.from('bookings').select('*').eq('business_id', biz.id).order('scheduled_at', { ascending: false }), sb.from('services').select('*').eq('business_id', biz.id).order('name')])
    setBk(x.data || []); setSv(y.data || [])
  }
  useEffect(() => { load() }, [])
  if (!b) return <div className="wrap">A carregar…</div>
  const C = N[b.type], D = done(b.type), td = new Date().toDateString(), tb = bk.filter(r => new Date(r.scheduled_at).toDateString() === td)
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return [d.toLocaleDateString('pt-PT', { weekday: 'short' }), bk.filter(r => r.status === D && new Date(r.scheduled_at).toDateString() === d.toDateString()).reduce((s, r) => s + +r.price, 0)] })
  const mx = Math.max(1, ...days.map(d => d[1])), link = typeof window !== 'undefined' ? `${location.origin}/b/${b.slug}` : ''
  const clients = Object.values(bk.reduce((m, r) => { const c = m[r.phone || r.customer] ||= { n: r.customer, p: r.phone, v: 0, f: 0 }; r.status === D && c.v++; r.status === 'Faltou' && c.f++; return m }, {}))
  const add = async () => { const s = sv.find(x => x.name === n.svc) || sv[0]; if (!n.c || !s) return; await sb.from('bookings').insert({ business_id: b.id, customer: n.c, phone: n.t, service: s.name, price: s.price, scheduled_at: n.w || new Date().toISOString(), status: C.status[0] }); setNew({}); load() }
  const setSt = async (id, status) => { await sb.from('bookings').update({ status }).eq('id', id); load() }
  const addSv = async () => { if (!ns.n) return; await sb.from('services').insert({ business_id: b.id, name: ns.n, price: +ns.p || 0 }); setNs({}); load() }
  const wa = r => `https://wa.me/${(r.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(`Olá ${r.customer}, ${r.status === 'Saiu para entrega' ? 'o teu pedido saiu para entrega!' : 'lembrete: ' + r.service + ' em ' + new Date(r.scheduled_at).toLocaleString('pt-PT')} – ${b.name}`)}`
  return <div className="wrap" style={{ '--ac': C.color }}>
    <div className="row"><h2>{C.icon} {b.name}</h2><button className="g s" onClick={async () => { await sb.auth.signOut(); location.href = '/' }}>Sair</button></div>
    <div className="tabs">{[['hoje', 'Hoje'], ['ag', b.type === 'hamburgueria' ? 'Pedidos' : 'Agenda'], ['cli', 'Clientes'], ['sv', b.type === 'hamburgueria' ? 'Cardápio' : 'Serviços'], ['lk', 'Link público']].map(([i, l]) => <button key={i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{l}</button>)}</div>
    {tab === 'hoje' && <><div className="k"><div><small>Hoje</small><b>{tb.length}</b></div><div><small>Faturou hoje</small><b>{kz(tb.filter(r => r.status === D).reduce((s, r) => s + +r.price, 0))}</b></div><div><small>Faltas</small><b>{bk.filter(r => r.status === 'Faltou').length}</b></div></div>
      <div className="card"><h3>Semana</h3><div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 110 }}>{days.map(([d, v], i) => <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: 11 }}><div style={{ height: Math.max(3, v / mx * 80), background: 'var(--ac)', borderRadius: '6px 6px 0 0' }} />{d}</div>)}</div></div></>}
    {tab === 'ag' && <><div className="card"><h3>Novo</h3><label>Cliente<input value={n.c || ''} onChange={e => setNew({ ...n, c: e.target.value })} /></label><label>Telefone<input value={n.t || ''} onChange={e => setNew({ ...n, t: e.target.value })} /></label>
      <label>Serviço<select onChange={e => setNew({ ...n, svc: e.target.value })}>{sv.map(s => <option key={s.id}>{s.name}</option>)}</select></label><label>Data e hora<input type="datetime-local" onChange={e => setNew({ ...n, w: e.target.value })} /></label><button onClick={add}>Adicionar</button></div>
      <div className="card">{bk.map(r => <div className="row" key={r.id}><div><b>{r.customer}</b><small>{r.service} · {new Date(r.scheduled_at).toLocaleString('pt-PT')} · {kz(r.price)}{r.address ? ' · ' + r.address : ''}{r.payment ? ' · ' + r.payment : ''}</small></div>
        <div style={{ display: 'flex', gap: 6 }}><select value={r.status} onChange={e => setSt(r.id, e.target.value)}>{C.status.map(s => <option key={s}>{s}</option>)}</select><a className="btn s" style={{ background: '#25d366' }} href={wa(r)} target="_blank">💬</a></div></div>)}</div></>}
    {tab === 'cli' && <div className="card">{clients.map(c => <div className="row" key={c.n + c.p}><div><b>{c.n}</b><small>{c.p} · {c.v} visitas{c.f ? ` · ${c.f} faltas` : ''}</small></div>{b.type === 'barbearia' && <span>{c.v % 10}/10 {c.v >= 10 && '🎁'}</span>}</div>)}</div>}
    {tab === 'sv' && <><div className="card">{sv.map(s => <div className="row" key={s.id}><b>{s.name}</b><span><input type="number" style={{ width: 110 }} defaultValue={s.price} onBlur={async e => { await sb.from('services').update({ price: +e.target.value }).eq('id', s.id) }} /> <button className="g s" onClick={async () => { await sb.from('services').delete().eq('id', s.id); load() }}>✕</button></span></div>)}</div>
      <div className="card"><h3>Adicionar</h3><label>Nome<input value={ns.n || ''} onChange={e => setNs({ ...ns, n: e.target.value })} /></label><label>Preço<input type="number" value={ns.p || ''} onChange={e => setNs({ ...ns, p: e.target.value })} /></label><button onClick={addSv}>Adicionar</button></div></>}
    {tab === 'lk' && <div className="card"><h3>Página pública</h3><input readOnly value={link} /><a className="btn" href={`/b/${b.slug}`}>Abrir</a></div>}
  </div>
}
