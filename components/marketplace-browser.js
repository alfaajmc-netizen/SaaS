'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ArrowDown, Search, ShieldCheck, ShoppingBag, Store } from 'lucide-react'
import { apiRequest } from '../lib/api'
import MarketplaceVendorCard from './marketplace-vendor-card'
import SiteHeader from './site-header'

const categories = [
  { id: 'all', label: 'Todas as lojas' },
  { id: 'ecommerce', label: 'E-commerce' },
  { id: 'hamburgueria', label: 'Restaurantes' },
  { id: 'barbearia', label: 'Barbearias' },
  { id: 'clinica', label: 'Clínicas' },
]

export default function PublicMarketplace() {
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const { data, error, isLoading, mutate } = useSWR('/api/data?resource=marketplace', apiRequest)
  const vendors = data?.vendors || []

  const visibleVendors = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('pt-PT')
    return vendors.filter(vendor => {
      const matchesCategory = category === 'all' || vendor.type === category
      const searchable = [vendor.name, vendor.city, ...(vendor.services || []).map(service => service.name), ...(vendor.products || []).flatMap(product => [product.name, product.category])]
        .filter(Boolean).join(' ').toLocaleLowerCase('pt-PT')
      return matchesCategory && (!term || searchable.includes(term))
    })
  }, [category, query, vendors])

  return (
    <div className="marketplace-page">
      <SiteHeader />
      <main>
        <section className="market-hero">
          <div className="market-hero-content">
            <span className="market-eyebrow"><ShoppingBag aria-hidden="true" /> Marketplace de lojas locais</span>
            <h1>Descubra produtos<br /><span>que chegam até si.</span></h1>
            <p>Explore lojas locais, compare produtos e encontre tudo num só lugar.</p>
            <div className="market-search-wrap">
              <Search aria-hidden="true" />
              <label className="sr-only" htmlFor="marketplace-search">Pesquisar negócios, serviços ou cidade</label>
              <input id="marketplace-search" type="search" placeholder="Pesquisar produtos, lojas ou cidade" value={query} onChange={event => setQuery(event.target.value)} />
              <a href="#negocios" className="market-search-button" aria-label="Ver negócios"><ArrowDown aria-hidden="true" /></a>
            </div>
            <div className="market-trust"><ShieldCheck aria-hidden="true" /><span>Os catálogos são públicos. Apenas os vendedores precisam de conta.</span></div>
          </div>
          <div className="market-hero-art" aria-hidden="true">
            <div className="hero-art-ring hero-art-ring-one" />
            <div className="hero-art-ring hero-art-ring-two" />
            <div className="hero-art-card hero-art-card-main"><ShoppingBag /><span>Descobrir</span><strong>perto de ti</strong></div>
            <div className="hero-art-card hero-art-card-small"><Store /><span>Negócios<br />independentes</span></div>
            <div className="hero-art-dot hero-art-dot-one" />
            <div className="hero-art-dot hero-art-dot-two" />
          </div>
        </section>

        <section className="marketplace-content" id="negocios">
          <div className="marketplace-toolbar">
            <div className="market-category-list" role="group" aria-label="Filtrar por categoria">
              {categories.map(item => (
                <button key={item.id} type="button" className={category === item.id ? 'market-category active' : 'market-category'} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>
                  {item.label}
                </button>
              ))}
            </div>
            <p className="market-results-count" aria-live="polite">{visibleVendors.length} {visibleVendors.length === 1 ? (category === 'all' ? 'negócio' : 'loja') : (category === 'all' ? 'negócios' : 'lojas')}</p>
          </div>

          <div className="market-section-heading">
            <div><span className="market-section-kicker">Seleção de lojas</span><h2>Compre em negócios locais</h2></div>
            <p>Produtos e catálogos atualizados diretamente pelos vendedores.</p>
          </div>

          {isLoading ? (
            <div className="market-message" role="status">A carregar negócios…</div>
          ) : error ? (
            <div className="market-message market-message-error" role="alert">
              <p>Não foi possível carregar o marketplace agora.</p>
              <button type="button" className="market-retry" onClick={() => mutate()}>Tentar novamente</button>
            </div>
          ) : visibleVendors.length ? (
            <div className="market-vendor-grid">
              {visibleVendors.map(vendor => <MarketplaceVendorCard key={vendor.id} vendor={vendor} />)}
            </div>
          ) : (
            <div className="market-empty">
              <span className="market-empty-icon"><Store aria-hidden="true" /></span>
              <h3>{vendors.length ? 'Nenhum vendedor encontrado' : 'Ainda não há catálogos publicados'}</h3>
              <p>{vendors.length ? 'Altere a pesquisa ou selecione outra categoria.' : 'Os catálogos publicados pelos vendedores ficarão disponíveis nesta página, sem cadastro para os clientes.'}</p>
              {vendors.length > 0 && <button type="button" className="market-retry" onClick={() => { setQuery(''); setCategory('all') }}>Limpar pesquisa e filtros</button>}
            </div>
          )}
        </section>

        <section className="market-seller-banner">
          <div className="market-seller-mark"><Store aria-hidden="true" /></div>
          <div><span className="market-section-kicker">Área do vendedor</span><h2>Publique serviços ou produtos.</h2><p>Crie a conta do seu negócio, organize o catálogo e acompanhe os pedidos recebidos.</p></div>
          <a href="/signup" className="market-seller-button">Registar negócio</a>
        </section>
      </main>
      <footer className="market-footer"><a href="/marketplace">UniBook</a><span>Catálogos públicos para clientes · Gestão reservada aos vendedores</span><nav aria-label="Políticas da plataforma"><a href="/politicas/termos-de-uso">Termos de uso</a><a href="/politicas/politica-de-privacidade">Privacidade</a><a href="/politicas/politica-de-reembolsos">Reembolsos</a></nav></footer>
    </div>
  )
}
