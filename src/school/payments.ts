import { api } from '../api.js'
import { courseById, validReference } from '../catalog.js'

export type Mode = 'demo' | 'test'
export type Scenario = 'success' | 'failed' | 'pending'
export type Receipt = {
  status: Scenario | 'created'
  reference: string
  course: string
  quantity: 1
  amount: number
  currency: 'NGN'
  redirect?: string
}

export function parseReceipt(input: unknown, ref?: string): Receipt {
  const data = input as Partial<Receipt> | null
  const course = courseById(data?.course)
  if (
    !data ||
    !course ||
    !validReference(data.reference) ||
    (ref && data.reference !== ref) ||
    data.quantity !== 1 ||
    data.amount !== course.price ||
    data.currency !== 'NGN' ||
    !['created', 'success', 'failed', 'pending'].includes(data.status ?? '')
  ) {
    throw Error(
      'The server returned an unexpected course payment. Check the reference.',
    )
  }
  return data as Receipt
}

export async function getMode(): Promise<Mode> {
  const { mode } = await api('config', undefined)
  if (mode !== 'demo' && mode !== 'test') throw Error('Unknown checkout mode.')
  return mode
}

export async function initialize(
  mode: Mode,
  email: string,
  course: string,
  scenario: Scenario,
) {
  const result = parseReceipt(
    await api('checkout', {
      course,
      quantity: 1,
      email: email.trim(),
      ...(mode === 'demo' ? { scenario } : {}),
    }),
  )
  if (result.course !== course || result.status !== 'created')
    throw Error('Could not create this order.')
  if (mode === 'test') {
    const target = new URL(result.redirect ?? '')
    if (
      target.origin !== 'https://checkout.paystack.com' ||
      target.username ||
      target.password
    ) {
      throw Error('Unexpected checkout destination.')
    }
  }
  return result
}

export async function verify(reference: string) {
  if (!validReference(reference)) throw Error('Invalid checkout reference.')
  const result = parseReceipt(
    await api('verify', { reference, example: 'school' }),
    reference,
  )
  if (result.status === 'created')
    throw Error('Payment has not been checked yet.')
  return result
}
