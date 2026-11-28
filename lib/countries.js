export const COUNTRIES = [
  { code: 'AO', name: 'Angola', currency: 'AOA', locale: 'pt-AO' },
  { code: 'PT', name: 'Portugal', currency: 'EUR', locale: 'pt-PT' },
  { code: 'ES', name: 'Espanha', currency: 'EUR', locale: 'es-ES' },
  { code: 'BR', name: 'Brasil', currency: 'BRL', locale: 'pt-BR' },
  { code: 'US', name: 'Estados Unidos', currency: 'USD', locale: 'en-US' },
  { code: 'AR', name: 'Argentina', currency: 'ARS', locale: 'es-AR' },
  { code: 'CO', name: 'Colômbia', currency: 'COP', locale: 'es-CO' },
  { code: 'CA', name: 'Canadá', currency: 'CAD', locale: 'en-CA' },
]

export const countryByCode = Object.fromEntries(COUNTRIES.map(country => [country.code, country]))
export const currencyForCountry = countryCode => countryByCode[countryCode]?.currency || null
export const isCurrencyAllowedForCountry = (countryCode, currency) => currency === 'USD' || currency === currencyForCountry(countryCode)
export const countryForCurrency = currency => COUNTRIES.find(country => country.currency === currency)

export function formatMoney(value, currency = 'USD', countryCode) {
  const country = countryByCode[countryCode] || countryForCurrency(currency)
  const resolvedCurrency = currency === 'AOA' && countryCode !== 'AO' ? (countryCode ? countryByCode[countryCode]?.currency || 'USD' : 'USD') : currency
  const locale = country?.locale || 'en-US'
  if (resolvedCurrency === 'AOA' && countryCode === 'AO') return `Kz ${new Intl.NumberFormat('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0)}`
  const currencyDisplay = ['ARS', 'COP', 'CAD', 'AOA'].includes(resolvedCurrency) ? 'code' : 'symbol'
  return new Intl.NumberFormat(locale, { style: 'currency', currency: resolvedCurrency, currencyDisplay }).format(Number(value) || 0)
}
