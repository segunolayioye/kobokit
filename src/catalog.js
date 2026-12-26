// Fictional local prices in integer subunits. No exchange rates or conversions.
export const markets = [
  {
    code: 'NG',
    country: 'Nigeria',
    city: 'Lagos',
    currency: 'NGN',
    symbol: '₦',
    subunit: 'kobo',
    unitPrice: 750000,
    french: 8000000,
    spanish: 10000000,
  },
  {
    code: 'GH',
    country: 'Ghana',
    city: 'Accra',
    currency: 'GHS',
    symbol: 'GH₵',
    subunit: 'pesewas',
    unitPrice: 8500,
    french: 85000,
    spanish: 105000,
  },
  {
    code: 'KE',
    country: 'Kenya',
    city: 'Nairobi',
    currency: 'KES',
    symbol: 'KSh\u00a0',
    subunit: 'cents',
    unitPrice: 95000,
    french: 900000,
    spanish: 1150000,
  },
  {
    code: 'ZA',
    country: 'South Africa',
    city: 'Cape Town',
    currency: 'ZAR',
    symbol: 'R',
    subunit: 'cents',
    unitPrice: 12500,
    french: 125000,
    spanish: 155000,
  },
].map(({ french, spanish, ...market }) => ({
  ...market,
  courses: [
    { id: 'fr-a1', title: 'French foundations', weeks: 8, price: french },
    { id: 'es-a1', title: 'Spanish foundations', weeks: 10, price: spanish },
  ],
}))

export const nigeria = markets.find(({ code }) => code === 'NG') ?? markets[0]
export const unitPrice = nigeria.unitPrice
export const maxQuantity = 8
export const outcomes = ['success', 'failed', 'pending']
export const validReference = (value) =>
  typeof value === 'string' && /^kk-[a-f0-9]{32}$/.test(value)

export function marketByCode(code) {
  return markets.find((item) => item.code === code)
}

export function courseById(id, market = nigeria) {
  return market.courses.find((course) => course.id === id)
}

// Only demo orders can select a market. The caller cannot supply a price.
export function quote(mode, { market: code, course, quantity }) {
  if (code !== undefined && mode !== 'demo') return null
  const market = code === undefined ? nigeria : marketByCode(code)
  if (
    !market ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > maxQuantity
  )
    return null
  const selected = courseById(course, market)
  if (course !== undefined && (!selected || quantity !== 1)) return null
  return {
    amount: selected ? selected.price : market.unitPrice * quantity,
    currency: market.currency,
    quantity,
    ...(selected ? { course: selected.id } : {}),
  }
}

export function formatMoney(amount, market = nigeria) {
  return (
    market.symbol +
    (amount / 100).toLocaleString('en', {
      minimumFractionDigits: amount % 100 ? 2 : 0,
      maximumFractionDigits: 2,
    })
  )
}
