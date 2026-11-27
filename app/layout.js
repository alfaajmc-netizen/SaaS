import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import './marketplace.css'
export const metadata = { title: 'UniBook — Lojas e produtos locais', description: 'Descubra lojas locais, explore produtos e faça pedidos diretamente aos vendedores no marketplace UniBook.' }
export const viewport = { themeColor: '#f6f7f4', width: 'device-width', initialScale: 1 }
export default function L({ children }) { return <html lang="pt"><body>{children}<Analytics /></body></html> }
