import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import './marketplace.css'
export const metadata = { title: 'UniBook — Serviços, lojas e restaurantes', description: 'Encontre serviços, menus e produtos de vendedores locais. Consulte catálogos e faça pedidos sem criar uma conta.' }
export const viewport = { themeColor: '#f6f7f4', width: 'device-width', initialScale: 1 }
export default function L({ children }) { return <html lang="pt"><body>{children}<Analytics /></body></html> }
