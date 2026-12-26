import { unitPrice, maxQuantity, quote, outcomes } from './catalog.js'

// This adapter is only included in the standalone HTML build.
let example
async function simulate(route, body) {
  if (route === 'config') return { mode: 'demo', unitPrice, maxQuantity }
  await new Promise((resolve) => setTimeout(resolve, 480))
  if (route === 'checkout') {
    const reference = 'kk-' + crypto.randomUUID().replaceAll('-', '')
    const price = quote('demo', body)
    if (!price || !outcomes.includes(body.scenario))
      throw Error('Invalid demo order.')
    example = {
      ...price,
      reference,
      status: 'created',
      scenario: body.scenario,
    }
  } else {
    if (!example || body.reference !== example.reference)
      throw Error('Unknown demo payment.')
    if (example.status !== 'success')
      example.status =
        example.status === 'pending' ? 'success' : example.scenario
  }
  const { scenario, ...data } = example
  return data
}

export async function api(route, body) {
  if (__OFFLINE__) return simulate(route, body)
  const response = await fetch(
    '/api/' + route,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {},
  )
  const data = await response.json()
  if (!response.ok) throw Error(data.error || 'Unable to reach the server.')
  return data
}
