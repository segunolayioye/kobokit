import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { once } from 'node:events'
import { createApp } from '../server/app.js'
import { config, paystack, authentic } from '../server/paystack.js'

const customer = { email: 'ada@example.com', quantity: 2 }
const testConfig = {
  MODE: 'test',
  PAYSTACK_SECRET_KEY: 'sk_test_fixture',
  PAYSTACK_WEBHOOK_SECRET: 'whsec_fixture',
}
const verified = (reference) => ({
  reference,
  domain: 'test',
  status: 'success',
  amount: 1500000,
  currency: 'NGN',
})
const initialize = async () => 'https://checkout.paystack.com/example'
const sign = (key, body) => createHmac('sha512', key).update(body).digest('hex')

async function client(t, verify, env = verify ? testConfig : {}) {
  const app = createApp(config(env), undefined, { initialize, verify })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return async function post(route, data, headers = {}) {
    const r = await fetch(
      'http://127.0.0.1:' + server.address().port + '/api/' + route,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(data),
      },
    )
    return {
      code: r.status,
      body: r.headers.get('content-type').includes('json')
        ? await r.json()
        : await r.text(),
    }
  }
}

test('rejects live credentials, unrecognized modes, unsafe origins and missing test credentials', () => {
  for (const env of [
    { MODE: 'live' },
    { MODE: 'test' },
    { PAYSTACK_SECRET_KEY: 'sk_live_fixture' },
    { APP_ORIGIN: 'http://example.org' },
    { ...testConfig, LEGACY_WEBHOOK: 'true' },
  ])
    assert.throws(() => config(env))
})
test('demo price is decided on server and repeated verification is stable', async (t) => {
  const post = await client(t)
  const result = await post('checkout', {
    ...customer,
    scenario: 'success',
    amount: 1,
    currency: 'USD',
  })
  assert.equal(result.code, 201)
  assert.equal(result.body.amount, 1500000)
  assert.equal(result.body.currency, 'NGN')
  assert.equal(result.body.email, undefined)
  const { reference } = result.body
  const first = await post('verify', { reference })
  assert.equal(first.body.status, 'success')
  assert.deepEqual(await post('verify', { reference }), first)
})
test('invalid quantity, email, scenario, origin and unknown reference are rejected', async (t) => {
  const post = await client(t)
  for (const bad of [
    { quantity: 1.1 },
    { quantity: 0 },
    { quantity: '2' },
    { quantity: 9 },
    { email: 'bad' },
    { scenario: 'paid' },
  ])
    assert.equal(
      (await post('checkout', { ...customer, scenario: 'success', ...bad }))
        .code,
      400,
    )
  assert.equal(
    (await post('checkout', customer, { origin: 'https://example.org' })).code,
    403,
  )
  assert.equal(
    (await post('verify', { reference: 'kk-' + 'a'.repeat(32) })).code,
    404,
  )
})
test('demo failed orders cannot be turned into success by a client', async (t) => {
  const post = await client(t)
  const { body } = await post('checkout', { ...customer, scenario: 'failed' })
  assert.equal(
    (await post('verify', { reference: body.reference, status: 'success' }))
      .body.status,
    'failed',
  )
})
test('pending demo becomes successful on recheck', async (t) => {
  const post = await client(t)
  const { body } = await post('checkout', { ...customer, scenario: 'pending' })
  for (const status of ['pending', 'success'])
    assert.equal((await post('verify', body)).body.status, status)
})
test('test checkout never accepts a simulated result', async (t) => {
  const post = await client(t, verified)
  assert.equal(
    (await post('checkout', { ...customer, scenario: 'success' })).code,
    400,
  )
})
for (const [field, value] of Object.entries({
  currency: 'USD',
  reference: 'other',
  amount: 100,
  domain: 'live',
})) {
  test('verification rejects mismatched ' + field, async (t) => {
    const post = await client(t, (ref) => ({
      ...verified(ref),
      [field]: value,
    }))
    const { body } = await post('checkout', customer)
    assert.equal((await post('verify', body)).code, 502)
  })
}
test('only a successful transaction can mark an order paid', async (t) => {
  let status = 'pending'
  const post = await client(t, (ref) => ({ ...verified(ref), status }))
  const { body } = await post('checkout', customer)
  for (status of ['pending', 'failed', 'success'])
    assert.equal((await post('verify', body)).body.status, status)
})
test('real adapter sets kobo, callback and bearer header, then uses data.status', async () => {
  const provider = paystack(config(testConfig), async (url, opts) => {
    assert.equal(opts.headers.Authorization, 'Bearer sk_test_fixture')
    if (url.endsWith('/initialize')) {
      const input = JSON.parse(opts.body)
      assert.equal(input.amount, '1500000')
      assert.equal(input.callback_url, 'http://localhost:3000/')
      return Response.json({
        status: true,
        data: { authorization_url: await initialize(), reference: 'abc' },
      })
    }
    assert.equal(url, 'https://api.paystack.co/transaction/verify/abc')
    return Response.json({ status: true, data: { status: 'failed' } })
  })
  assert.equal(
    await provider.initialize(verified('abc'), customer.email),
    await initialize(),
  )
  assert.equal((await provider.verify('abc')).status, 'failed')
})
test('untrusted checkout URL cannot redirect customers', async () => {
  const provider = paystack(config(testConfig), async () =>
    Response.json({
      status: true,
      data: {
        reference: 'abc',
        authorization_url: 'https://checkout.paystack.com.example.org/test',
      },
    }),
  )
  await assert.rejects(provider.initialize(verified('abc'), customer.email))
})
test('signed webhook and callback share one successful transition', async (t) => {
  let calls = 0
  const post = await client(t, (ref) => {
    calls++
    return verified(ref)
  })
  const { body } = await post('checkout', customer)
  const data = { event: 'charge.success', data: { reference: body.reference } }
  function headers(ts) {
    const signature = sign(
      testConfig.PAYSTACK_WEBHOOK_SECRET,
      ts + '.' + JSON.stringify(data),
    )
    return {
      'paystack-signature': 't=' + ts + ',v1=whk_1:bad,v1=whk_2:' + signature,
    }
  }
  const now = Math.floor(Date.now() / 1000)
  assert.equal((await post('webhook', data)).code, 401)
  assert.equal((await post('webhook', data, headers(now - 360))).code, 401)
  assert.equal(
    (await post('webhook', { ...data, extra: true }, headers(now))).code,
    401,
  )
  assert.equal(calls, 0)
  for (let i = 0; i < 2; i++)
    assert.equal((await post('webhook', data, headers(now))).code, 200)
  assert.equal((await post('verify', body)).body.status, 'success')
  assert.equal(calls, 1)
})
test('legacy signature requires explicit opt-in and cannot bypass modern validation', () => {
  const raw = Buffer.from('{"a": 1}')
  const headers = {
    'x-paystack-signature': sign(testConfig.PAYSTACK_SECRET_KEY, raw),
  }
  assert.equal(authentic(raw, headers, config(testConfig)), false)
  const settings = config({
    ...testConfig,
    PAYSTACK_WEBHOOK_SECRET: '',
    LEGACY_WEBHOOK: 'true',
  })
  assert.equal(authentic(raw, headers, settings), true)
  assert.equal(authentic(Buffer.from('{"a":1}'), headers, settings), false)
})

const student = { email: 'student@example.com', quantity: 1, course: 'fr-a1' }

test('both course fees come from the server even if a different price is submitted', async (t) => {
  const post = await client(t)
  for (const [course, amount] of [
    ['fr-a1', 8000000],
    ['es-a1', 10000000],
  ]) {
    const { body, code } = await post('checkout', {
      ...student,
      course,
      scenario: 'success',
      amount: 1,
    })
    assert.equal(code, 201)
    assert.equal(body.course, course)
    assert.equal(body.amount, amount)
    const paid = await post('verify', {
      reference: body.reference,
      example: 'school',
    })
    assert.deepEqual(paid.body, { ...body, status: 'success' })
  }
})

test('unknown courses and multiple enrolments are rejected', async (t) => {
  const post = await client(t)
  for (const invalid of [
    { course: '' },
    { course: 'toString' },
    { course: null },
    { course: ['fr-a1'] },
    { quantity: 2 },
  ]) {
    assert.equal(
      (await post('checkout', { ...student, scenario: 'pending', ...invalid }))
        .code,
      400,
    )
  }
})

test('a school reference cannot issue a festival receipt or vice versa', async (t) => {
  const post = await client(t)
  for (const [order, wrong] of [
    [student, 'festival'],
    [customer, 'school'],
  ]) {
    const { body } = await post('checkout', { ...order, scenario: 'success' })
    assert.equal(
      (await post('verify', { reference: body.reference, example: wrong }))
        .code,
      404,
    )
  }
})

test('a mock Paystack checkout returns to the school screen and is verified once', async (t) => {
  const settings = config(testConfig)
  let reference
  let calls = 0
  const provider = paystack(settings, async (url, opts) => {
    if (url.endsWith('/initialize')) {
      const input = JSON.parse(opts.body)
      reference = input.reference
      assert.equal(input.amount, '8000000')
      assert.equal(input.callback_url, 'http://localhost:3000/school')
      return Response.json({
        status: true,
        data: { authorization_url: await initialize(), reference },
      })
    }
    calls++
    assert.equal(url, 'https://api.paystack.co/transaction/verify/' + reference)
    return Response.json({
      status: true,
      data: { ...verified(reference), amount: 8000000 },
    })
  })
  const db = new DatabaseSync(':memory:')
  const server = createApp(settings, db, provider).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    db.close()
  })
  const post = async (path, body) => {
    const result = await fetch(
      'http://127.0.0.1:' + server.address().port + '/api/' + path,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    )
    assert.ok(result.ok)
    return result.json()
  }
  const created = await post('checkout', student)
  assert.equal(created.redirect, await initialize())
  assert.equal(created.status, 'created')
  for (let i = 0; i < 2; i++) {
    const receipt = await post('verify', { reference, example: 'school' })
    assert.equal(receipt.status, 'success')
    assert.equal(receipt.course, 'fr-a1')
    assert.equal(receipt.amount, 8000000)
    assert.equal(receipt.redirect, undefined)
  }
  assert.equal(calls, 1)
})

test('a ticket amount cannot pay for a course in test mode', async (t) => {
  const post = await client(t, (ref) => ({ ...verified(ref), amount: 750000 }))
  const { body } = await post('checkout', student)
  assert.equal(
    (await post('verify', { reference: body.reference, example: 'school' }))
      .code,
    502,
  )
})

test('upgrade from 0.1 preserves old orders and tolerates a second boot', () => {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(`CREATE TABLE orders (reference TEXT PRIMARY KEY, mode TEXT NOT NULL, amount INTEGER NOT NULL,
      quantity INTEGER NOT NULL, status TEXT NOT NULL, scenario TEXT, checks INTEGER DEFAULT 0) STRICT;
      INSERT INTO orders VALUES('old','demo',750000,1,'success','success',1)`)
    createApp(config({}), db)
    createApp(config({}), db)
    const row = db.prepare("SELECT * FROM orders WHERE reference='old'").get()
    assert.equal(row.course, null)
    assert.equal(row.currency, 'NGN')
    assert.equal(row.status, 'success')
    assert.equal(row.amount, 750000)
  } finally {
    db.close()
  }
})

for (const [market, currency, twoTickets, french, spanish] of [
  ['NG', 'NGN', 1500000, 8000000, 10000000],
  ['GH', 'GHS', 17000, 85000, 105000],
  ['KE', 'KES', 190000, 900000, 1150000],
  ['ZA', 'ZAR', 25000, 125000, 155000],
]) {
  test(`${market} demo locks ticket and course prices through pending, retry and replay`, async (t) => {
    const post = await client(t)
    for (const [order, amount] of [
      [customer, twoTickets],
      [student, french],
      [{ ...student, course: 'es-a1' }, spanish],
    ]) {
      const { body, code } = await post('checkout', {
        ...order,
        market,
        scenario: 'pending',
        amount: 1,
        currency: 'USD',
      })
      assert.equal(code, 201)
      assert.equal(body.currency, currency)
      assert.equal(body.amount, amount)
      assert.equal(body.course, order.course)
      const params = {
        reference: body.reference,
        market: 'GH',
        amount: 2,
        currency: 'USD',
      }
      for (const status of ['pending', 'success', 'success']) {
        const reply = await post('verify', params)
        assert.equal(reply.code, 200)
        assert.deepEqual(reply.body, { ...body, status })
      }
    }
  })
}

test('invalid demo markets and market overrides in Paystack test mode are rejected', async (t) => {
  const demo = await client(t)
  for (const market of ['GB', '', null, ['GH'], {}, 'toString']) {
    const result = await demo('checkout', {
      ...customer,
      scenario: 'success',
      market,
    })
    assert.equal(result.code, 400)
  }
  const sandbox = await client(t, verified)
  for (const market of ['NG', 'GH', 'KE', 'ZA']) {
    assert.equal((await sandbox('checkout', { ...student, market })).code, 400)
  }
})
