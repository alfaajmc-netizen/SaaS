export default function manifest() {
  return {
    id: '/',
    name: 'UniMarket',
    short_name: 'UniMarket',
    description: 'Compre produtos e reserve serviços de lojas locais.',
    start_url: '/',
    scope: '/',
    display: 'fullscreen',
    display_override: ['fullscreen', 'standalone'],
    orientation: 'any',
    background_color: '#f7f3ff',
    theme_color: '#f7f3ff',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
    ],
  }
}
