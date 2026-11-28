'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { apiRequest, jsonBody } from '../lib/api'
import { kz } from '../lib/niches'

async function loadInvoices(path) {
  try {
    return await apiRequest(path)
  } catch (error) {
    if (error.status === 401 && typeof window !== 'undefined') window.location.href = '/login'
    throw error
  }
}

const emptyForm = {
  bookingId: '',
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  description: '',
  quantity: '1',
  unitPrice: '',
  dueAt: '',
  notes: '',
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('pt-PT') : 'Sem vencimento definido'
}

function downloadPdf(invoice, business) {
  return import('jspdf').then(({ jsPDF }) => {
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' })
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const left = 48
    const right = pageWidth - left
    let y = 54

    pdf.setTextColor(28, 33, 29)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(22)
    pdf.text(business.name, left, y)
    y += 24
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(10)
    const businessDetails = [business.city, business.whatsapp].filter(Boolean).join(' · ')
    if (businessDetails) {
      pdf.text(businessDetails, left, y)
      y += 22
    } else {
      y += 8
    }

    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(18)
    pdf.text('Fatura comercial', left, y)
    pdf.setFontSize(11)
    pdf.text(invoice.invoice_number, right, y, { align: 'right' })
    y += 22

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(10)
    pdf.text(`Emitida em: ${formatDate(invoice.created_at)}`, left, y)
    pdf.text(`Vencimento: ${formatDate(invoice.due_at)}`, right, y, { align: 'right' })
    y += 28

    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(12)
    pdf.text('Faturar a', left, y)
    y += 18
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(10)
    pdf.text(invoice.customer_name, left, y)
    y += 14
    for (const detail of [invoice.customer_email, invoice.customer_phone].filter(Boolean)) {
      pdf.text(detail, left, y)
      y += 14
    }
    y += 18

    const columns = { description: left, quantity: 340, unit: 414, total: right }
    pdf.setFillColor(243, 245, 241)
    pdf.roundedRect(left, y - 14, right - left, 26, 5, 5, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(9)
    pdf.text('DESCRIÇÃO', columns.description + 8, y + 2)
    pdf.text('QTD.', columns.quantity, y + 2, { align: 'right' })
    pdf.text('PREÇO', columns.unit, y + 2, { align: 'right' })
    pdf.text('TOTAL', columns.total - 8, y + 2, { align: 'right' })
    y += 28

    pdf.setFont('helvetica', 'normal')
    for (const item of invoice.items || []) {
      const descriptionLines = pdf.splitTextToSize(item.description, 225)
      const rowHeight = Math.max(18, descriptionLines.length * 13)
      if (y + rowHeight > pageHeight - 100) {
        pdf.addPage()
        y = 54
      }
      pdf.text(descriptionLines, columns.description + 8, y)
      pdf.text(String(item.quantity), columns.quantity, y, { align: 'right' })
      pdf.text(kz(item.unitPrice, business.currency, business.country), columns.unit, y, { align: 'right' })
      pdf.text(kz(item.total, business.currency, business.country), columns.total - 8, y, { align: 'right' })
      y += rowHeight + 8
      pdf.setDrawColor(228, 232, 226)
      pdf.line(left, y - 4, right, y - 4)
    }

    y += 14
    if (y > pageHeight - 110) {
      pdf.addPage()
      y = 54
    }
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(12)
    pdf.text('Total', columns.unit, y, { align: 'right' })
    pdf.setFontSize(16)
    pdf.text(kz(invoice.total, business.currency, business.country), columns.total - 8, y, { align: 'right' })
    y += 26

    if (invoice.notes) {
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(10)
      pdf.text('Observações', left, y)
      y += 14
      pdf.setFont('helvetica', 'normal')
      const noteLines = pdf.splitTextToSize(invoice.notes, right - left)
      pdf.text(noteLines, left, y)
    }

    pdf.setFontSize(8)
    pdf.setTextColor(104, 113, 104)
    pdf.text('Documento comercial emitido pelo UniBook.', left, pageHeight - 30)
    pdf.save(`${invoice.invoice_number}.pdf`)
  })
}

export default function InvoicesPanel({ business, bookings = [] }) {
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const { data, isLoading, mutate } = useSWR('/api/data?resource=invoices', loadInvoices, { shouldRetryOnError: false })
  const invoiceRows = data?.invoices || []
  const billedBookingIds = useMemo(() => new Set(invoiceRows.map(invoice => invoice.source_booking_id).filter(Boolean)), [invoiceRows])

  function updateField(field, value) {
    setForm(current => ({ ...current, [field]: value }))
  }

  function selectBooking(id) {
    const booking = bookings.find(item => item.id === id)
    setForm(current => ({
      ...current,
      bookingId: id,
      customerName: booking?.customer || '',
      customerPhone: booking?.phone || '',
      description: booking?.service || '',
      quantity: '1',
      unitPrice: booking?.price || '',
    }))
  }

  async function createInvoice(event) {
    event.preventDefault()
    setBusy('create')
    setError('')
    setNotice('')
    try {
      const result = await apiRequest('/api/data', {
        method: 'POST',
        body: jsonBody({
          action: 'invoice-create',
          bookingId: form.bookingId || undefined,
          customerName: form.customerName,
          customerEmail: form.customerEmail,
          customerPhone: form.customerPhone,
          dueAt: form.dueAt ? `${form.dueAt}T12:00:00.000Z` : undefined,
          notes: form.notes,
          items: form.bookingId ? undefined : [{ description: form.description, quantity: Number(form.quantity), unitPrice: Number(form.unitPrice) }],
        }),
      })
      await mutate()
      setForm(emptyForm)
      setNotice(`Fatura ${result.invoice.invoice_number} emitida.`)
    } catch (failure) {
      setError(failure.message || 'Não foi possível emitir a fatura.')
    } finally {
      setBusy('')
    }
  }

  async function markPaid(invoice) {
    setBusy(invoice.id)
    setError('')
    try {
      await apiRequest('/api/data', { method: 'PATCH', body: jsonBody({ action: 'invoice-paid', id: invoice.id }) })
      await mutate()
    } catch (failure) {
      setError(failure.message || 'Não foi possível atualizar a fatura.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="invoice-layout">
      <section className="card" aria-labelledby="invoice-create-title">
        <span className="billing-kicker">Contas a receber</span>
        <h3 id="invoice-create-title">Emitir fatura</h3>
        <p>Cria um PDF comercial simples para um cliente ou a partir de um pedido ou marcação existente.</p>
        <form className="invoice-form" onSubmit={createInvoice}>
          <label>Pedido ou marcação existente
            <select value={form.bookingId} onChange={event => selectBooking(event.target.value)}>
              <option value="">Criar fatura manual</option>
              {bookings.filter(booking => !billedBookingIds.has(booking.id)).map(booking => (
                <option key={booking.id} value={booking.id}>{booking.customer} · {booking.service || 'Pedido'} · {kz(booking.price, business.currency, business.country)}</option>
              ))}
            </select>
          </label>
          <div className="invoice-fields-row">
            <label>Nome do cliente
              <input required={!form.bookingId} value={form.customerName} onChange={event => updateField('customerName', event.target.value)} autoComplete="name" />
            </label>
            <label>Email do cliente <span className="auth-optional">Opcional</span>
              <input type="email" value={form.customerEmail} onChange={event => updateField('customerEmail', event.target.value)} autoComplete="email" />
            </label>
          </div>
          <div className="invoice-fields-row">
            <label>Telefone <span className="auth-optional">Opcional</span>
              <input type="tel" value={form.customerPhone} onChange={event => updateField('customerPhone', event.target.value)} autoComplete="tel" />
            </label>
            <label>Vencimento <span className="auth-optional">Opcional</span>
              <input type="date" value={form.dueAt} onChange={event => updateField('dueAt', event.target.value)} />
            </label>
          </div>
          {!form.bookingId && <div className="invoice-fields-row invoice-line-fields">
            <label>Descrição
              <input required value={form.description} onChange={event => updateField('description', event.target.value)} maxLength={200} />
            </label>
            <label>Quantidade
              <input type="number" min="1" max="100" step="1" required value={form.quantity} onChange={event => updateField('quantity', event.target.value)} />
            </label>
            <label>Preço unitário ({business.currency === 'AOA' && business.country === 'AO' ? 'Kz' : business.currency || 'USD'})
              <input type="number" min="0" step="0.01" required value={form.unitPrice} onChange={event => updateField('unitPrice', event.target.value)} />
            </label>
          </div>}
          <label>Observações <span className="auth-optional">Opcional</span>
            <textarea rows="3" value={form.notes} onChange={event => updateField('notes', event.target.value)} maxLength={1000} />
          </label>
          {error && <p className="billing-feedback billing-feedback--error" role="alert">{error}</p>}
          {notice && <p className="billing-feedback" role="status">{notice}</p>}
          <button type="submit" disabled={Boolean(busy)}>{busy === 'create' ? 'A emitir…' : 'Emitir fatura'}</button>
        </form>
      </section>

      <section className="card" aria-labelledby="invoice-list-title">
        <div className="billing-heading">
          <div>
            <span className="billing-kicker">Histórico</span>
            <h3 id="invoice-list-title">Faturas emitidas</h3>
          </div>
          <span className="invoice-count">{invoiceRows.length}</span>
        </div>
        {isLoading ? <p>A carregar faturas…</p> : invoiceRows.length ? <div className="invoice-list">
          {invoiceRows.map(invoice => (
            <article className="invoice-item" key={invoice.id}>
              <div className="invoice-item-copy">
                <div className="invoice-item-title"><strong>{invoice.invoice_number}</strong><span className={`invoice-status${invoice.status === 'paid' ? ' invoice-status--paid' : ''}`}>{invoice.status === 'paid' ? 'Paga' : 'Emitida'}</span></div>
                <p>{invoice.customer_name} · {formatDate(invoice.created_at)}{invoice.due_at ? ` · Vence ${formatDate(invoice.due_at)}` : ''}</p>
                <strong>{kz(invoice.total, business.currency, business.country)}</strong>
              </div>
              <div className="invoice-actions">
                <button type="button" className="g s" onClick={() => downloadPdf(invoice, business)}>Baixar PDF</button>
                {invoice.status === 'issued' && <button type="button" className="s" disabled={Boolean(busy)} onClick={() => markPaid(invoice)}>{busy === invoice.id ? 'A guardar…' : 'Marcar como paga'}</button>}
              </div>
            </article>
          ))}
        </div> : <p>Ainda não há faturas. Emite uma a partir de uma marcação ou pedido.</p>}
      </section>
    </div>
  )
}
