export const COUNTRIES = [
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

export function formatMoney(value, currency = 'AOA', countryCode) {
  const country = countryByCode[countryCode] || countryForCurrency(currency)
  const locale = country?.locale || 'pt-AO'
  const currencyDisplay = ['ARS', 'COP', 'CAD'].includes(currency) ? 'code' : 'symbol'
  return new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay }).format(Number(value) || 0)
}
