import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import './marketplace.css'
export const metadata = { title: 'UniBook — Marketplace local', description: 'Descobre serviços, produtos e negócios locais. Explora o catálogo e faz pedidos ou marcações sem criar conta.' }
export const viewport = { themeColor: '#f6f7f4', width: 'device-width', initialScale: 1 }
export default function L({ children }) { return <html lang="pt"><body>{children}<Analytics /></body></html> }
