'use client'
import { useState } from 'react'
import { useParams } from 'next/navigation'
import useSWR from 'swr'
import { apiRequest, jsonBody } from '../../../lib/api'
import { N, kz } from '../../../lib/niches'

export default function Pub() {
  const { slug } = useParams()
  const { data, isLoading } = useSWR(slug ? `/api/data?resource=business&slug=${encodeURIComponent(slug)}` : null, apiRequest)
  const [cart, setCart] = useState({}), [f, setF] = useState({}), [ok, setOk] = useState(), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [requestId, setRequestId] = useState('')
  const b = data?.business, sv = data?.services || []
  if (!isLoading && !b) return <div className="wrap"><h2>Página não encontrada</h2></div>
  if (!b) return <div className="wrap">A carregar…</div>
  const C = N[b.type], burger = b.type === 'hamburgueria', set = k => e => { setF({ ...f, [k]: e.target.value }); setRequestId('') }
  let total = sv.reduce((sum, service) => sum + (cart[service.id] || 0) * Number(service.price), 0)
  if ((f.coupon || '').trim().toUpperCase() === 'PRIMEIRO10') total = Math.round(total * 0.9)

  async function send() {
    if (!f.customer || (burger ? !f.address || !total : !f.scheduledAt || !f.serviceId)) return setErr(burger ? 'Escolha itens e preencha nome e morada.' : 'Escolha um serviço e uma data/hora.')
    setBusy(true); setErr('')
    try {
      const items = Object.entries(cart).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => ({ id, quantity }))
      if (burger && f.payment === 'Stripe') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((f.email || '').trim())) {
          setBusy(false)
          return setErr('Informe um email válido para receber a confirmação do pagamento.')
        }
        const idempotencyId = requestId || crypto.randomUUID()
        setRequestId(idempotencyId)
        const checkout = await apiRequest('/api/data', { method: 'POST', body: jsonBody({ action: 'checkout', businessId: b.id, customer: f.customer, phone: f.phone, email: f.email, address: f.address, coupon: f.coupon, items, requestId: idempotencyId }) })
        window.location.assign(checkout.url)
        return
      }
      const result = await apiRequest('/api/data', { method: 'POST', body: jsonBody({
        action: 'public-booking', businessId: b.id, customer: f.customer, phone: f.phone,
        serviceId: f.serviceId, scheduledAt: f.scheduledAt, address: f.address, payment: f.payment,
        coupon: f.coupon, items,
      }) })
      setOk(result.booking.service)
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  return <div style={{ '--ac': C.color }}><header className="hero"><h1>{C.icon} {b.name}</h1><p>{b.city} · {b.hours}</p><a className="btn" style={{ background: '#25d366' }} href={`https://wa.me/${b.whatsapp}`} aria-label="Contactar no WhatsApp">WhatsApp</a></header>
    <div className="wrap">{ok ? <div className="card" style={{ textAlign: 'center' }}><h2>{burger ? 'Pedido enviado!' : 'Marcação enviada!'}</h2><p>{ok}</p><a className="btn" style={{ background: '#25d366' }} href={`https://wa.me/${b.whatsapp}?text=${encodeURIComponent(`Olá! Sou ${f.customer}: ${ok}`)}`}>Falar no WhatsApp</a></div> : <>
      {burger && <div className="card"><h3>Cardápio</h3>{sv.map(v => <div className="row" key={v.id}><div><b>{v.name}</b><small>{kz(v.price)}</small></div><span><button type="button" className="g s" aria-label={`Remover ${v.name}`} onClick={() => { setCart({ ...cart, [v.id]: Math.max(0, (cart[v.id] || 0) - 1) }); setRequestId('') }}>−</button> <b>{cart[v.id] || 0}</b> <button type="button" className="s" aria-label={`Adicionar ${v.name}`} onClick={() => { setCart({ ...cart, [v.id]: (cart[v.id] || 0) + 1 }); setRequestId('') }}>+</button></span></div>)}</div>}
      <div className="card">{!burger && <><label>Serviço<select value={f.serviceId || sv[0]?.id || ''} onChange={set('serviceId')}>{sv.map(v => <option key={v.id} value={v.id}>{v.name} – {kz(v.price)}{v.duration ? ` · ${v.duration} min` : ''}</option>)}</select></label><label>Data e hora<input type="datetime-local" onChange={set('scheduledAt')} /></label></>}
        <label>Nome<input autoComplete="name" onChange={set('customer')} /></label><label>Telefone<input autoComplete="tel" onChange={set('phone')} /></label>
        {burger && <><label>Morada de entrega<input autoComplete="street-address" onChange={set('address')} required /></label><label>Email para confirmação<input type="email" autoComplete="email" inputMode="email" onChange={set('email')} required={f.payment === 'Stripe'} /></label><label>Pagamento<select value={f.payment || 'Dinheiro'} onChange={set('payment')}><option>Dinheiro</option><option>Multicaixa Express</option><option>Transferência</option><option value="Stripe">Cartão seguro com Stripe</option></select></label><label>Cupom<input placeholder="PRIMEIRO10" onChange={set('coupon')} /></label><h3>Total: {kz(total)}</h3></>}
        <div className="er" role="status">{err}</div><button style={{ width: '100%' }} disabled={busy} onClick={send}>{busy ? 'A enviar…' : burger ? 'Fazer pedido' : 'Confirmar marcação'}</button></div></>}</div></div>
}
