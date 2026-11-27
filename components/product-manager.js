'use client'

import { useState } from 'react'
import { ImagePlus, Package, Plus, Trash2 } from 'lucide-react'
import { apiRequest, jsonBody } from '../lib/api'
import { kz } from '../lib/niches'

const emptyProduct = { name: '', description: '', category: '', price: '', stock: '', imageUrl: '', variants: [] }

function VariantEditor({ variants = [], onChange }) {
  return <fieldset className="product-variant-editor"><legend>Variações e preços</legend><p>Adicione tamanhos, cores ou formatos com preço e estoque próprios. Sem variações, vale o preço base.</p>{variants.map((variant, index) => <div className="product-variant-row" key={variant.id || index}>
    <label>Nome<input value={variant.name || ''} maxLength={80} onChange={event => onChange(variants.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} placeholder="Ex.: Tamanho M, Azul, 1 kg" /></label>
    <label>Preço<input type="number" min="0.01" max="999999999999.99" step="0.01" value={variant.price ?? ''} onChange={event => onChange(variants.map((item, itemIndex) => itemIndex === index ? { ...item, price: event.target.value } : item))} placeholder="25000" /></label>
    <label>Estoque<input type="number" min="0" max="1000000" step="1" value={variant.stock ?? ''} onChange={event => onChange(variants.map((item, itemIndex) => itemIndex === index ? { ...item, stock: event.target.value } : item))} placeholder="10" /></label>
    <button className="g s product-variant-remove" type="button" onClick={() => onChange(variants.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remover variação ${variant.name || index + 1}`}><Trash2 aria-hidden="true" />Remover</button>
  </div>)}{variants.length < 30 && <button className="g s product-variant-add" type="button" onClick={() => onChange([...variants, { name: '', price: '', stock: '' }])}><Plus aria-hidden="true" />Adicionar variação</button>}</fieldset>
}

export default function ProductManager({ products, currency = 'AOA', country, onRefresh }) {
  const [form, setForm] = useState(emptyProduct)
  const [drafts, setDrafts] = useState({})
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function setFormField(key, value) {
    setForm(current => ({ ...current, [key]: value }))
  }

  function setDraft(product, key, value) {
    setDrafts(current => ({ ...current, [product.id]: { ...product, ...current[product.id], [key]: value } }))
  }

  function setProductVariants(product, variants) {
    setDrafts(current => ({ ...current, [product.id]: { ...product, ...current[product.id], variants } }))
  }

  async function upload(file, target) {
    setError('')
    if (!file) return
    setUploading(true)
    try {
      const body = new FormData()
      body.set('file', file)
      const response = await fetch('/api/products/upload', { method: 'POST', body, credentials: 'same-origin' })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'Não foi possível enviar a imagem.')
      if (target === 'new') setFormField('imageUrl', result.url)
      else setDraft(target, 'image_url', result.url)
      setMessage('Imagem enviada com sucesso.')
    } catch (failure) {
      setError(failure.message)
    } finally {
      setUploading(false)
    }
  }

  async function createProduct(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await apiRequest('/api/data', { method: 'POST', body: jsonBody({ action: 'product-create', ...form, price: Number(form.price), stock: Number(form.stock), variants: form.variants.filter(variant => variant.name.trim() || String(variant.price).trim()) }) })
      setForm(emptyProduct)
      event.currentTarget.reset()
      setMessage('Produto publicado no catálogo.')
      await onRefresh()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function saveProduct(product) {
    const draft = drafts[product.id] || product
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await apiRequest('/api/data', { method: 'PATCH', body: jsonBody({ action: 'product-update', id: product.id, name: draft.name, price: Number(draft.price), stock: Number(draft.stock), published: Boolean(draft.published), variants: (draft.variants || []).filter(variant => variant.name.trim() || String(variant.price).trim()) }) })
      setMessage('Produto atualizado.')
      await onRefresh()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function removeProduct(product) {
    if (!window.confirm(`Remover “${product.name}” do catálogo?`)) return
    setBusy(true)
    setError('')
    try {
      await apiRequest(`/api/data?action=product&id=${encodeURIComponent(product.id)}`, { method: 'DELETE' })
      await onRefresh()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="product-manager" aria-labelledby="products-heading">
      <div className="card product-manager-intro">
        <div className="product-manager-icon"><Package aria-hidden="true" /></div>
        <div><span className="billing-kicker">Catálogo e inventário</span><h3 id="products-heading">Produtos da loja</h3><p>Defina preços base ou crie variações com preços e estoques próprios. Os produtos publicados ficam visíveis na loja.</p></div>
        <div className="product-count"><strong>{products.length}</strong><span>produtos</span></div>
      </div>

      <form className="card product-form" onSubmit={createProduct}>
        <div className="product-form-heading"><div><span className="billing-kicker">Novo artigo</span><h3>Adicionar produto</h3></div><span className="product-form-note">JPG, PNG ou WebP · até 5 MB</span></div>
        <div className="product-form-grid">
          <label>Nome do produto<input required maxLength={120} value={form.name} onChange={event => setFormField('name', event.target.value)} placeholder="Ex.: Camisa de linho" /></label>
          <label>Categoria<input maxLength={80} value={form.category} onChange={event => setFormField('category', event.target.value)} placeholder="Ex.: Roupa, calçado" /></label>
          <label>Preço base<input required type="number" min="1" step="0.01" value={form.price} onChange={event => setFormField('price', event.target.value)} placeholder="25000" /></label>
          <label>Quantidade em estoque<input required type="number" min="0" max="1000000" step="1" value={form.stock} onChange={event => setFormField('stock', event.target.value)} placeholder="10" /></label>
        </div>
        <label>Descrição<textarea maxLength={1200} rows={3} value={form.description} onChange={event => setFormField('description', event.target.value)} placeholder="Material, tamanho, cor ou outros detalhes relevantes" /></label>
        <VariantEditor variants={form.variants} onChange={variants => setFormField('variants', variants)} />
        <div className="product-upload-row">
          <label className="product-upload-button"><ImagePlus aria-hidden="true" />{uploading ? 'A enviar imagem…' : form.imageUrl ? 'Trocar imagem' : 'Carregar imagem'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={event => upload(event.target.files?.[0], 'new')} /></label>
          {form.imageUrl && <img className="product-upload-preview" src={form.imageUrl} alt={`Pré-visualização de ${form.name || 'novo produto'}`} />}
          <button type="submit" disabled={busy || uploading}><Plus aria-hidden="true" />{busy ? 'A guardar…' : 'Publicar produto'}</button>
        </div>
      </form>

      {products.length ? <div className="product-list" aria-label="Produtos e quantidades em estoque">{products.map(product => {
        const draft = drafts[product.id] || product
        return <article className="card product-item" key={product.id}>
          <div className="product-item-image">{product.image_url ? <img src={product.image_url} alt={product.name} /> : <ImagePlus aria-hidden="true" />}</div>
          <div className="product-item-fields">
            <div className="product-item-title"><div><strong>{product.name}</strong><span>{product.category || 'Sem categoria'} · {kz(product.price, currency, country)}</span></div><label className="product-publish-toggle"><input type="checkbox" checked={Boolean(draft.published)} onChange={event => setDraft(product, 'published', event.target.checked)} /> Visível na loja</label></div>
            <div className="product-edit-grid">
              <label>Nome<input value={draft.name} maxLength={120} onChange={event => setDraft(product, 'name', event.target.value)} /></label>
              <label>Preço base<input type="number" min="0.01" step="0.01" value={draft.price} onChange={event => setDraft(product, 'price', event.target.value)} /></label>
              <label>Estoque base<input type="number" min="0" max="1000000" step="1" value={draft.stock} onChange={event => setDraft(product, 'stock', event.target.value)} /></label>
            </div>
            <VariantEditor variants={draft.variants || []} onChange={variants => setProductVariants(product, variants)} />
            <div className="product-item-actions"><span className={draft.variants?.length ? 'product-stock' : Number(draft.stock) === 0 ? 'product-stock product-stock-empty' : 'product-stock'}>{draft.variants?.length ? `${draft.variants.length} variações` : Number(draft.stock) === 0 ? 'Esgotado' : `${draft.stock} em estoque`}</span><div><button className="g s" type="button" disabled={busy} onClick={() => removeProduct(product)}><Trash2 aria-hidden="true" />Remover</button><button className="s" type="button" disabled={busy} onClick={() => saveProduct(product)}>Guardar alterações</button></div></div>
          </div>
        </article>
      })}</div> : <div className="card product-empty"><Package aria-hidden="true" /><strong>A loja ainda não tem produtos</strong><span>Adicione o primeiro artigo para o publicar no marketplace.</span></div>}
      <p className="product-feedback" role="status">{message}</p>
      {error && <p className="product-feedback product-feedback-error" role="alert">{error}</p>}
    </section>
  )
}
