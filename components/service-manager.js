'use client'

import { useState } from 'react'
import { ImagePlus, Plus, Sparkles, Trash2 } from 'lucide-react'
import { apiRequest, jsonBody } from '../lib/api'

const emptyService = { name: '', description: '', price: '', duration: '' }

export default function ServiceManager({ services, business, onRefresh }) {
  const [form, setForm] = useState(emptyService)
  const [drafts, setDrafts] = useState({})
  const [pending, setPending] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function draftFor(service) {
    return drafts[service.id] || { description: service.description || '', image_url: service.image_url || '', price: service.price }
  }

  function updateDraft(service, key, value) {
    setDrafts(current => ({
      ...current,
      [service.id]: { ...draftFor(service), ...current[service.id], [key]: value },
    }))
  }

  function clearDraft(serviceId) {
    setDrafts(current => {
      const next = { ...current }
      delete next[serviceId]
      return next
    })
  }

  async function saveDetails(service, overrides = {}) {
    const draft = { ...draftFor(service), ...overrides }
    await apiRequest('/api/data', {
      method: 'PATCH',
      body: jsonBody({ action: 'service-details', id: service.id, description: draft.description, imageUrl: draft.image_url, price: Number(draft.price) }),
    })
    clearDraft(service.id)
    await onRefresh()
  }

  async function createService(event) {
    event.preventDefault()
    setPending('new')
    setMessage('')
    setError('')
    try {
      await apiRequest('/api/data', {
        method: 'POST',
        body: jsonBody({
          action: 'owner-service',
          name: form.name.trim(),
          description: form.description,
          price: Number(form.price),
          duration: Number(form.duration) || 0,
        }),
      })
      setForm(emptyService)
      setMessage('Serviço adicionado. Agora pode publicar uma foto ou criar uma com IA.')
      await onRefresh()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending('')
    }
  }

  async function uploadImage(service, file) {
    if (!file) return
    setPending(`${service.id}:upload`)
    setMessage('')
    setError('')
    try {
      const body = new FormData()
      body.set('file', file)
      body.set('target', 'service')
      const response = await fetch('/api/products/upload', { method: 'POST', body, credentials: 'same-origin' })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'Não foi possível enviar a foto.')
      await saveDetails(service, { image_url: result.url })
      setMessage(`Foto de ${service.name} atualizada.`)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending('')
    }
  }

  async function generateImage(service) {
    setPending(`${service.id}:generate`)
    setMessage('')
    setError('')
    try {
      const draft = draftFor(service)
      const result = await apiRequest('/api/services/generate-image', {
        method: 'POST',
        body: jsonBody({ serviceName: service.name, description: draft.description }),
      })
      await saveDetails(service, { image_url: result.url })
      setMessage(`Foto criada e publicada para ${service.name}.`)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending('')
    }
  }

  async function removeService(service) {
    if (!window.confirm(`Remover o serviço “${service.name}”?`)) return
    setPending(`${service.id}:remove`)
    setMessage('')
    setError('')
    try {
      await apiRequest(`/api/data?action=service&id=${encodeURIComponent(service.id)}`, { method: 'DELETE' })
      await onRefresh()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending('')
    }
  }

  return <section aria-labelledby="service-manager-heading">
    <div className="card">
      <div className="row"><div><span className="billing-kicker">Vitrine pública</span><h3 id="service-manager-heading">{business.type === 'hamburgueria' ? 'Cardápio e serviços' : 'Serviços'}</h3><small>Descrições e fotos aparecem na página pública do negócio.</small></div><b>{services.length}</b></div>
      {services.length ? <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
        {services.map(service => {
          const draft = draftFor(service)
          const serviceBusy = pending.startsWith(`${service.id}:`)
          return <article className="card" key={service.id} style={{ margin: 0, padding: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
              <div style={{ flex: '1 1 190px', maxWidth: 240 }}>
                {draft.image_url ? <img src={draft.image_url} alt={`Foto de ${service.name}`} style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 12 }} /> : <div aria-label={`Sem foto para ${service.name}`} style={{ aspectRatio: '4 / 3', border: '1px dashed var(--bd)', borderRadius: 12, display: 'grid', placeItems: 'center', color: 'var(--mu)' }}><span><ImagePlus aria-hidden="true" /> Sem foto</span></div>}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  <label className="btn g s">
                    <ImagePlus aria-hidden="true" />{pending === `${service.id}:upload` ? 'A enviar…' : 'Enviar foto'}
                    <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={serviceBusy} onChange={event => { const file = event.target.files?.[0]; if (file) uploadImage(service, file); event.target.value = '' }} />
                  </label>
                  <button type="button" className="s" disabled={serviceBusy} onClick={() => generateImage(service)}><Sparkles aria-hidden="true" />{pending === `${service.id}:generate` ? 'A criar…' : 'Gerar com IA'}</button>
                </div>
              </div>
              <div style={{ flex: '2 1 280px', minWidth: 0 }}>
                <div className="row" style={{ paddingTop: 0 }}><div><b>{service.name}</b><small>{service.duration ? `${service.duration} minutos` : 'Sem duração definida'}</small></div>
                  <label style={{ width: 150 }}>Preço ({business.currency || 'AOA'})<input aria-label={`Preço de ${service.name}`} type="number" min="0" step="0.01" value={draft.price} onChange={event => updateDraft(service, 'price', event.target.value)} /></label>
                </div>
                <label>Descrição<textarea rows={3} maxLength={1200} value={draft.description} onChange={event => updateDraft(service, 'description', event.target.value)} placeholder="Explique o que inclui o serviço e o que o torna especial." /></label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="button" className="s" disabled={serviceBusy} onClick={async () => {
                    setPending(`${service.id}:save`)
                    setMessage('')
                    setError('')
                    try {
                      await saveDetails(service)
                      setMessage(`Detalhes de ${service.name} guardados.`)
                    } catch (failure) {
                      setError(failure.message)
                    } finally {
                      setPending('')
                    }
                  }}>{pending === `${service.id}:save` ? 'A guardar…' : 'Guardar alterações'}</button>
                  <button type="button" className="g s" disabled={serviceBusy} onClick={() => removeService(service)}><Trash2 aria-hidden="true" />Remover</button>
                </div>
              </div>
            </div>
          </article>
        })}
      </div> : <p>Ainda não há serviços publicados.</p>}
    </div>

    <form className="card" onSubmit={createService}>
      <span className="billing-kicker">Novo item</span><h3>{business.type === 'hamburgueria' ? 'Adicionar ao cardápio' : 'Adicionar serviço'}</h3>
      <label>Nome<input required maxLength={100} value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} /></label>
      <label>Descrição<textarea maxLength={1200} rows={3} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} placeholder="Detalhes úteis para quem visita a tua página." /></label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <label style={{ flex: '1 1 160px' }}>Preço ({business.currency || 'AOA'})<input required type="number" min="0" step="0.01" value={form.price} onChange={event => setForm(current => ({ ...current, price: event.target.value }))} /></label>
        {business.type !== 'hamburgueria' && <label style={{ flex: '1 1 160px' }}>Duração (minutos)<input type="number" min="0" max="720" step="1" value={form.duration} onChange={event => setForm(current => ({ ...current, duration: event.target.value }))} /></label>}
      </div>
      <button type="submit" disabled={pending === 'new'}><Plus aria-hidden="true" />{pending === 'new' ? 'A guardar…' : 'Adicionar'}</button>
      <small style={{ display: 'block', marginTop: 10 }}>Pode carregar uma foto ou gerar uma imagem limpa e profissional com IA depois de adicionar o serviço.</small>
    </form>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="er">{error}</p>}
  </section>
}
