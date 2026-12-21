import { unitPrice, maxQuantity, courseById } from './catalog.js'

// This adapter is only included in the standalone HTML build.
let example
async function simulate(route, body) {
  if (route === 'config') return { mode: 'demo', unitPrice, maxQuantity }
  await new Promise((resolve) => setTimeout(resolve, 480))
  if (route === 'checkout') {
    const reference = 'kk-' + crypto.randomUUID().replaceAll('-', '')
    const course = courseById(body.course)
    if (body.course !== undefined && (!course || body.quantity !== 1))
      throw Error('Invalid course.')
    example = {
      ...(course ? { course: course.id } : {}),
      reference,
      amount: course ? course.price : unitPrice * body.quantity,
      currency: 'NGN',
      quantity: body.quantity,
      status: 'created',
      scenario: body.scenario,
    }
  } else {
    if (body.reference !== example?.reference)
      throw Error('Unknown demo payment.')
    example.status = example.status === 'pending' ? 'success' : example.scenario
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
