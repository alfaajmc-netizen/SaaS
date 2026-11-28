'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ArrowLeft, Search, Store } from 'lucide-react'
import { apiRequest } from '../lib/api'
import { kz } from '../lib/niches'
import styles from './unimarket-home.module.css'
import MarketplaceVendorCard from './marketplace-vendor-card'

function productsFor(vendor) {
  return vendor.type === 'ecommerce' || vendor.type === 'hamburgueria' ? vendor.products || [] : vendor.services || []
}

export default function MarketplaceSearchPage() {
  const [query, setQuery] = useState('')
  const { data, error, isLoading } = useSWR('/api/data?resource=marketplace', apiRequest)
  const vendors = data?.vendors || []
  const normalizedQuery = query.trim().toLocaleLowerCase('pt-PT')

  const results = useMemo(() => {
    if (!normalizedQuery) return { vendors: [], listings: [] }
    const matchingVendors = vendors.filter(vendor => [vendor.name, vendor.city, vendor.type].filter(Boolean).join(' ').toLocaleLowerCase('pt-PT').includes(normalizedQuery))
    const listings = vendors.flatMap(vendor => productsFor(vendor)
      .filter(item => [item.name, item.category, item.description, vendor.name, vendor.city].filter(Boolean).join(' ').toLocaleLowerCase('pt-PT').includes(normalizedQuery))
      .map(item => ({ ...item, vendor, key: `${vendor.id}-${item.id}` })))
    return { vendors: matchingVendors, listings }
  }, [normalizedQuery, vendors])

  return (
    <div className={styles.page}>
      <header className={styles.searchPageHeader}>
        <Link href="/" className={styles.searchBack} aria-label="Voltar ao início"><ArrowLeft aria-hidden="true" /></Link>
        <Link className={styles.brand} href="/" aria-label="UniMarket, início">
          <span className={styles.brandCopy}><strong>Uni<span>Market</span></strong></span>
        </Link>
      </header>
      <main className={styles.searchPageMain}>
        <h1>Pesquisar</h1>
        <p>Encontre produtos, serviços e lojas perto de si.</p>
        <div className={styles.searchPageInput}>
          <Search aria-hidden="true" />
          <label className="sr-only" htmlFor="marketplace-search-page">Pesquisar no UniMarket</label>
          <input id="marketplace-search-page" autoFocus type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="O que procura?" />
        </div>
        {!normalizedQuery ? <div className={styles.searchPageEmpty}><Store aria-hidden="true" /><p>Escreva o nome de um produto, serviço ou loja para começar.</p></div> : isLoading ? <p role="status" className={styles.message}>A carregar resultados…</p> : error ? <p role="alert" className={styles.message}>Não foi possível carregar os resultados. Tente novamente.</p> : (
          <>
            {results.listings.length > 0 && <section className={styles.searchResultsSection} aria-labelledby="search-products-title">
              <h2 id="search-products-title">Produtos e serviços <span>{results.listings.length}</span></h2>
              <div className={styles.productGrid}>{results.listings.map(item => (
                <Link key={item.key} href={`/b/${item.vendor.slug}`} className={styles.searchResultCard}>
                  <span className={styles.searchResultImage}>{item.image_url ? <Image src={item.image_url} alt="" fill unoptimized sizes="140px" /> : <Store aria-hidden="true" />}</span>
                  <span className={styles.searchResultDetails}><strong>{item.name}</strong><small>{item.vendor.name}</small><b>{kz(item.price, item.vendor.currency, item.vendor.country)}</b></span>
                </Link>
              ))}</div>
            </section>}
            {results.vendors.length > 0 && <section className={styles.searchResultsSection} aria-labelledby="search-stores-title">
              <h2 id="search-stores-title">Lojas e serviços <span>{results.vendors.length}</span></h2>
              <div className={styles.vendorGrid}>{results.vendors.map(vendor => <MarketplaceVendorCard key={vendor.id} vendor={vendor} />)}</div>
            </section>}
            {!results.listings.length && !results.vendors.length && <div className={styles.searchPageEmpty}><Search aria-hidden="true" /><p>Não encontrámos resultados para “{query}”. Experimente outros termos.</p></div>}
          </>
        )}
      </main>
    </div>
  )
}
