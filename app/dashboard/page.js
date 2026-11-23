'use client'
import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { apiRequest, jsonBody } from '../../lib/api'
import { authClient } from '../../lib/auth-client'
import { N, done, kz } from '../../lib/niches'
import BillingPanel from '../../components/billing-panel'
import CheckoutReturnStatus from '../../components/checkout-return-status'
import InvoicesPanel from '../../components/invoices-panel'
import ProductManager from '../../components/product-manager'

async function loadDashboard(path) {
  try {
    return await apiRequest(path)
  } catch (error) {
    if (error.status === 401 && typeof window !== 'undefined') window.location.href = '/login'
    throw error
  }
}

export default function Dash() {
  const [tab, setTab] = useState('hoje'), [n, setNew] = useState({}), [ns, setNs] = useState({}), [day, setDay] = useState(''), [err, setErr] = useState('')
  const { data, error, mutate, isLoading } = useSWR('/api/data?resource=dashboard', loadDashboard, { shouldRetryOnError: false })
  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get('tab')
    if (['hoje', 'ag', 'cli', 'sv', 'prod', 'lk', 'inv', 'plan'].includes(requestedTab)) setTab(requestedTab)
  }, [])
  const b = data?.business, bk = data?.bookings || [], sv = data?.services || [], products = data?.products || [], notifications = data?.notifications || []
  if (isLoading) return <div className="wrap">A carregar…</div>
  if (!b) return <div className="wrap"><div className="card">{error?.status === 401 ? 'A abrir sessão…' : 'Não foi possível carregar o negócio.'}</div></div>
  const C = N[b.type], D = done(b.type), td = new Date().toDateString(), tb = bk.filter(r => new Date(r.scheduled_at).toDateString() === td)
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return [d.toLocaleDateString('pt-PT', { weekday: 'short' }), bk.filter(r => r.status === D && new Date(r.scheduled_at).toDateString() === d.toDateString()).reduce((s, r) => s + Number(r.price), 0)] })
  const mx = Math.max(1, ...days.map(d => d[1])), link = typeof window !== 'undefined' ? `${location.origin}/b/${b.slug}` : ''
  const clients = Object.values(bk.reduce((m, r) => { const c = m[r.phone || r.customer] ||= { n: r.customer, p: r.phone, v: 0, f: 0 }; r.status === D && c.v++; r.status === 'Faltou' && c.f++; return m }, {}))
  const visibleBookings = bk.filter(r => !day || new Date(r.scheduled_at).toLocaleDateString('en-CA') === day)
  const request = async (path, options) => { setErr(''); try { await apiRequest(path, options); await mutate() } catch (failure) { setErr(failure.message) } }
  const markNotificationsRead = () => request('/api/data', { method: 'PATCH', body: jsonBody({ action: 'policy-notifications-read' }) })
  const add = async () => {
    const service = sv.find(x => x.id === n.serviceId) || sv[0]
    if (!n.customer || !service) return setErr('Preencha o cliente e selecione um serviço.')
    await request('/api/data', { method: 'POST', body: jsonBody({ action: 'owner-booking', customer: n.customer, phone: n.phone, serviceId: service.id, scheduledAt: n.scheduledAt || new Date().toISOString() }) })
    setNew({})
  }
  const setSt = (id, status) => request('/api/data', { method: 'PATCH', body: jsonBody({ action: 'booking-status', id, status }) })
  const addSv = async () => {
    if (!ns.name) return setErr('Informe o nome do serviço.')
    await request('/api/data', { method: 'POST', body: jsonBody({ action: 'owner-service', name: ns.name, price: Number(ns.price) || 0, duration: Number(ns.duration) || 0 }) })
    setNs({})
  }
  const wa = r => `https://wa.me/${(r.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(`Olá ${r.customer}, ${r.status === 'Saiu para entrega' ? 'o teu pedido saiu para entrega!' : 'lembrete: ' + r.service + ' em ' + new Date(r.scheduled_at).toLocaleString('pt-PT')} – ${b.name}`)}`
  if (b.status === 'blocked') return <div className="wrap policy-locked"><div className="row"><h2>{b.name}</h2><button className="g s" onClick={async () => { await authClient.signOut(); location.href = '/' }}>Sair</button></div>
    <section className="card policy-blocked-notice" role="alert"><h2>Conta bloqueada</h2><p>O acesso às ferramentas do negócio foi suspenso por violação da política da plataforma.</p>{b.policy_reason && <p><b>Motivo:</b> {b.policy_reason}</p>}<p>Consulte os avisos abaixo para ver as comunicações recebidas.</p></section>
    <section className="card policy-notices" aria-label="Avisos da plataforma"><h3>Avisos da plataforma</h3>{notifications.map(item => <article className={`policy-notice policy-notice--${item.kind}`} key={item.id}><b>{item.kind === 'warning' ? 'Advertência' : item.kind === 'unblocked' ? 'Conta reativada' : 'Notificação'}</b><p>{item.message}</p><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('pt-PT')}</time></article>)}</section>
  </div>
  return <div className="wrap" style={{ '--ac': C.color }}>
    <div className="row"><h2>{C.icon} {b.name}</h2><button className="g s" onClick={async () => { await authClient.signOut(); location.href = '/' }}>Sair</button></div>
    <CheckoutReturnStatus />
    {!!notifications.length && <section className="card policy-notices" aria-label="Avisos da plataforma"><div className="row"><h3>Avisos da plataforma</h3>{notifications.some(item => !item.read_at) && <button type="button" className="g s" onClick={markNotificationsRead}>Marcar como lidos</button>}</div>{notifications.map(item => <article className={`policy-notice policy-notice--${item.kind}`} key={item.id}><b>{item.kind === 'warning' ? 'Advertência da plataforma' : item.kind === 'unblocked' ? 'Conta reativada' : 'Notificação'}</b><p>{item.message}</p><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('pt-PT')}</time></article>)}</section>}
    <div className="tabs">{[['hoje', 'Hoje'], ['ag', b.type === 'hamburgueria' || b.type === 'ecommerce' ? 'Pedidos e entregas' : 'Agenda'], ['cli', 'Clientes'], ...(b.type !== 'ecommerce' ? [['sv', b.type === 'hamburgueria' ? 'Cardápio' : 'Serviços']] : []), ['prod', 'Produtos e estoque'], ['lk', 'Link público'], ['inv', 'Faturas'], ['plan', 'Plano premium']].map(([i, l]) => <button key={i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{l}</button>)}</div>
    {tab === 'hoje' && <><div className="k"><div><small>Hoje</small><b>{tb.length}</b></div><div><small>Faturou hoje</small><b>{kz(tb.filter(r => r.status === D).reduce((s, r) => s + Number(r.price), 0))}</b></div><div><small>{b.type === 'hamburgueria' ? 'Em entrega' : 'Faltas'}</small><b>{b.type === 'hamburgueria' ? bk.filter(r => r.status === 'Saiu para entrega').length : bk.filter(r => r.status === 'Faltou').length}</b></div></div>
      <div className="card"><h3>{b.type === 'hamburgueria' ? 'Vendas concluídas' : 'Receita da semana'}</h3><div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 110 }}>{days.map(([d, v], i) => <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: 11 }}><div title={kz(v)} style={{ height: Math.max(3, v / mx * 80), background: 'var(--ac)', borderRadius: '6px 6px 0 0' }} />{d}</div>)}</div></div></>}
    {tab === 'ag' && <><div className="card"><h3>{b.type === 'hamburgueria' ? 'Resumo de entregas' : 'Nova marcação'}</h3>{b.type === 'hamburgueria' ? <p>Atualize os pedidos entre Novo, Em preparo, Saiu para entrega e Entregue. Use o WhatsApp para coordenar a entrega com o cliente.</p> : <><label>Cliente<input value={n.customer || ''} onChange={e => setNew({ ...n, customer: e.target.value })} /></label><label>Telefone<input value={n.phone || ''} onChange={e => setNew({ ...n, phone: e.target.value })} /></label>
      <label>Serviço<select value={n.serviceId || sv[0]?.id || ''} onChange={e => setNew({ ...n, serviceId: e.target.value })}>{sv.map(s => <option key={s.id} value={s.id}>{s.name}{s.duration ? ` · ${s.duration} min` : ''}</option>)}</select></label><label>Data e hora<input type="datetime-local" value={n.scheduledAt || ''} onChange={e => setNew({ ...n, scheduledAt: e.target.value })} /></label><button onClick={add}>Adicionar marcação</button></>}</div>
      <div className="card"><label>Filtrar por dia<input type="date" value={day} onChange={e => setDay(e.target.value)} /></label>{visibleBookings.map(r => <div className="row" key={r.id}><div><b>{r.customer}</b><small>{r.service} · {new Date(r.scheduled_at).toLocaleString('pt-PT')} · {kz(r.price)}{r.address ? ` · Entrega: ${r.address}` : ''}{r.payment ? ` · ${r.payment.startsWith('Stripe · pendente') ? 'Stripe · pagamento pendente' : r.payment}` : ''}{r.phone ? ` · ${r.phone}` : ''}</small></div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><select aria-label={`Estado de ${r.customer}`} value={r.status} disabled={r.payment?.startsWith('Stripe · pendente')} onChange={e => setSt(r.id, e.target.value)}>{C.status.map(s => <option key={s}>{s}</option>)}</select>{r.phone && <a className="btn s" style={{ background: '#25d366' }} href={wa(r)} target="_blank" rel="noreferrer" aria-label={`Contactar ${r.customer} no WhatsApp`}>WhatsApp</a>}</div></div>)}</div></>}
    {tab === 'cli' && <div className="card">{clients.length ? clients.map(c => <div className="row" key={c.n + c.p}><div><b>{c.n}</b><small>{c.p} · {c.v} visitas{c.f ? ` · ${c.f} faltas` : ''}</small></div>{b.type === 'barbearia' && <span>{c.v % 10}/10 {c.v >= 10 && 'bónus disponível'}</span>}</div>) : <p>Ainda não há histórico de clientes.</p>}</div>}
    {tab === 'sv' && <><div className="card">{sv.map(s => <div className="row" key={s.id}><div><b>{s.name}</b><small>{s.duration ? `${s.duration} minutos` : 'Sem duração definida'}</small></div><span><input aria-label={`Preço de ${s.name}`} type="number" min="0" style={{ width: 110 }} defaultValue={s.price} onBlur={e => request('/api/data', { method: 'PATCH', body: jsonBody({ action: 'service-price', id: s.id, price: Number(e.target.value) }) })} /> <button className="g s" aria-label={`Remover ${s.name}`} onClick={() => request(`/api/data?action=service&id=${s.id}`, { method: 'DELETE' })}>Remover</button></span></div>)}</div>
      <div className="card"><h3>{b.type === 'hamburgueria' ? 'Adicionar item ao cardápio' : 'Adicionar serviço'}</h3><label>Nome<input value={ns.name || ''} onChange={e => setNs({ ...ns, name: e.target.value })} /></label><label>Preço<input type="number" min="0" value={ns.price || ''} onChange={e => setNs({ ...ns, price: e.target.value })} /></label>{b.type !== 'hamburgueria' && <label>Duração (minutos)<input type="number" min="0" max="720" value={ns.duration || ''} onChange={e => setNs({ ...ns, duration: e.target.value })} /></label>}<button onClick={addSv}>Adicionar</button></div></>}
    {tab === 'prod' && b.type === 'ecommerce' && <ProductManager products={products} onRefresh={mutate} />}
    {tab === 'lk' && <div className="card"><h3>Página pública</h3><input readOnly aria-label="Link público" value={link} /><a className="btn" href={`/b/${b.slug}`}>Abrir</a></div>}
    {tab === 'inv' && <InvoicesPanel business={b} bookings={bk} />}
    {tab === 'plan' && <BillingPanel business={b} plans={data?.plans || []} subscription={data?.subscription} onRefresh={mutate} />}
    <div className="er" role="status">{err}</div>
  </div>
}
