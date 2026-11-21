'use client'
import { useEffect, useState } from 'react'
import { sb } from '../../lib/supabase'
import { N, done, kz } from '../../lib/niches'
const dkey = d => new Date(d).toDateString()
export default function Admin() {
  const [ok, setOk] = useState(null), [B, setB] = useState([]), [K, setK] = useState([]), [P, setP] = useState([]), [tab, setTab] = useState('geral'), [np, setNp] = useState({}), [q, setQ] = useState('')
  async function load() {
    const { data: { session } } = await sb.auth.getSession(); if (!session) return (location.href = '/login')
    const { data: adm } = await sb.rpc('is_admin'); if (!adm) return setOk(false); setOk(true)
    const [b, k, p] = await Promise.all([sb.from('businesses').select('*').order('created_at', { ascending: false }).range(0, 9999), sb.from('bookings').select('business_id,price,status,created_at').range(0, 49999), sb.from('plans').select('*').order('price')])
    setB(b.data || []); setK(k.data || []); setP(p.data || [])
  }
  useEffect(() => { load() }, [])
  if (ok === null) return <div className="wrap">A carregar…</div>
  if (!ok) return <div className="wrap"><div className="card"><h2>Acesso negado</h2>Esta área é só para o dono da plataforma.<br /><a href="/">Voltar</a></div></div>
  const type = Object.fromEntries(B.map(b => [b.id, b.type])), plan = Object.fromEntries(P.map(p => [p.id, p]))
  const st = {}; K.forEach(r => { const s = st[r.business_id] ||= { n: 0, rev: 0 }; s.n++; if (r.status === done(type[r.business_id] || 'barbearia')) s.rev += +r.price })
  const mrr = B.reduce((s, b) => s + (+plan[b.plan_id]?.price || 0), 0), vol = Object.values(st).reduce((s, x) => s + x.rev, 0)
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return [d.getDate(), B.filter(b => dkey(b.created_at) === d.toDateString()).length, K.filter(r => dkey(r.created_at) === d.toDateString()).length] })
  const mx = Math.max(1, ...days.map(d => d[2])), w7 = Date.now() - 7 * 864e5
  const chPlan = async (id, v) => { await sb.from('businesses').update({ plan_id: v || null }).eq('id', id); load() }
  const addPlan = async () => { if (!np.name) return; await sb.from('plans').insert({ name: np.name, price: +np.price || 0, trial_days: +np.trial || 0, features: np.f }); setNp({}); load() }
  const togPlan = async p => { await sb.from('plans').update({ active: !p.active }).eq('id', p.id); load() }
  const delPlan = async p => { if (confirm(`Apagar o plano ${p.name}?`)) { await sb.from('plans').delete().eq('id', p.id); load() } }
  const list = B.filter(b => (b.name + b.city + b.type).toLowerCase().includes(q.toLowerCase()))
  return <div className="wrap">
    <div className="row"><h2>👑 Administração</h2><a className="btn g s" href="/">Site</a></div>
    <div className="tabs">{[['geral', 'Visão geral'], ['neg', 'Negócios'], ['pl', 'Planos']].map(([i, l]) => <button key={i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{l}</button>)}</div>
    {tab === 'geral' && <><div className="k">
      <div><small>Negócios</small><b>{B.length}</b></div><div><small>Novos (7 dias)</small><b>{B.filter(b => +new Date(b.created_at) > w7).length}</b></div>
      <div><small>Receita mensal (MRR)</small><b>{kz(mrr)}</b></div><div><small>Marcações/pedidos</small><b>{K.length}</b></div>
      <div><small>Volume dos clientes</small><b>{kz(vol)}</b></div><div><small>Com plano pago</small><b>{B.filter(b => +plan[b.plan_id]?.price > 0).length}</b></div>
      {Object.entries(N).map(([k, v]) => <div key={k}><small>{v.icon} {v.name}</small><b>{B.filter(b => b.type === k).length}</b></div>)}</div>
      <div className="card"><h3>Marcações por dia (14 dias)</h3><div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 110 }}>{days.map(([d, , n], i) => <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: 10 }}><div title={n} style={{ height: Math.max(3, n / mx * 80), background: 'var(--ac)', borderRadius: '5px 5px 0 0' }} />{d}</div>)}</div></div>
      <div className="card"><h3>Novos negócios por dia</h3>{days.map(([d, n], i) => n ? <span key={i} style={{ marginRight: 10 }}>dia {d}: <b>{n}</b></span> : null)}{!days.some(d => d[1]) && <span style={{ color: 'var(--mu)' }}>Nenhum nos últimos 14 dias.</span>}</div></>}
    {tab === 'neg' && <div className="card"><input placeholder="Pesquisar negócio, cidade ou nicho…" value={q} onChange={e => setQ(e.target.value)} />
      {list.map(b => { const s = st[b.id] || { n: 0, rev: 0 }; return <div className="row" key={b.id}><div><b>{N[b.type]?.icon} {b.name}</b><small>{b.city} · criado {new Date(b.created_at).toLocaleDateString('pt-PT')} · {s.n} registos · {kz(s.rev)} · <a href={`/b/${b.slug}`} target="_blank">página</a></small></div>
        <select value={b.plan_id || ''} onChange={e => chPlan(b.id, e.target.value)}><option value="">Sem plano</option>{P.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div> })}</div>}
    {tab === 'pl' && <><div className="card">{P.map(p => <div className="row" key={p.id}><div><b>{p.name}</b> {!p.active && <small>(inativo)</small>}<small>{kz(p.price)}/mês{p.trial_days ? ` · ${p.trial_days} dias grátis` : ''}{p.features ? ' · ' + p.features : ''} · {B.filter(b => b.plan_id === p.id).length} negócios</small></div>
      <span><button className="g s" onClick={() => togPlan(p)}>{p.active ? 'Desativar' : 'Ativar'}</button> <button className="g s" onClick={() => delPlan(p)}>✕</button></span></div>)}</div>
      <div className="card"><h3>Criar plano</h3><label>Nome<input value={np.name || ''} onChange={e => setNp({ ...np, name: e.target.value })} /></label><label>Preço mensal (Kz)<input type="number" value={np.price || ''} onChange={e => setNp({ ...np, price: e.target.value })} /></label>
        <label>Dias grátis<input type="number" value={np.trial || ''} onChange={e => setNp({ ...np, trial: e.target.value })} /></label><label>Descrição / limites<input value={np.f || ''} onChange={e => setNp({ ...np, f: e.target.value })} /></label><button onClick={addPlan}>Criar plano</button></div></>}
  </div>
}
