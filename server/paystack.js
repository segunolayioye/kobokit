import { createHmac, timingSafeEqual } from 'node:crypto'

export function config(env) {
  const mode = env.MODE ?? 'demo'
  const port = Number(env.PORT ?? 3000)
  const origin = env.APP_ORIGIN || 'http://localhost:' + port
  const key = env.PAYSTACK_SECRET_KEY || ''
  const signing = env.PAYSTACK_WEBHOOK_SECRET || ''
  const legacy = env.LEGACY_WEBHOOK === 'true'
  if (!['demo', 'test'].includes(mode)) throw Error('Set MODE to demo or test.')
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error('Invalid PORT.')
  const url = new URL(origin)
  if (
    url.origin !== origin ||
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(url.hostname))
    )
  ) {
    throw Error(
      'APP_ORIGIN must be a bare HTTPS origin or local HTTP origin, without a trailing slash.',
    )
  }
  if ((key || mode === 'test') && !/^sk_test_[a-zA-Z0-9_-]+$/.test(key)) {
    throw Error('Only Paystack test secret keys are accepted.')
  }
  if (signing && (!/^whsec_\S+$/.test(signing) || legacy))
    throw Error('Select one webhook signing method.')
  return { mode, port, origin, key, signing, legacy }
}

export function authentic(
  raw,
  headers,
  { signing, legacy, key },
  now = Math.floor(Date.now() / 1000),
) {
  const matches = (expected, hex) =>
    typeof hex === 'string' &&
    /^[a-f0-9]{128}$/.test(hex) &&
    timingSafeEqual(expected, Buffer.from(hex, 'hex'))
  if (signing) {
    const parts = (headers['paystack-signature'] || '')
      .split(',')
      .map((s) => s.trim())
    const times = parts.filter((s) => s.startsWith('t='))
    if (times.length !== 1 || !/^t=\d+$/.test(times[0])) return false
    const timestamp = times[0].slice(2)
    if (Math.abs(now - Number(timestamp)) > 300) return false
    const expected = createHmac('sha512', signing)
      .update(timestamp + '.')
      .update(raw)
      .digest()
    return parts.some((part) => {
      const match = /^v1=whk_[^:]+:([a-f0-9]{128})$/.exec(part)
      return match && matches(expected, match[1])
    })
  }
  return (
    legacy &&
    matches(
      createHmac('sha512', key).update(raw).digest(),
      headers['x-paystack-signature'],
    )
  )
}

export function paystack({ key, origin }, request = fetch) {
  async function call(path, body) {
    const response = await request(
      'https://api.paystack.co/transaction/' + path,
      {
        method: body ? 'POST' : 'GET',
        headers: {
          Authorization: 'Bearer ' + key,
          'Content-Type': 'application/json',
        },
        body: body && JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      },
    )
    if (!response.ok) throw Error('Gateway unavailable')
    const json = await response.json()
    if (json.status !== true || !json.data)
      throw Error('Invalid gateway response')
    return json.data
  }
  return {
    async initialize({ reference, amount, course }, email) {
      const data = await call('initialize', {
        reference,
        amount: String(amount),
        currency: 'NGN',
        email,
        callback_url: origin + (course ? '/school' : '/'),
      })
      const link = new URL(data.authorization_url)
      if (
        data.reference !== reference ||
        link.origin !== 'https://checkout.paystack.com' ||
        link.username ||
        link.password
      )
        throw Error('Invalid checkout destination')
      return link.href
    },
    verify(reference) {
      return call('verify/' + encodeURIComponent(reference))
    },
  }
}
