'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { sb } from '../../../lib/supabase'
import { N, kz } from '../../../lib/niches'
export default function Pub() {
  const { slug } = useParams(), [b, setB] = useState(), [sv, setSv] = useState([]), [cart, setCart] = useState({}), [f, setF] = useState({}), [ok, setOk] = useState(), [err, setErr] = useState('')
  useEffect(() => { (async () => { const { data } = await sb.from('businesses').select('*').eq('slug', slug).single(); if (!data) return setB(null); setB(data); const r = await sb.from('services').select('*').eq('business_id', data.id).order('name'); setSv(r.data || []) })() }, [slug])
  if (b === null) return <div className="wrap"><h2>Página não encontrada</h2></div>
  if (!b) return <div className="wrap">A carregar…</div>
  const C = N[b.type], burger = b.type === 'hamburgueria', set = k => e => setF({ ...f, [k]: e.target.value })
  let total = sv.reduce((s, v) => s + (cart[v.id] || 0) * v.price, 0); if ((f.cp || '').trim().toUpperCase() === 'PRIMEIRO10') total = Math.round(total * .9)
  async function send() {
    if (!f.n || (burger ? !f.a || !total : !f.w)) return setErr(burger ? 'Escolha itens e preencha nome e morada.' : 'Preencha nome e data/hora.')
    const item = burger ? sv.filter(v => cart[v.id]).map(v => `${cart[v.id]}x ${v.name}`).join(', ') : f.s || sv[0]?.name
    const price = burger ? total : sv.find(v => v.name === item)?.price
    const { error } = await sb.from('bookings').insert({ business_id: b.id, customer: f.n, phone: f.t, service: item, price, scheduled_at: burger ? new Date().toISOString() : f.w, status: C.status[0], address: f.a, payment: f.y || null })
    error ? setErr(error.message) : setOk(item)
  }
  return <div style={{ '--ac': C.color }}><header className="hero"><h1>{C.icon} {b.name}</h1><p>{b.city} · {b.hours}</p><a className="btn" style={{ background: '#25d366' }} href={`https://wa.me/${b.whatsapp}`}>💬 WhatsApp</a></header>
    <div className="wrap">{ok ? <div className="card" style={{ textAlign: 'center' }}><h1>✅</h1><h2>{burger ? 'Pedido enviado!' : 'Marcação enviada!'}</h2><a className="btn" style={{ background: '#25d366' }} href={`https://wa.me/${b.whatsapp}?text=${encodeURIComponent(`Olá! Sou ${f.n}: ${ok}`)}`}>💬 Falar no WhatsApp</a></div> : <>
      {burger && <div className="card"><h3>Cardápio</h3>{sv.map(v => <div className="row" key={v.id}><div><b>{v.name}</b><small>{kz(v.price)}</small></div><span><button className="g s" onClick={() => setCart({ ...cart, [v.id]: Math.max(0, (cart[v.id] || 0) - 1) })}>−</button> <b>{cart[v.id] || 0}</b> <button className="s" onClick={() => setCart({ ...cart, [v.id]: (cart[v.id] || 0) + 1 })}>+</button></span></div>)}</div>}
      <div className="card">{!burger && <><label>Serviço<select onChange={set('s')}>{sv.map(v => <option key={v.id} value={v.name}>{v.name} – {kz(v.price)}</option>)}</select></label><label>Data e hora<input type="datetime-local" onChange={set('w')} /></label></>}
        <label>Nome<input onChange={set('n')} /></label><label>Telefone<input onChange={set('t')} /></label>
        {burger && <><label>Morada<input onChange={set('a')} /></label><label>Pagamento<select onChange={set('y')}>{['Dinheiro', 'Multicaixa Express', 'Transferência', 'Cartão', 'Pix'].map(x => <option key={x}>{x}</option>)}</select></label><label>Cupom<input placeholder="PRIMEIRO10" onChange={set('cp')} /></label><h3>Total: {kz(total)}</h3></>}
        <div className="er">{err}</div><button style={{ width: '100%' }} onClick={send}>{burger ? 'Fazer pedido' : 'Confirmar marcação'}</button></div></>}</div></div>
}
