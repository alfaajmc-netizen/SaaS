'use client'

import { useState } from 'react'

export default function BusinessOwnerProfile({ owner, business, onSave }) {
  const [form, setForm] = useState(() => ({
    ownerName: owner?.name || '',
    businessName: business.name || '',
    city: business.city || '',
    whatsapp: business.whatsapp || '',
    hours: business.hours || '',
  }))
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const setField = key => event => setForm(current => ({ ...current, [key]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setFeedback('')
    const saved = await onSave(form)
    setSaving(false)
    if (saved) setFeedback('Perfil atualizado.')
  }

  return <section className="card owner-profile" aria-labelledby="owner-profile-heading">
    <div className="owner-profile-heading">
      <span className="notification-kicker">A sua conta</span>
      <h3 id="owner-profile-heading">Perfil do proprietário</h3>
      <p>Atualize os seus dados e as informações de contacto visíveis no perfil do negócio.</p>
    </div>
    <form className="owner-profile-form" onSubmit={submit}>
      <label htmlFor="owner-profile-name">Nome do proprietário
        <input id="owner-profile-name" autoComplete="name" maxLength={80} value={form.ownerName} onChange={setField('ownerName')} required />
      </label>
      <label htmlFor="owner-profile-email">Email da conta
        <input id="owner-profile-email" type="email" autoComplete="email" value={owner?.email || ''} readOnly aria-describedby="owner-email-note" />
        <small id="owner-email-note">O email é gerido pelas definições de autenticação.</small>
      </label>
      <label htmlFor="owner-business-name">Nome do negócio
        <input id="owner-business-name" autoComplete="organization" maxLength={100} value={form.businessName} onChange={setField('businessName')} required />
      </label>
      <label htmlFor="owner-business-city">Cidade
        <input id="owner-business-city" autoComplete="address-level2" maxLength={100} value={form.city} onChange={setField('city')} />
      </label>
      <label htmlFor="owner-business-whatsapp">WhatsApp
        <input id="owner-business-whatsapp" type="tel" autoComplete="tel" inputMode="tel" maxLength={40} value={form.whatsapp} onChange={setField('whatsapp')} />
      </label>
      <label htmlFor="owner-business-hours">Horário de funcionamento
        <input id="owner-business-hours" maxLength={100} value={form.hours} onChange={setField('hours')} placeholder="Ex.: Seg–Sáb, 08h–20h" />
      </label>
      <div className="owner-profile-footer">
        <p className="owner-profile-feedback" role="status" aria-live="polite">{feedback}</p>
        <button type="submit" disabled={saving}>{saving ? 'A guardar…' : 'Guardar perfil'}</button>
      </div>
    </form>
  </section>
}
