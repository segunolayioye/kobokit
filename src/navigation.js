import { marketByCode, nigeria } from './catalog.js'

export function initialMarket(mode, search = location.search) {
  if (mode !== 'demo') return nigeria
  const code = new URLSearchParams(search).get('market')
  return marketByCode(code?.toUpperCase()) ?? nigeria
}

// Build fresh URLs so an email or a transaction reference never travels with a demo.
export function exampleLink(
  example,
  market,
  file = location.protocol === 'file:',
) {
  const params = new URLSearchParams()
  if (example === 'school' || file) params.set('example', example)
  if (market.code !== nigeria.code) params.set('market', market.code)
  return (file ? '' : './') + (params.size ? '?' + params : '')
}

export function selectMarket(code, example) {
  const market = marketByCode(code) ?? nigeria
  if (location.protocol !== 'file:')
    history.replaceState(null, '', exampleLink(example, market))
  return market
}
