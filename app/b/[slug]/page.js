'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Package as PackageIcon } from 'lucide-react'
import { useParams } from 'next/navigation'
import useSWR from 'swr'
import { apiRequest, jsonBody } from '../../../lib/api'
import { N, kz } from '../../../lib/niches'

export default function Pub() {
  const { slug } = useParams()
  const { data, isLoading } = useSWR(slug ? `/api/data?resource=business&slug=${encodeURIComponent(slug)}` : null, apiRequest)
  const [cart, setCart] = useState({}), [selectedVariants, setSelectedVariants] = useState({}), [f, setF] = useState({}), [ok, setOk] = useState(), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [requestId, setRequestId] = useState('')
  const b = data?.business, sv = data?.services || [], products = data?.products || [], paymentMethods = Array.isArray(data?.business?.payment_methods) ? data.business.payment_methods : []
  if (!isLoading && !b) return <div className="wrap"><h2>Página não encontrada</h2></div>
  if (!b) return <div className="wrap">A carregar…</div>
  const C = N[b.type], burger = b.type === 'hamburgueria', ecommerce = b.type === 'ecommerce', set = k => e => { setF({ ...f, [k]: e.target.value }); setRequestId('') }
  const money = value => kz(value, b.currency, b.country)
  const selectedPaymentMethod = paymentMethods.find(method => method.id === f.payment)
  const isManualPayment = Boolean(selectedPaymentMethod && ['bank_transfer', 'unitel_money'].includes(selectedPaymentMethod.type))
  const orderCatalog = ecommerce ? products : sv
  let total = Object.entries(cart).reduce((sum, [key, quantity]) => {
    const [productId, variantId] = key.split(':')
    const product = orderCatalog.find(item => item.id === productId)
    const variant = product?.variants?.find(option => option.id === variantId)
    return sum + quantity * Number(variant?.price ?? product?.price ?? 0)
  }, 0)
  if ((f.coupon || '').trim().toUpperCase() === 'PRIMEIRO10') total = Math.round(total * 0.9)

  async function send() {
    const productOrder = Object.values(cart).some(quantity => quantity > 0)
    if (!f.customer || (productOrder && (!f.address || !total)) || (!productOrder && !burger && !ecommerce && (!f.scheduledAt || !f.serviceId)) || ((burger || ecommerce) && !productOrder)) return setErr(productOrder || burger || ecommerce ? 'Escolha itens e preencha nome e morada.' : 'Escolha um serviço e uma data/hora.')
    if (isManualPayment && !f.paymentReference?.trim() && !f.paymentProof) return setErr('Informe o número da ordem ou anexe o comprovativo PDF.')
    setBusy(true); setErr('')
    try {
      const items = Object.entries(cart).filter(([, quantity]) => quantity > 0).map(([key, quantity]) => {
        const [id, variantId] = key.split(':')
        return { id, ...(variantId && variantId !== 'base' ? { variantId } : {}), quantity }
      })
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
        serviceId: f.serviceId, scheduledAt: f.scheduledAt, address: f.address,
        payment: selectedPaymentMethod?.label || f.payment, paymentMethodId: selectedPaymentMethod?.id,
        paymentReference: f.paymentReference, hasPaymentProof: Boolean(f.paymentProof),
        coupon: f.coupon, items,
      }) })
      setOk(result.booking.service)
      if (isManualPayment && f.paymentProof) {
        const upload = new FormData()
        upload.set('bookingId', result.booking.id)
        upload.set('file', f.paymentProof)
        try {
          const uploaded = await fetch('/api/payment-proof', { method: 'POST', body: upload, credentials: 'same-origin' })
          if (!uploaded.ok) {
            const failure = await uploaded.json().catch(() => ({}))
            setErr(failure.error || 'Pedido recebido, mas não foi possível guardar o PDF. Envie-o novamente ao vendedor.')
          }
        } catch {
          setErr('Pedido recebido, mas não foi possível guardar o PDF. Envie-o novamente ao vendedor.')
        }
      }
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  const paymentControl = <>
    <label>Pagamento<select value={f.payment || 'Dinheiro'} onChange={set('payment')}><option value="Dinheiro">Dinheiro</option><option value="Multicaixa Express">Multicaixa Express</option>{paymentMethods.map(method => <option key={method.id} value={method.id}>{method.label}</option>)}{burger && b.stripe_payments_ready && <option value="Stripe">Cartão seguro com Stripe</option>}</select></label>
    {selectedPaymentMethod && <section className="payment-instructions" aria-label="Instruções de pagamento">
      <h4>{selectedPaymentMethod.label}</h4>
      {selectedPaymentMethod.type === 'bank_transfer' ? <p><strong>Banco:</strong> {selectedPaymentMethod.bankName}<br /><strong>Titular:</strong> {selectedPaymentMethod.accountName}<br /><strong>IBAN:</strong> {selectedPaymentMethod.iban}</p> : <p><strong>Unitel Money</strong><br /><strong>Entidade:</strong> 930<br /><strong>Referência:</strong> {selectedPaymentMethod.phone}<br />Na aplicação Unitel Money, escolha pagamento por entidade, introduza 930 e indique este número como referência. Confirme o montante antes de concluir.</p>}
      {selectedPaymentMethod.instructions && <p>{selectedPaymentMethod.instructions}</p>}
      <label>Número da ordem de transferência<input value={f.paymentReference || ''} onChange={set('paymentReference')} maxLength={120} placeholder="Pode deixar vazio se anexar o PDF" /></label>
      <label>Comprovativo PDF (opcional)<input type="file" accept="application/pdf,.pdf" onChange={event => { const file = event.target.files?.[0]; if (file && (file.type !== 'application/pdf' || file.size > 8 * 1024 * 1024)) { event.target.value = ''; setErr('Escolha um PDF válido até 8 MB.'); return } setF({ ...f, paymentProof: file || null }); setErr('') }} /><small>Envie o número da ordem ou o PDF do comprovativo. Máximo 8 MB.</small></label>
    </section>}
  </>

  return <div style={{ '--ac': C.color }}><div className="wrap" style={{ paddingTop: 12, paddingBottom: 8 }}><Link href="/" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 40, color: '#4c08d8', fontWeight: 700, textDecoration: 'none' }}>← Voltar ao UniMarket</Link></div><header className="hero"><h1>{C.icon} {b.name}</h1><p>{b.city} · {b.hours}</p><a className="btn" style={{ background: '#25d366' }} href={`https://wa.me/${b.whatsapp}`} aria-label="Contactar no WhatsApp">WhatsApp</a></header>
    <div className="wrap">{ok ? <div className="card" style={{ textAlign: 'center' }}><h2>{burger || ecommerce || Object.values(cart).some(quantity => quantity > 0) ? 'Pedido enviado!' : 'Marcação enviada!'}</h2><p>{ok}</p>{err && <p className="er" role="alert">{err}</p>}<a className="btn" style={{ background: '#25d366' }} href={`https://wa.me/${b.whatsapp}?text=${encodeURIComponent(`Olá! Sou ${f.customer}: ${ok}`)}`}>Falar no WhatsApp</a></div> : <>
      {!burger && !ecommerce && !!sv.length && <section className="card" aria-labelledby="service-catalog-heading"><h3 id="service-catalog-heading">Serviços disponíveis</h3><div style={{ display: 'grid', gap: 12 }}>{sv.map(service => <article key={service.id} className="catalog-service-card">{service.image_url && <img className="catalog-service-image" src={service.image_url} alt={`Foto de ${service.name}`} loading="lazy" />}<div className="catalog-service-details"><b>{service.name}</b><small>{money(service.price)}{service.duration ? ` · ${service.duration} min` : ''}</small>{service.description && <p>{service.description}</p>}</div></article>)}</div></section>}
      <div className="card"><h3>{burger ? 'Cardápio' : 'Produtos disponíveis'}</h3>      {(burger ? sv : products).length ? (burger ? sv : products).map(product => {
        const selectedVariant = product.variants?.find(variant => variant.id === selectedVariants[product.id]) || product.variants?.[0]
        const cartKey = `${product.id}:${selectedVariant?.id || 'base'}`
        const quantity = cart[cartKey] || 0
        const available = burger ? 20 : selectedVariant?.stock ?? product.stock
        const price = selectedVariant?.price ?? product.price
        return <article className="product-public-card" key={product.id}>
          <div className="product-public-image">{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" /> : <PackageIcon aria-hidden="true" />}</div>
          <div className="product-public-details"><b>{product.name}</b>{product.description && <small>{product.description}</small>}{!burger && product.variants?.length > 0 && <label className="product-variant-selector">Variação<select aria-label={`Variação de ${product.name}`} value={selectedVariant.id} onChange={event => setSelectedVariants(current => ({ ...current, [product.id]: event.target.value }))}>{product.variants.map(variant => <option key={variant.id} value={variant.id}>{variant.name} — {money(variant.price)}{Number(variant.stock) === 0 ? ' · esgotado' : ''}</option>)}</select></label>}<small>{product.category ? `${product.category} · ` : ''}{money(price)}{!burger ? ` · ${available} em estoque` : ''}</small></div>
          <span className="product-public-quantity"><button type="button" className="g s" aria-label={`Remover ${selectedVariant?.name ? `${selectedVariant.name} de ` : ''}${product.name}`} disabled={quantity === 0} onClick={() => { setCart({ ...cart, [cartKey]: Math.max(0, quantity - 1) }); setRequestId('') }}>−</button> <b>{quantity}</b> <button type="button" className="s" aria-label={`Adicionar ${selectedVariant?.name ? `${selectedVariant.name} de ` : ''}${product.name}`} disabled={!burger && (available === 0 || quantity >= available)} onClick={() => { setCart({ ...cart, [cartKey]: quantity + 1 }); setRequestId('') }}>+</button></span>
          <details className="product-public-disclosure"><summary aria-label={`Ver detalhes de ${product.name}`}>Ver detalhes</summary><div className="product-public-expanded">{product.image_url && <img src={product.image_url} alt={`Foto ampliada de ${product.name}`} loading="lazy" />}<div><h4>{product.name}</h4><p>{product.description || 'Este item ainda não tem descrição.'}</p><dl><div><dt>Categoria</dt><dd>{product.category || 'Geral'}</dd></div><div><dt>Preço</dt><dd>{money(price)}</dd></div><div><dt>Disponibilidade</dt><dd>{burger ? 'Disponível para pedido' : `${available} em estoque`}</dd></div></dl></div></div></details>
        </article>
      }) : <p className="product-empty-copy">{burger ? 'O cardápio está temporariamente vazio.' : 'Este negócio ainda não publicou produtos.'}</p>}</div>
      <div className="card">{!burger && !ecommerce && <><label>Serviço<select value={f.serviceId || sv[0]?.id || ''} onChange={set('serviceId')}>{sv.map(v => <option key={v.id} value={v.id}>{v.name} – {money(v.price)}{v.duration ? ` · ${v.duration} min` : ''}</option>)}</select></label><label>Data e hora<input type="datetime-local" onChange={set('scheduledAt')} /></label></>}
        <label>Nome<input autoComplete="name" onChange={set('customer')} required /></label><label>Telefone<input autoComplete="tel" onChange={set('phone')} /></label>
        {((burger || ecommerce) || Object.values(cart).some(quantity => quantity > 0)) && <><label>Morada de entrega<input autoComplete="street-address" onChange={set('address')} required /></label>{paymentControl}{burger && <><label>Email para confirmação<input type="email" autoComplete="email" inputMode="email" onChange={set('email')} required={f.payment === 'Stripe'} /></label><label>Cupom<input placeholder="PRIMEIRO10" onChange={set('coupon')} /></label></>}<h3>Total: {money(total)}</h3></>}{!(burger || ecommerce) && Object.values(cart).some(quantity => quantity > 0) && <><label>Morada de entrega<input autoComplete="street-address" onChange={set('address')} required /></label>{paymentControl}<h3>Total do pedido: {money(total)}</h3></>}
        <div className="er" role="status">{err}</div><button style={{ width: '100%' }} disabled={busy} onClick={send}>{busy ? 'A enviar…' : burger || ecommerce || Object.values(cart).some(quantity => quantity > 0) ? 'Fazer pedido' : 'Confirmar marcação'}</button></div></>}</div></div>
}
