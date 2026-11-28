import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import './marketplace.css'
export const metadata = { title: 'UniMarket — Tudo em um só lugar', description: 'Compre produtos e reserve serviços de lojas locais em um só lugar.' }
export const viewport = { themeColor: '#f7f3ff', width: 'device-width', initialScale: 1 }
export default function L({ children }) { return <html lang="pt"><body>{children}<Analytics /></body></html> }
