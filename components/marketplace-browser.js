'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ArrowRight, Bell, Check, ChevronRight, Grid2X2, Heart, House, Menu, Search, ShoppingBag, ShoppingCart, Scissors, Stethoscope, UserRound, UtensilsCrossed } from 'lucide-react'
import { apiRequest } from '../lib/api'
import { N, kz } from '../lib/niches'
import MarketplaceVendorCard from './marketplace-vendor-card'
import styles from './unimarket-home.module.css'

const categories = [
  { id: 'barbearia', title: 'Barbearia', subtitle: 'Cuidados com estilo', image: '/unimarket-barber.png', Icon: Scissors, tone: 'lavender' },
  { id: 'clinica', title: 'Clínica', subtitle: 'Sua saúde em dia', image: '/unimarket-clinic.png', Icon: Stethoscope, tone: 'blue' },
  { id: 'hamburgueria', title: 'Hamburgueria', subtitle: 'Sabor irresistível', image: '/unimarket-burger.png', Icon: UtensilsCrossed, tone: 'yellow' },
]

const fallbackImages = {
  barbearia: '/unimarket-barber.png',
  clinica: '/unimarket-clinic.png',
  hamburgueria: '/unimarket-burger.png',
}

function listingFor(vendor) {
  return vendor.type === 'ecommerce' || vendor.type === 'hamburgueria' ? vendor.products || [] : vendor.services || []
}

export default function PublicMarketplace() {
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [favorites, setFavorites] = useState(() => new Set())
  const { data, error, isLoading, mutate } = useSWR('/api/data?resource=marketplace', apiRequest)
  const vendors = data?.vendors || []

  const listings = useMemo(() => vendors.flatMap(vendor => listingFor(vendor).map(item => ({
    ...item,
    vendor,
    key: `${vendor.id}-${item.id}`,
    categoryName: N[vendor.type]?.name || 'Negócio local',
  }))), [vendors])

  const visibleListings = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('pt-PT')
    return listings.filter(item => {
      const matchesCategory = category === 'all' || item.vendor.type === category
      const searchable = [item.name, item.category, item.description, item.vendor.name, item.vendor.city].filter(Boolean).join(' ').toLocaleLowerCase('pt-PT')
      return matchesCategory && (!term || searchable.includes(term)) && (!favoritesOnly || favorites.has(item.key))
    })
  }, [category, favorites, favoritesOnly, listings, query])

  const visibleVendors = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('pt-PT')
    return vendors.filter(vendor => {
      const matchesCategory = category === 'all' || vendor.type === category
      const searchable = [vendor.name, vendor.city, ...listingFor(vendor).map(item => item.name)].filter(Boolean).join(' ').toLocaleLowerCase('pt-PT')
      const hasFavorite = !favoritesOnly || listingFor(vendor).some(item => favorites.has(`${vendor.id}-${item.id}`))
      return matchesCategory && hasFavorite && (!term || searchable.includes(term))
    })
  }, [category, favorites, favoritesOnly, query, vendors])

  function selectCategory(id) {
    setCategory(id)
    setFavoritesOnly(false)
    document.getElementById('destaques')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function toggleFavorite(key) {
    setFavorites(current => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const featuredListings = showAll ? visibleListings : visibleListings.slice(0, 3)

  return (
    <div className={styles.page} id="topo">
      <div className={styles.statusBar} aria-hidden="true">
        <span>9:41</span>
        <span className={styles.statusIcons}><span className={styles.signal}><i /><i /><i /><i /></span><span className={styles.wifi} /><span className={styles.battery}><i /></span></span>
      </div>

      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="UniMarket, início">
          <span className={styles.brandMark}><ShoppingCart aria-hidden="true" /></span>
          <span className={styles.brandCopy}><strong>Uni<span>Market</span></strong><small>Tudo o que você precisa, num só lugar!</small></span>
        </Link>
        <div className={styles.headerActions}>
          <a className={styles.iconButton} href="#lojas" aria-label="Ver novidades"><Bell aria-hidden="true" /><span className={styles.notificationDot} /></a>
          <Link className={`${styles.iconButton} ${styles.profileButton}`} href="/login" aria-label="Entrar na sua conta"><UserRound aria-hidden="true" /></Link>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.searchBar}>
          <Search aria-hidden="true" />
          <label className="sr-only" htmlFor="marketplace-search">Pesquisar produtos ou serviços</label>
          <input id="marketplace-search" type="search" placeholder="Pesquisar produtos ou serviços..." value={query} onChange={event => setQuery(event.target.value)} />
        </div>

        <section className={styles.hero} aria-labelledby="hero-title">
          <Image className={styles.heroImage} src="/unimarket-hero.png" alt="" fill priority sizes="(max-width: 700px) 100vw, 1200px" />
          <div className={styles.heroCopy}>
            <h1 id="hero-title">Compre. Reserve.<br /><span>Cuide de você!</span></h1>
            <p>Barbearia · Clínica · Hamburgueria<br className={styles.heroBreak} /> e muito mais...</p>
            <a href="#destaques" className={styles.heroButton}>Explorar agora <ArrowRight aria-hidden="true" /></a>
          </div>
        </section>

        <section className={styles.categorySection} id="categorias" aria-label="Categorias">
          <div className={styles.categoryGrid}>
            {categories.map(({ id, title, subtitle, image, Icon, tone }) => (
              <button key={id} type="button" className={`${styles.categoryCard} ${styles[tone]}`} onClick={() => selectCategory(id)} aria-label={`Ver ${title}`}>
                <Image src={image} alt="" width={96} height={72} sizes="96px" />
                <span className={styles.categoryLabel}><strong>{title}</strong><small>{subtitle}</small></span>
                <span className={styles.categoryArrow}><ChevronRight aria-hidden="true" /></span>
                <Icon className={styles.categoryIcon} aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>

        <section className={styles.featuredSection} id="destaques" aria-labelledby="featured-title">
          <div className={styles.sectionHeading}>
            <h2 id="featured-title">{favoritesOnly ? 'Seus favoritos' : 'Produtos em destaque'}</h2>
            <button type="button" className={styles.seeAll} onClick={() => { setShowAll(value => !value); setFavoritesOnly(false) }}>
              {showAll ? 'Ver menos' : 'Ver todos'} <ArrowRight aria-hidden="true" />
            </button>
          </div>

          {isLoading ? <p className={styles.message} role="status">A carregar produtos…</p> : error ? (
            <div className={styles.message} role="alert"><span>Não foi possível carregar o catálogo.</span><button type="button" onClick={() => mutate()}>Tentar novamente</button></div>
          ) : featuredListings.length ? (
            <div className={styles.productGrid}>
              {featuredListings.map(item => {
                const image = item.image_url || fallbackImages[item.vendor.type]
                const favorite = favorites.has(item.key)
                return (
                  <article className={styles.productCard} key={item.key}>
                    <Link className={styles.productLink} href={`/b/${item.vendor.slug}`} aria-label={`Ver ${item.name} na loja ${item.vendor.name}`}>
                      <span className={styles.productImage}>
                        {image ? <Image src={image} alt="" fill sizes="(max-width: 480px) 32vw, 240px" unoptimized className={styles.productPhoto} /> : <ShoppingBag aria-hidden="true" />}
                        <span className={styles.featuredBadge}>Destaque</span>
                      </span>
                      <span className={styles.productDetails}>
                        <strong>{item.name}</strong>
                        <small>{item.vendor.name}</small>
                        <span className={styles.productPrice}>{kz(item.price, item.vendor.currency, item.vendor.country)}</span>
                      </span>
                    </Link>
                    <button type="button" className={`${styles.favoriteButton} ${favorite ? styles.favoriteActive : ''}`} aria-label={favorite ? `Remover ${item.name} dos favoritos` : `Adicionar ${item.name} aos favoritos`} aria-pressed={favorite} onClick={() => toggleFavorite(item.key)}>
                      <Heart aria-hidden="true" fill={favorite ? 'currentColor' : 'none'} />
                    </button>
                    <Link className={styles.addToCart} href={`/b/${item.vendor.slug}`} aria-label={`Fazer pedido de ${item.name}`}><ShoppingCart aria-hidden="true" /></Link>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <Heart aria-hidden="true" />
              <p>{favoritesOnly ? 'Marque produtos com o coração para os encontrar aqui.' : query ? 'Não encontrámos produtos para essa pesquisa.' : 'Ainda não há produtos nesta categoria.'}</p>
              {(favoritesOnly || query || category !== 'all') && <button type="button" onClick={() => { setFavoritesOnly(false); setQuery(''); setCategory('all') }}>Ver todos os produtos</button>}
            </div>
          )}
        </section>

        <section className={styles.storesSection} id="lojas" aria-labelledby="stores-title">
          <div className={styles.sectionHeading}>
            <div><span className={styles.sectionEyebrow}>Descubra perto de si</span><h2 id="stores-title">Lojas e serviços</h2></div>
            <span className={styles.storeCount}>{visibleVendors.length}</span>
          </div>
          {isLoading ? <p className={styles.message} role="status">A carregar lojas…</p> : error ? null : visibleVendors.length ? (
            <div className={styles.vendorGrid}>{visibleVendors.map(vendor => <MarketplaceVendorCard key={vendor.id} vendor={vendor} />)}</div>
          ) : <p className={styles.emptyStores}>Nenhum negócio encontrado. Experimente outra pesquisa ou categoria.</p>}
        </section>

        <section className={styles.sellerBanner}>
          <span className={styles.sellerIcon}><ShoppingBag aria-hidden="true" /></span>
          <div><strong>Venda na UniMarket</strong><p>Mostre seu negócio para novos clientes.</p></div>
          <Link href="/signup" aria-label="Criar conta de vendedor"><ArrowRight aria-hidden="true" /></Link>
        </section>
      </main>

      <nav className={styles.bottomNav} aria-label="Navegação principal">
        <a className={styles.navItem} href="#topo" aria-current="page"><House aria-hidden="true" /><span>Início</span></a>
        <a className={styles.navItem} href="#categorias"><Grid2X2 aria-hidden="true" /><span>Categorias</span></a>
        <button className={`${styles.navItem} ${favoritesOnly ? styles.navActive : ''}`} type="button" aria-pressed={favoritesOnly} onClick={() => { setFavoritesOnly(value => !value); setShowAll(true); document.getElementById('destaques')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}><Heart aria-hidden="true" /><span>Favoritos</span></button>
        <a className={styles.navItem} href="#destaques"><ShoppingCart aria-hidden="true" /><span>Carrinho</span></a>
        <a className={styles.navItem} href="#lojas"><Menu aria-hidden="true" /><span>Mais</span></a>
      </nav>
    </div>
  )
}
