import express from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { authentic, paystack } from './paystack.js'
import {
  unitPrice,
  quote,
  maxQuantity,
  outcomes,
  validReference,
} from '../src/catalog.js'

const summary = ({
  reference,
  amount,
  currency,
  quantity,
  status,
  course,
}) => ({
  reference,
  amount,
  currency,
  quantity,
  status,
  ...(course ? { course } : {}),
})
const problem = (res, code, error) => res.status(code).json({ error })

export function createApp(
  settings,
  db = new DatabaseSync(':memory:'),
  gateway = paystack(settings),
) {
  const app = express()
  const { mode, origin } = settings
  db.exec(`CREATE TABLE IF NOT EXISTS orders (
    reference TEXT PRIMARY KEY, mode TEXT NOT NULL, amount INTEGER NOT NULL,
    quantity INTEGER NOT NULL, status TEXT NOT NULL, scenario TEXT, checks INTEGER DEFAULT 0,
    course TEXT, currency TEXT NOT NULL DEFAULT 'NGN'
  ) STRICT`)
  // All orders created before market selection were denominated in naira.
  const columns = db
    .prepare('PRAGMA table_info(orders)')
    .all()
    .map((col) => col.name)
  if (!columns.includes('course'))
    db.exec('ALTER TABLE orders ADD COLUMN course TEXT')
  if (!columns.includes('currency'))
    db.exec(
      "ALTER TABLE orders ADD COLUMN currency TEXT NOT NULL DEFAULT 'NGN'",
    )
  const insert = db.prepare(
    "INSERT INTO orders(reference,mode,amount,quantity,status,scenario,course,currency) VALUES(?,?,?,?,'created',?,?,?)",
  )
  const read = db.prepare('SELECT * FROM orders WHERE reference=? AND mode=?')
  const get = (ref) => read.get(ref, mode)
  // Only the first success may mark a row paid. Late pending/failed responses cannot undo it.
  const update = db.prepare(
    "UPDATE orders SET status=?, checks=checks+1 WHERE reference=? AND mode=? AND status!='success'",
  )
  async function check(order) {
    if (order.status === 'success') return summary(order)
    let state
    if (mode === 'demo') {
      state =
        order.scenario === 'pending' && order.checks > 0
          ? 'success'
          : order.scenario
    } else {
      const data = await gateway.verify(order.reference)
      if (
        data.reference !== order.reference ||
        data.currency !== 'NGN' ||
        data.currency !== order.currency ||
        data.amount !== order.amount ||
        data.domain !== 'test'
      )
        throw Error('Verification mismatch')
      state =
        data.status === 'success'
          ? 'success'
          : ['failed', 'abandoned', 'reversed'].includes(data.status)
            ? 'failed'
            : 'pending'
    }
    update.run(state, order.reference, mode)
    return summary(get(order.reference))
  }
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
      strictTransportSecurity: origin.startsWith('https:'),
    }),
  )
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.post(
    '/api/webhook',
    express.raw({ type: 'application/json', limit: '256kb', inflate: false }),
    async (req, res) => {
      if (mode !== 'test' || !(settings.signing || settings.legacy))
        return res.sendStatus(404)
      if (
        !Buffer.isBuffer(req.body) ||
        !authentic(req.body, req.headers, settings)
      )
        return res.sendStatus(401)
      let event
      try {
        event = JSON.parse(req.body.toString('utf8'))
      } catch {
        return res.sendStatus(400)
      }
      const ref = event?.data?.reference
      if (event?.event === 'charge.success' && validReference(ref)) {
        const order = get(ref)
        if (order && (await check(order)).status !== 'success')
          return res.sendStatus(503)
      }
      res.sendStatus(200)
    },
  )
  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: 60,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Too many requests. Try again in a minute.' },
    }),
  )
  app.get('/api/config', (_req, res) =>
    res.json({ mode, unitPrice, maxQuantity }),
  )
  app.use(
    '/api',
    (req, res, next) => {
      if (req.headers.origin && req.headers.origin !== origin)
        return problem(res, 403, 'Open the configured app URL.')
      if (!req.is('application/json'))
        return problem(res, 415, 'Expected JSON.')
      next()
    },
    express.json({ limit: '4kb' }),
  )
  app.post('/api/checkout', async (req, res) => {
    const { email, scenario } = req.body || {}
    const price = quote(mode, req.body || {})
    if (!price)
      return problem(
        res,
        400,
        'Invalid market, course or quantity for this checkout.',
      )
    if (
      typeof email !== 'string' ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    )
      return problem(res, 400, 'Enter a valid email address.')
    if (mode === 'demo' ? !outcomes.includes(scenario) : scenario !== undefined)
      return problem(res, 400, 'Invalid scenario for this mode.')
    const reference = 'kk-' + randomBytes(16).toString('hex')
    insert.run(
      reference,
      mode,
      price.amount,
      price.quantity,
      scenario ?? null,
      price.course ?? null,
      price.currency,
    )
    const order = get(reference)
    const redirect =
      mode === 'test' ? await gateway.initialize(order, email) : undefined
    res.status(201).json({ ...summary(order), redirect })
  })
  app.post('/api/verify', async (req, res) => {
    const ref = req.body?.reference
    const order = validReference(ref) && get(ref)
    if (
      !order ||
      (req.body?.example === 'school' && !order.course) ||
      (req.body?.example === 'festival' && order.course)
    )
      return problem(res, 404, 'Unknown payment reference for this checkout.')
    res.json(await check(order))
  })
  app.use('/api', (_req, res) => problem(res, 404, 'Unknown endpoint.'))
  app.get('/school', (_req, res) =>
    res.sendFile('index.html', { root: 'dist' }),
  )
  app.use(express.static('dist', { dotfiles: 'deny' }))
  app.use((err, _req, res, _next) => {
    if (err.status >= 400 && err.status < 500)
      return problem(res, err.status, 'Invalid request.')
    problem(
      res,
      502,
      'Payment could not be confirmed. Check your test settings and retry.',
    )
  })
  return app
}
