'use client'

import { useState } from 'react'
import { apiRequest, jsonBody } from '../lib/api'
import { kz } from '../lib/niches'

const emptyForm = { bankName: '', iban: '', accountName: '', phone: '', instructions: '' }

export default function ManualPaymentsPanel({ business, bookings = [], onRefresh }) {
  const [type, setType] = useState('bank_transfer')
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const methods = Array.isArray(business.payment_methods) ? business.payment_methods : []

  async function saveMethods(nextMethods) {
    setBusy(true)
    setMessage('')
    try {
      await apiRequest('/api/data', { method: 'PATCH', body: jsonBody({ action: 'payment-methods', methods: nextMethods }) })
      await onRefresh()
      setForm(emptyForm)
      setMessage('Método de pagamento guardado.')
    } catch (error) {
      setMessage(error.message || 'Não foi possível guardar o método.')
    } finally {
      setBusy(false)
    }
  }

  function addMethod(event) {
    event.preventDefault()
    const method = type === 'bank_transfer'
      ? { id: crypto.randomUUID(), type, label: `Transferência bancária · ${form.bankName.trim()}`, bankName: form.bankName.trim(), iban: form.iban.trim(), accountName: form.accountName.trim(), instructions: form.instructions.trim() }
      : { id: crypto.randomUUID(), type, label: `Unitel Money · ${form.phone.trim()}`, phone: form.phone.trim(), entity: '930', instructions: form.instructions.trim() }
    saveMethods([...methods, method])
  }

  async function updatePayment(bookingId, paymentStatus) {
    setBusy(true)
    setMessage('')
    try {
      await apiRequest('/api/data', { method: 'PATCH', body: jsonBody({ action: 'manual-payment-status', bookingId, paymentStatus }) })
      await onRefresh()
    } catch (error) {
      setMessage(error.message || 'Não foi possível atualizar o pagamento.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="manual-payments-panel">
    <section className="card" aria-labelledby="manual-payment-title">
      <h3 id="manual-payment-title">Pagamentos manuais</h3>
      <p>Configure os dados que os clientes verão ao fazer um pedido. A confirmação do pagamento é feita por si.</p>
      {methods.map(method => <article className="row" key={method.id}>
        <div><b>{method.label}</b><small>{method.type === 'bank_transfer' ? `${method.bankName} · IBAN ${method.iban}` : `Entidade ${method.entity || '930'} · Referência ${method.phone}`}</small>{method.instructions && <small>{method.instructions}</small>}</div>
        <button className="g s" type="button" disabled={busy} onClick={() => saveMethods(methods.filter(item => item.id !== method.id))}>Remover</button>
      </article>)}
      <form onSubmit={addMethod}>
        <label>Tipo de pagamento<select value={type} onChange={event => { setType(event.target.value); setForm(emptyForm) }}><option value="bank_transfer">Transferência bancária</option>{business.country === 'AO' && <option value="unitel_money">Unitel Money</option>}</select></label>
        {type === 'bank_transfer' ? <>
          <label>Nome do banco<input required maxLength={100} value={form.bankName} onChange={event => setForm({ ...form, bankName: event.target.value })} /></label>
          <label>IBAN<input required maxLength={64} autoComplete="off" value={form.iban} onChange={event => setForm({ ...form, iban: event.target.value })} /></label>
          <label>Nome do titular<input required maxLength={100} value={form.accountName} onChange={event => setForm({ ...form, accountName: event.target.value })} /></label>
        </> : <>
          <label>Número Unitel Money<input required type="tel" inputMode="tel" maxLength={24} value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} /></label>
          <p>Entidade fixa: <strong>930</strong>. A referência será o número Unitel Money indicado acima.</p>
        </>}
        <label>Instruções para o cliente<textarea maxLength={500} rows={3} value={form.instructions} onChange={event => setForm({ ...form, instructions: event.target.value })} placeholder="Ex.: envie o comprovativo depois de concluir a transferência." /></label>
        <button type="submit" disabled={busy || methods.length >= 6}>{busy ? 'A guardar…' : 'Adicionar método'}</button>
      </form>
      {methods.length >= 6 && <p>Limite de seis métodos atingido.</p>}
      {message && <p role="status">{message}</p>}
    </section>

    <section className="card" aria-labelledby="manual-receipts-title">
      <h3 id="manual-receipts-title">Comprovativos recebidos</h3>
      {bookings.filter(item => item.payment_status === 'awaiting_proof' || item.payment_status === 'under_review').length ? bookings.filter(item => item.payment_status === 'awaiting_proof' || item.payment_status === 'under_review').map(item => (
        <article className="manual-payment-order" key={item.id}>
          <div className="row"><div><b>{item.customer} · {item.payment}</b><small>{item.service} · {kz(item.price, business.currency, business.country)}</small><small>{item.payment_reference ? `Ordem: ${item.payment_reference}` : 'Sem número de ordem'}</small></div><span>{item.payment_status === 'under_review' ? 'Em análise' : 'A aguardar confirmação'}</span></div>
          {item.payment_proof_path && <a className="btn s" href={`/api/payment-proof?bookingId=${encodeURIComponent(item.id)}`} target="_blank" rel="noreferrer">Abrir comprovativo PDF</a>}
          <div className="row"><button type="button" disabled={busy} onClick={() => updatePayment(item.id, 'paid')}>Confirmar pagamento</button><button className="g" type="button" disabled={busy} onClick={() => updatePayment(item.id, 'rejected')}>Rejeitar</button></div>
        </article>
      )) : <p>Ainda não há pagamentos manuais por confirmar.</p>}
    </section>
  </div>
}
