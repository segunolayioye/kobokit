import test from 'node:test'
import assert from 'node:assert/strict'
import { initialMarket, exampleLink } from '../src/navigation.js'
import { formatMoney, marketByCode, nigeria } from '../src/catalog.js'
import { parseReceipt } from '../src/school/payments.ts'

test('market links only carry the example and market, including offline navigation', () => {
  const gh = initialMarket('demo', '?market=gh&reference=private&email=test')
  assert.equal(gh.code, 'GH')
  assert.equal(exampleLink('school', gh, false), './?example=school&market=GH')
  assert.equal(exampleLink('festival', gh, true), '?example=festival&market=GH')
  assert.equal(exampleLink('festival', nigeria, false), './')
  assert.equal(initialMarket('demo', '?market=XX'), nigeria)
  assert.equal(initialMarket('test', '?market=KE'), nigeria)
})

test('a school receipt must match both the market currency and the course price', () => {
  const kenya = marketByCode('KE')
  const order = {
    reference: 'kk-' + 'c'.repeat(32),
    course: 'fr-a1',
    quantity: 1,
    status: 'success',
    currency: 'KES',
    amount: 900000,
  }
  assert.equal(parseReceipt(order, kenya), order)
  assert.throws(() => parseReceipt(order, nigeria))
  assert.throws(() => parseReceipt({ ...order, currency: 'NGN' }, kenya))
  assert.throws(() => parseReceipt({ ...order, amount: 8000000 }, kenya))
})

test('display values preserve fractional subunits and local currency labels', () => {
  assert.equal(formatMoney(750000), '₦7,500')
  assert.equal(formatMoney(8550, marketByCode('GH')), 'GH₵85.50')
  assert.equal(formatMoney(900000, marketByCode('KE')), 'KSh\u00a09,000')
  assert.equal(formatMoney(12500, marketByCode('ZA')), 'R125')
})
