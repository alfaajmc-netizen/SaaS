'use client'
import { useState } from 'react'
import useSWR from 'swr'
import { apiRequest, jsonBody } from '../../lib/api'
import { N, done, kz } from '../../lib/niches'
import AdminWhatsAppContacts from '../../components/admin-whatsapp-contacts'

const dkey = value => new Date(value).toDateString()
async function loadAdmin(path) {
  try {
    return await apiRequest(path)
  } catch (error) {
    if (error.status === 401 && typeof window !== 'undefined') window.location.href = '/login'
    throw error
  }
}

export default function Admin() {
  const [tab, setTab] = useState('geral'), [np, setNp] = useState({}), [q, setQ] = useState(''), [mapQuery, setMapQuery] = useState(''), [mapType, setMapType] = useState(''), [mapCountry, setMapCountry] = useState(''), [mapCity, setMapCity] = useState(''), [err, setErr] = useState(''), [deletingId, setDeletingId] = useState(''), [policyMessages, setPolicyMessages] = useState({}), [adminPassword, setAdminPassword] = useState(''), [passwordPending, setPasswordPending] = useState(false), [passwordError, setPasswordError] = useState('')
  const { data, error, mutate, isLoading } = useSWR('/api/data?resource=admin', loadAdmin, { shouldRetryOnError: false })
  async function unlockAdmin(event) {
    event.preventDefault()
    setPasswordPending(true)
    setPasswordError('')
    try {
      await apiRequest('/api/admin-session', { method: 'POST', body: jsonBody({ password: adminPassword }) })
      setAdminPassword('')
      await mutate()
    } catch (failure) {
      setPasswordError(failure.message)
    } finally {
      setPasswordPending(false)
    }
  }
  if (isLoading) return <div className="wrap">A carregar…</div>
  if (error?.status === 403) return <main className="wrap admin-gate-wrap"><section className="card admin-gate" aria-labelledby="admin-gate-heading"><span className="admin-gate-kicker">Acesso restrito</span><h1 id="admin-gate-heading">Área administrativa</h1><p>Introduza a senha de administração para continuar.</p><form onSubmit={unlockAdmin}><label htmlFor="admin-password">Senha de administração</label><input id="admin-password" type="password" autoComplete="current-password" value={adminPassword} onChange={event => setAdminPassword(event.target.value)} required /><div className="er" role="status">{passwordError}</div><button type="submit" disabled={passwordPending}>{passwordPending ? 'A verificar…' : 'Entrar na administração'}</button></form><a href="/">Voltar ao início</a></section></main>
  if (!data) return <div className="wrap"><div className="card">{error?.message || 'Não foi possível carregar a administração.'}</div></div>
  const B = data.businesses || [], K = data.bookings || [], P = data.plans || []
  const type = Object.fromEntries(B.map(b => [b.id, b.type])), plan = Object.fromEntries(P.map(p => [p.id, p]))
  const st = {}; K.forEach(r => { const s = st[r.business_id] ||= { n: 0, rev: 0 }; s.n++; if (r.status === done(type[r.business_id] || 'barbearia')) s.rev += Number(r.price) })
  const totalsByCurrency = entries => {
    const totals = new Map()
    for (const entry of entries) {
      const currency = entry.currency || 'AOA'
      const current = totals.get(currency) || { amount: 0, country: entry.country }
      totals.set(currency, { amount: current.amount + entry.amount, country: current.country || entry.country })
    }
    return [...totals].map(([currency, total]) => kz(total.amount, currency, total.country)).join(' · ') || kz(0)
  }
  const mrr = totalsByCurrency(B.map(business => ({ currency: business.currency, country: business.country, amount: Number(plan[business.plan_id]?.price) || 0 })))
  const vol = totalsByCurrency(B.map(business => ({ ...business, amount: st[business.id]?.rev || 0 })))
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return [d.getDate(), B.filter(b => dkey(b.created_at) === d.toDateString()).length, K.filter(r => dkey(r.created_at) === d.toDateString()).length] })
  const mx = Math.max(1, ...days.map(d => d[2])), w7 = Date.now() - 7 * 864e5
  const update = async (path, options) => { setErr(''); try { await apiRequest(path, options); await mutate() } catch (failure) { setErr(failure.message) } }
  const chPlan = (id, planId) => update('/api/data', { method: 'PATCH', body: jsonBody({ action: 'business-plan', businessId: id, planId }) })
  const policyAction = async (business, action) => {
    const message = (policyMessages[business.id] || '').trim()
    if (message.length < 8) return setErr('Descreva a infração com pelo menos 8 caracteres.')
    if (action === 'seller-block' && !window.confirm(`Bloquear a conta de ${business.name}? O vendedor já recebeu uma advertência.`)) return
    await update('/api/data', { method: 'POST', body: jsonBody({ action, businessId: business.id, message }) })
    setPolicyMessages(current => ({ ...current, [business.id]: '' }))
  }
  const unblockBusiness = business => update('/api/data', { method: 'PATCH', body: jsonBody({ action: 'seller-unblock', businessId: business.id }) })
  const addPlan = async () => { if (!np.name) return setErr('Informe o nome do plano.')
    await update('/api/data', { method: 'POST', body: jsonBody({ action: 'admin-plan', name: np.name, price: Number(np.price) || 0, trialDays: Number(np.trial) || 0, features: np.features }) })
    setNp({})
  }
  const togPlan = plan => update('/api/data', { method: 'PATCH', body: jsonBody({ action: 'admin-plan', id: plan.id }) })
  const delPlan = async plan => { if (confirm(`Apagar o plano ${plan.name}?`)) await update(`/api/data?action=admin-plan&id=${plan.id}`, { method: 'DELETE' }) }
  const list = B.filter(b => `${b.name}${b.city || ''}${b.type}`.toLowerCase().includes(q.toLowerCase()))
  const mapLocations = B.filter(b => b.city || b.country)
  const mapCountries = [...new Set(mapLocations.map(b => b.country).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'))
  const mapCities = [...new Set(mapLocations.map(b => b.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'))
  const mapList = mapLocations.filter(b =>
    (!mapType || b.type === mapType) &&
    (!mapCountry || b.country === mapCountry) &&
    (!mapCity || b.city === mapCity) &&
    (!mapQuery || `${b.name} ${b.city || ''} ${b.country || ''} ${N[b.type]?.name || b.type}`.toLowerCase().includes(mapQuery.toLowerCase()))
  )
  const unpaid = B.filter(b => !['active', 'trialing'].includes((b.subscription_status || 'none').toLowerCase()))
  const removeBusiness = async (business, policyViolation = false) => {
    const confirmText = `Eliminar permanentemente a conta de ${business.name}?${policyViolation ? ' A conta e os respetivos dados serão eliminados por violação da política. Uma subscrição ativa também será cancelada.' : ''} Serão removidos os dados do negócio, produtos, marcações e faturas.${B.filter(item => item.owner === business.owner).length === 1 ? ' Como este é o único negócio do empresário, a conta de acesso também será eliminada.' : ''}`
    if (!window.confirm(confirmText)) return
    setErr('')
    setDeletingId(business.id)
    try {
      await apiRequest(`/api/data?action=business-account&id=${business.id}&reason=${policyViolation ? 'policy' : 'unpaid'}`, { method: 'DELETE' })
      await mutate()
    } catch (failure) {
      setErr(failure.message)
    } finally {
      setDeletingId('')
    }
  }
  return <div className="wrap">
    <div className="row"><h2>Administração</h2><a className="btn g s" href="/">Site</a></div>
    <div className="tabs">{[['geral', 'Visão geral'], ['neg', 'Negócios'], ['mapa', 'Mapa'], ['policy', 'Política'], ['unpaid', `Sem pagamento (${unpaid.length})`], ['pl', 'Planos']].map(([i, l]) => <button key={i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{l}</button>)}</div>
    {tab === 'geral' && <><div className="k">
      <div><small>Negócios</small><b>{B.length}</b></div><div><small>Novos (7 dias)</small><b>{B.filter(b => +new Date(b.created_at) > w7).length}</b></div>
      <div><small>Receita mensal (MRR)</small><b>{mrr}</b></div><div><small>Marcações/pedidos</small><b>{K.length}</b></div>
      <div><small>Volume dos clientes</small><b>{vol}</b></div><div><small>Com plano pago</small><b>{B.filter(b => Number(plan[b.plan_id]?.price) > 0).length}</b></div><div><small>Sem pagamento ativo</small><b>{unpaid.length}</b></div>
      {Object.entries(N).map(([k, v]) => <div key={k}><small>{v.name}</small><b>{B.filter(b => b.type === k).length}</b></div>)}</div>
      <div className="card"><h3>Marcações por dia (14 dias)</h3><div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 110 }}>{days.map(([d, , count], i) => <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: 10 }}><div title={String(count)} style={{ height: Math.max(3, count / mx * 80), background: 'var(--ac)', borderRadius: '5px 5px 0 0' }} />{d}</div>)}</div></div>
      <div className="card"><h3>Novos negócios por dia</h3>{days.map(([d, count], i) => count ? <span key={i} style={{ marginRight: 10 }}>dia {d}: <b>{count}</b></span> : null)}{!days.some(d => d[1]) && <span style={{ color: 'var(--mu)' }}>Nenhum nos últimos 14 dias.</span>}</div></>}
    {tab === 'neg' && <div className="card"><label>Pesquisar negócio, cidade ou nicho<input value={q} onChange={e => setQ(e.target.value)} /></label>
      {list.map(b => { const stats = st[b.id] || { n: 0, rev: 0 }; return <div className="row" key={b.id}><div><b>{N[b.type]?.name} · {b.name}</b><small>{b.city} · {b.country || 'país antigo'} · {b.currency || 'AOA'} · criado {new Date(b.created_at).toLocaleDateString('pt-PT')} · {stats.n} registos · {kz(stats.rev, b.currency, b.country)} · <a href={`/b/${b.slug}`} target="_blank" rel="noreferrer">página</a></small></div>
        <select aria-label={`Plano de ${b.name}`} value={b.plan_id || ''} onChange={e => chPlan(b.id, e.target.value)}><option value="">Sem plano</option>{P.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div> })}</div>}
    {tab === 'mapa' && <><div className="card">
      <h3>Empresas no Google Maps</h3>
      <p>Filtre as empresas registadas e abra cada localização no Google Maps. A pesquisa usa o nome, a cidade e o país guardados na plataforma.</p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
        <label style={{ flex: '1 1 220px' }}>Pesquisar empresa<input type="search" value={mapQuery} onChange={event => setMapQuery(event.target.value)} placeholder="Nome, cidade ou nicho" /></label>
        <label style={{ flex: '1 1 150px' }}>Nicho<select value={mapType} onChange={event => setMapType(event.target.value)}><option value="">Todos os nichos</option>{Object.entries(N).map(([key, niche]) => <option key={key} value={key}>{niche.name}</option>)}</select></label>
        <label style={{ flex: '1 1 150px' }}>País<select value={mapCountry} onChange={event => setMapCountry(event.target.value)}><option value="">Todos os países</option>{mapCountries.map(country => <option key={country} value={country}>{country}</option>)}</select></label>
        <label style={{ flex: '1 1 150px' }}>Cidade<select value={mapCity} onChange={event => setMapCity(event.target.value)}><option value="">Todas as cidades</option>{mapCities.map(city => <option key={city} value={city}>{city}</option>)}</select></label>
      </div>
      <p role="status">{mapList.length} de {mapLocations.length} empresas com localização</p>
      </div>
      <AdminWhatsAppContacts businesses={mapList} allBusinesses={mapLocations} />
    </>}
    {tab === 'policy' && <><div className="card"><h3>Política da plataforma</h3><p>Registe a infração e envie uma advertência ao vendedor antes de aplicar bloqueio ou eliminação permanente. O vendedor recebe a notificação no painel.</p></div>
      {B.map(b => <div className="card" key={b.id}><div className="row"><div><b>{N[b.type]?.name} · {b.name}</b><small>{b.owner_email || 'Email indisponível'} · {b.policy_warning_count || 0} advertências · Estado: {b.status === 'blocked' ? 'bloqueado' : 'ativo'}</small>{b.policy_reason && <small>Motivo do bloqueio: {b.policy_reason}</small>}</div></div>
        <label htmlFor={`policy-${b.id}`}>Descrição da infração<textarea id={`policy-${b.id}`} rows={3} maxLength={1000} value={policyMessages[b.id] || ''} onChange={event => setPolicyMessages(current => ({ ...current, [b.id]: event.target.value }))} placeholder="Descreva claramente a violação e o que o vendedor deve corrigir." /></label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button className="s" onClick={() => policyAction(b, 'seller-warning')}>Enviar advertência</button>
          {b.status === 'blocked' ? <button className="s g" onClick={() => unblockBusiness(b)}>Desbloquear conta</button> : <button className="s danger" disabled={!b.policy_warning_count} onClick={() => policyAction(b, 'seller-block')}>Bloquear conta</button>}
          <button className="s danger" disabled={deletingId === b.id || !b.policy_warning_count} onClick={() => removeBusiness(b, true)}>{deletingId === b.id ? 'A eliminar…' : 'Eliminar permanentemente'}</button>
        </div>
      </div>)}
    </>}
    {tab === 'unpaid' && <div className="card"><h3>Contas sem pagamento ativo</h3><p>Inclui negócios sem assinatura ativa ou em período de avaliação. A remoção de uma assinatura em atraso também a cancela no Stripe.</p>
      {unpaid.length ? unpaid.map(b => <div className="row" key={b.id}><div><b>{N[b.type]?.name} · {b.name}</b><small>{b.owner_email || 'Email indisponível'} · {b.city || 'Sem cidade'} · Estado: {b.subscription_status || 'sem assinatura'} · <a href={`/b/${b.slug}`} target="_blank" rel="noreferrer">página</a></small></div>
        <button className="s danger" disabled={deletingId === b.id || !b.policy_warning_count} onClick={() => removeBusiness(b)}>{deletingId === b.id ? 'A eliminar…' : b.policy_warning_count ? 'Eliminar conta' : 'Advertir primeiro'}</button></div>) : <p>Não há contas sem pagamento ativo.</p>}</div>}
    {tab === 'pl' && <><div className="card">{P.map(p => <div className="row" key={p.id}><div><b>{p.name}</b> {!p.active && <small>(inativo)</small>}<small>{kz(p.price)}/mês{p.trial_days ? ` · ${p.trial_days} dias grátis` : ''}{p.features ? ` · ${p.features}` : ''} · {B.filter(b => b.plan_id === p.id).length} negócios</small></div>
      <span><button className="g s" onClick={() => togPlan(p)}>{p.active ? 'Desativar' : 'Ativar'}</button> <button className="g s" onClick={() => delPlan(p)}>Remover</button></span></div>)}</div>
      <div className="card"><h3>Criar plano</h3><label>Nome<input value={np.name || ''} onChange={e => setNp({ ...np, name: e.target.value })} /></label><label>Preço mensal (na moeda do negócio)<input type="number" min="0" value={np.price || ''} onChange={e => setNp({ ...np, price: e.target.value })} /></label>
        <label>Dias grátis<input type="number" min="0" max="365" value={np.trial || ''} onChange={e => setNp({ ...np, trial: e.target.value })} /></label><label>Descrição / limites<input value={np.features || ''} onChange={e => setNp({ ...np, features: e.target.value })} /></label><button onClick={addPlan}>Criar plano</button></div></>}
    <div className="er" role="status">{err}</div>
  </div>
}
