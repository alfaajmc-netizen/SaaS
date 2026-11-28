import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, Clock3, MapPin, Scissors, ShoppingBag, Stethoscope, Store, UtensilsCrossed } from 'lucide-react'
import { N, kz } from '../lib/niches'

const categoryIcons = {
  barbearia: Scissors,
  clinica: Stethoscope,
  hamburgueria: UtensilsCrossed,
}

export default function MarketplaceVendorCard({ vendor }) {
  const category = N[vendor.type]
  const Icon = categoryIcons[vendor.type] || Store
  const isBurger = vendor.type === 'hamburgueria'
  const isEcommerce = vendor.type === 'ecommerce'
  const isShop = isBurger || isEcommerce
  const services = isEcommerce ? (vendor.products || []) : (vendor.services || [])

  return (
    <article className="vendor-card" style={{ '--vendor-accent': category?.color || '#446451' }}>
      <div className="vendor-card-top">
        {vendor.logo_url ? <Image className="vendor-logo" src={vendor.logo_url} alt={`Logo de ${vendor.name}`} width={56} height={56} unoptimized /> : <span className="vendor-icon"><Icon aria-hidden="true" /></span>}
        <span className="vendor-category">{category?.name || 'Negócio local'}</span>
      </div>
      <h3>{vendor.name}</h3>
      <div className="vendor-meta">
        {vendor.city && <span><MapPin aria-hidden="true" />{vendor.city}</span>}
        {vendor.hours && <span><Clock3 aria-hidden="true" />{vendor.hours}</span>}
      </div>
      <div className="vendor-listing-heading">
        <span>{isShop ? 'Produtos' : 'Serviços'}</span>
        <span>{services.length}</span>
      </div>
      {services.length ? (
        <ul className="vendor-listings">
          {services.slice(0, 3).map(service => (
            <li key={service.id}>
              <span className="vendor-listing-name">{service.image_url && <img className="vendor-product-thumb" src={service.image_url} alt="" loading="lazy" />}<span style={{ display: 'grid', minWidth: 0 }}><span>{service.name}</span>{!isEcommerce && service.description && <small style={{ color: 'var(--market-muted)' }}>{service.description}</small>}</span></span>
              <span className="vendor-listing-price">{kz(service.price, vendor.currency, vendor.country)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="vendor-no-listings">Este vendedor ainda não publicou itens.</p>
      )}
      {services.length > 3 && <p className="vendor-more">+ {services.length - 3} itens no catálogo</p>}
      <Link className="vendor-open" href={`/b/${vendor.slug}`}>
        {isShop ? <ShoppingBag aria-hidden="true" /> : <Store aria-hidden="true" />}
        {isShop ? 'Ver produtos e pedir' : 'Ver serviços e marcar'}
        <ArrowUpRight aria-hidden="true" />
      </Link>
    </article>
  )
}
