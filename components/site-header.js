import Link from 'next/link'
import { ArrowUpRight, Store } from 'lucide-react'
import { APP } from '../lib/niches'

export default function SiteHeader() {
  return (
    <header className="market-header">
      <div className="market-header-inner">
        <Link className="market-brand" href="/" aria-label={`${APP} — início`}>
          <span className="market-brand-mark"><Store aria-hidden="true" /></span>
          <span>{APP}</span>
        </Link>
        <nav className="market-nav" aria-label="Navegação principal">
          <Link className="market-nav-active" href="/marketplace" aria-current="page">Marketplace</Link>
          <Link href="/signup">Para vendedores</Link>
        </nav>
        <div className="market-actions">
          <Link className="market-login" href="/login">Entrar</Link>
          <Link className="market-seller-cta" href="/signup">Criar conta <ArrowUpRight aria-hidden="true" /></Link>
        </div>
      </div>
    </header>
  )
}
