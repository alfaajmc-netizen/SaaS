'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ArrowDown, Search, ShieldCheck, ShoppingBag, Store } from 'lucide-react'
import { apiRequest } from '../lib/api'
import MarketplaceVendorCard from './marketplace-vendor-card'
import SiteHeader from './site-header'

const categories = [
  { id: 'all', label: 'Tudo' },
  { id: 'barbearia', label: 'Barbearias' },
  { id: 'clinica', label: 'Clínicas' },
  { id: 'hamburgueria', label: 'E-commerce' },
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
      const searchable = [vendor.name, vendor.city, ...(vendor.services || []).map(service => service.name)]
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
            <span className="market-eyebrow"><Store aria-hidden="true" /> Negócios locais, num só lugar</span>
            <h1>Encontra o que precisas.<br /><span>Direto de quem faz.</span></h1>
            <p>Descobre serviços, produtos e profissionais da tua cidade. Explora e faz o teu pedido sem criar conta.</p>
            <div className="market-search-wrap">
              <Search aria-hidden="true" />
              <label className="sr-only" htmlFor="marketplace-search">Pesquisar negócios, serviços ou cidade</label>
              <input id="marketplace-search" type="search" placeholder="Pesquisar negócio, serviço ou cidade" value={query} onChange={event => setQuery(event.target.value)} />
              <a href="#negocios" className="market-search-button" aria-label="Ver negócios"><ArrowDown aria-hidden="true" /></a>
            </div>
            <div className="market-trust"><ShieldCheck aria-hidden="true" /><span>Navegação livre para clientes. Conta necessária apenas para gerir um negócio.</span></div>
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
            <p className="market-results-count" aria-live="polite">{visibleVendors.length} {visibleVendors.length === 1 ? 'negócio' : 'negócios'}</p>
          </div>

          <div className="market-section-heading">
            <div><span className="market-section-kicker">Explora a comunidade</span><h2>Negócios em destaque</h2></div>
            <p>Serviços e produtos publicados pelos próprios vendedores.</p>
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
              <h3>{vendors.length ? 'Ainda não encontrámos resultados' : 'Os primeiros negócios estão a chegar'}</h3>
              <p>{vendors.length ? 'Experimenta outra pesquisa ou categoria.' : 'Os catálogos publicados pelos vendedores vão aparecer aqui para todos os clientes, sem necessidade de iniciar sessão.'}</p>
              {vendors.length > 0 && <button type="button" className="market-retry" onClick={() => { setQuery(''); setCategory('all') }}>Limpar filtros</button>}
            </div>
          )}
        </section>

        <section className="market-seller-banner">
          <div className="market-seller-mark"><Store aria-hidden="true" /></div>
          <div><span className="market-section-kicker">Para vendedores</span><h2>O teu negócio merece ser encontrado.</h2><p>Cria uma conta para publicar o teu catálogo e gerir marcações e pedidos no teu dashboard.</p></div>
          <a href="/signup" className="market-seller-button">Criar conta de vendedor</a>
        </section>
      </main>
      <footer className="market-footer"><a href="/marketplace">UniBook Marketplace</a><span>Explora sem conta · Gere o teu negócio com uma conta</span></footer>
    </div>
  )
}
