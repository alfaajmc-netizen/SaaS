'use client'

import { useState } from 'react'
import { N } from '../lib/niches'

const callingCodes = { AO: '244', PT: '351', ES: '34', BR: '55', US: '1', AR: '54', CO: '57', CA: '1' }
const knownCallingCodes = Object.values(callingCodes)

function getWhatsAppNumber(business) {
  let digits = String(business.whatsapp || '').replace(/\D/g, '').replace(/^0+/, '')
  if (!digits) return ''
  const callingCode = callingCodes[business.country]
  if (callingCode && !knownCallingCodes.some(code => digits.startsWith(code))) digits = `${callingCode}${digits}`
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : ''
}

function personalizedMessage(template, business) {
  return template
    .replaceAll('{empresa}', business.name)
    .replaceAll('{cidade}', business.city || '')
}

export default function AdminWhatsAppContacts({ businesses, allBusinesses }) {
  const [selectedIds, setSelectedIds] = useState([])
  const [message, setMessage] = useState('')
  const [feedback, setFeedback] = useState('')
  const visibleContacts = businesses.filter(business => getWhatsAppNumber(business))
  const selectedContacts = allBusinesses.filter(business => selectedIds.includes(business.id) && getWhatsAppNumber(business))

  function toggleBusiness(id) {
    setSelectedIds(current => current.includes(id) ? current.filter(selectedId => selectedId !== id) : [...current, id])
  }

  function selectVisible() {
    setSelectedIds(current => [...new Set([...current, ...visibleContacts.map(business => business.id)])])
  }

  function removeVisible() {
    const visibleIds = new Set(visibleContacts.map(business => business.id))
    setSelectedIds(current => current.filter(id => !visibleIds.has(id)))
  }

  async function copyNumbers() {
    try {
      await navigator.clipboard.writeText(selectedContacts.map(getWhatsAppNumber).join('\n'))
      setFeedback(`${selectedContacts.length} número(s) copiado(s).`)
    } catch {
      setFeedback('Não foi possível copiar. Verifique as permissões do navegador.')
    }
  }

  return <>
    <section className="card" aria-labelledby="map-results-heading">
      <h3 id="map-results-heading">Resultados e seleção</h3>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '12px 0' }}>
        <button type="button" className="s" onClick={selectVisible} disabled={!visibleContacts.length}>Selecionar contactos visíveis ({visibleContacts.length})</button>
        <button type="button" className="g s" onClick={removeVisible} disabled={!visibleContacts.some(business => selectedIds.includes(business.id))}>Remover visíveis da lista</button>
      </div>
      {businesses.length ? businesses.map(business => {
        const phone = getWhatsAppNumber(business)
        const mapsQuery = encodeURIComponent([business.name, business.city, business.country].filter(Boolean).join(', '))
        return <div className="row" key={business.id} style={{ borderTop: '1px solid var(--bd)', padding: '12px 0' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <input
              type="checkbox"
              aria-label={`Selecionar ${business.name} para a lista do WhatsApp`}
              checked={selectedIds.includes(business.id)}
              disabled={!phone}
              onChange={() => toggleBusiness(business.id)}
              style={{ width: 18, minHeight: 18, margin: '3px 0 0', flex: '0 0 18px' }}
            />
            <div><b>{N[business.type]?.name || business.type} · {business.name}</b><small>{[business.city, business.country].filter(Boolean).join(' · ')}</small><small>{phone ? `WhatsApp: +${phone}` : 'Sem número WhatsApp válido registado'}</small></div>
          </div>
          <a className="btn g s" href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${business.name} no Google Maps`}>Abrir no Maps</a>
        </div>
      }) : <p>Não há empresas que correspondam aos filtros. Empresas sem cidade e país não podem ser pesquisadas no mapa.</p>}
    </section>

    <section className="card" aria-labelledby="whatsapp-list-heading">
      <div className="row"><div><h3 id="whatsapp-list-heading">Lista de contactos WhatsApp</h3><small>{selectedContacts.length} contacto(s) selecionado(s)</small></div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="g s" onClick={copyNumbers} disabled={!selectedContacts.length}>Copiar números</button>
          <button type="button" className="g s" onClick={() => setSelectedIds([])} disabled={!selectedIds.length}>Limpar lista</button>
        </div>
      </div>
      <label htmlFor="whatsapp-message">Mensagem para pré-preencher no WhatsApp</label>
      <textarea id="whatsapp-message" rows={3} maxLength={1000} value={message} onChange={event => { setMessage(event.target.value); setFeedback('') }} placeholder="Olá, {empresa}! ..." />
      <small>Variáveis disponíveis: {'{empresa}'} e {'{cidade}'}. O WhatsApp abre uma conversa individual; o envio é sempre manual. Contacte apenas quem autorizou receber mensagens.</small>
      <p role="status" aria-live="polite">{feedback}</p>
      {selectedContacts.length ? selectedContacts.map(business => {
        const phone = getWhatsAppNumber(business)
        const text = personalizedMessage(message.trim(), business)
        const href = `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ''}`
        return <div className="row" key={business.id}>
          <div><b>{business.name}</b><small>+{phone}{business.city ? ` · ${business.city}` : ''}</small></div>
          <span style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="g s" onClick={() => toggleBusiness(business.id)}>Remover</button>
            <a className="btn s" style={{ background: '#25d366' }} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Abrir conversa WhatsApp com ${business.name}`}>Abrir WhatsApp</a>
          </span>
        </div>
      }) : <p>Selecione empresas com um número válido nos resultados acima para montar a lista.</p>}
    </section>
  </>
}
