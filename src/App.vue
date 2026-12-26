<script setup>
import { ref, shallowRef, computed, onMounted } from 'vue'
import {
  BookOpen,
  ArrowUpRight,
  RotateCcw,
  Plus,
  Minus,
  Mail,
  ArrowRight,
  Check,
  ShieldCheck,
  Copy,
  X,
  Clock3,
  CircleCheck,
  CircleX,
  Terminal,
  LoaderCircle,
  LockKeyhole,
  ChevronDown,
} from '@lucide/vue'
import Ticket from './Ticket.vue'
import { api } from './api.js'
import {
  markets,
  nigeria,
  formatMoney,
  maxQuantity,
  validReference,
} from './catalog.js'
import { exampleLink, initialMarket, selectMarket } from './navigation.js'

const config = ref(null),
  email = ref('ada@example.com'),
  quantity = ref(1)
const mode = computed(() => config.value?.mode)
const demo = computed(() => mode.value === 'demo')
const scenario = ref('success'),
  stage = ref('idle'),
  order = ref(null)
const tab = ref('Request'),
  error = ref(''),
  guide = ref(),
  copied = ref(false)
const busy = computed(() =>
  ['initializing', 'verifying', 'redirecting'].includes(stage.value),
)
const market = shallowRef(nigeria)
const unitPrice = computed(() =>
  demo.value
    ? market.value.unitPrice
    : (config.value?.unitPrice ?? nigeria.unitPrice),
)
const price = computed(
  () => order.value?.amount ?? unitPrice.value * quantity.value,
)
const money = (amount) => formatMoney(amount, market.value)
function changeMarket(event) {
  market.value = selectMarket(event.target.value, 'festival')
  error.value = ''
  tab.value = 'Request'
}
const request = computed(() => ({
  email: email.value.trim(),
  quantity: quantity.value,
  ...(demo.value
    ? { scenario: scenario.value, market: market.value.code }
    : {}),
}))
const response = computed(() => {
  if (error.value) return { error: error.value }
  if (!order.value) return null
  const { reference, amount, currency, quantity, status } = order.value
  return { reference, amount, currency, quantity, status }
})
const returning = ref(false)
const payload = computed(() =>
  tab.value === 'Request'
    ? returning.value
      ? { reference: order.value?.reference }
      : request.value
    : response.value,
)
const code = computed(() => JSON.stringify(payload.value, null, 2))
const states = {
  initializing: ['Creating order', 'Calculating the order total.'],
  verifying: ['Checking payment', 'Waiting for the verification result.'],
  redirecting: ['Opening Paystack', 'Continue in the test checkout.'],
  success: ['Payment successful', 'The order is marked as paid.'],
  failed: [
    'Payment failed',
    'The order was not marked as paid. Try a new checkout.',
  ],
  pending: [
    'Payment pending',
    'Check the transaction again before starting a new order.',
  ],
  error: ['Verification unavailable', 'Retry with the same reference.'],
}
const steps = computed(() => {
  const s = stage.value
  return [
    [
      'Initialize payment',
      order.value
        ? 'Order created for ' + money(price.value)
        : 'Create an order and calculate the total.',
      order.value ? 'done' : 'active',
    ],
    [
      demo.value ? 'Simulate checkout' : 'Paystack checkout',
      demo.value
        ? 'Run the selected payment scenario.'
        : 'Complete payment on Paystack’s test page.',
      ['redirecting', 'initializing', 'idle'].includes(s)
        ? s === 'redirecting'
          ? 'active'
          : 'wait'
        : 'done',
    ],
    [
      'Verify payment',
      demo.value
        ? 'Check the simulated transaction status.'
        : 'Match the payment to the saved order.',
      s === 'success'
        ? 'done'
        : ['failed', 'error'].includes(s)
          ? 'bad'
          : ['pending', 'verifying'].includes(s)
            ? 'active'
            : 'wait',
    ],
  ]
})
function reset() {
  if (busy.value) return
  order.value = null
  stage.value = 'idle'
  error.value = ''
  tab.value = 'Request'
  returning.value = false
  quantity.value = 1
  scenario.value = 'success'
  copied.value = false
  if (!demo.value && location.search)
    history.replaceState(null, '', location.pathname)
}
async function verify() {
  if (!order.value) return
  error.value = ''
  stage.value = 'verifying'
  tab.value = 'Response'
  try {
    const result = await api('verify', {
      reference: order.value.reference,
      example: 'festival',
    })
    if (
      result.currency !== market.value.currency ||
      result.reference !== order.value.reference ||
      (demo.value &&
        (result.amount !== price.value || result.quantity !== quantity.value))
    )
      throw Error('Unexpected ticket payment. Check the reference and amount.')
    order.value = result
    stage.value = result.status
    quantity.value = result.quantity
  } catch (e) {
    stage.value = 'error'
    error.value = e.message
  }
}
async function checkout() {
  if (busy.value || !config.value) return
  stage.value = 'initializing'
  error.value = ''
  try {
    const created = await api('checkout', request.value)
    if (
      created.currency !== market.value.currency ||
      created.amount !== price.value ||
      created.quantity !== quantity.value ||
      !validReference(created.reference)
    )
      throw Error('Unexpected ticket order. Check the currency and amount.')
    order.value = created
    if (!demo.value) {
      stage.value = 'redirecting'
      location.assign(order.value.redirect)
      return
    }
    await verify()
  } catch (e) {
    error.value = e.message
    stage.value = 'idle'
    order.value = null
    tab.value = 'Response'
  }
}
async function copy() {
  try {
    await navigator.clipboard.writeText(code.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1600)
  } catch {
    const selection = window.getSelection(),
      range = document.createRange()
    range.selectNodeContents(document.querySelector('pre'))
    selection.removeAllRanges()
    selection.addRange(range)
  }
}
onMounted(async () => {
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && stage.value === 'redirecting') verify()
  })
  try {
    config.value = await api('config')
    if (demo.value) {
      market.value = initialMarket(mode.value)
      return
    }
    email.value = ''
    const params = new URLSearchParams(location.search)
    const reference = params.get('reference') || params.get('trxref')
    if (!reference) return
    if (!validReference(reference)) {
      error.value = 'Invalid return reference.'
      return
    }
    returning.value = true
    order.value = { reference }
    await verify()
  } catch {
    error.value =
      'Cannot load the server settings. Start the server and refresh.'
  }
})
</script>

<template>
  <header>
    <nav class="wrap flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
          <rect width="36" height="36" rx="10" fill="#5145ed" />
          <path fill="white" d="M8 8h6v20H8zM15 18l8-10h7l-8.5 10L30 28h-7z" />
          <path fill="#c6fe65" d="M15 18h6.5L30 28h-7z" />
        </svg>
        <strong class="brand">KoboKit</strong>
      </div>
      <div class="flex items-center gap-5 sm:gap-7">
        <button class="link" @click="guide.showModal()">
          <BookOpen />Quick guide
        </button>
        <a
          class="link hidden sm:inline-flex"
          href="https://paystack.com/docs/payments/accept-payments/"
          target="_blank"
          rel="noreferrer"
          >Paystack docs <ArrowUpRight
        /></a>
      </div>
    </nav>
  </header>
  <main class="wrap">
    <div class="intro flex flex-wrap justify-between items-center gap-4">
      <div>
        <h1>Checkout playground</h1>
        <p>
          {{
            demo
              ? 'Simulate a Paystack payment from checkout to verification.'
              : 'Explore a Paystack payment from checkout to verification.'
          }}
        </p>
      </div>
      <span class="badge"
        ><i />{{
          demo ? 'Demo mode' : mode ? 'Paystack test mode' : 'Connecting'
        }}</span
      >
    </div>
    <div class="demoTools">
      <div class="examples" role="group" aria-label="Checkout examples">
        <a :href="exampleLink('festival', market)" aria-current="page"
          >Festival tickets <small>Vue</small></a
        >
        <a :href="exampleLink('school', market)"
          >School fees <small>React + TS</small></a
        >
      </div>
      <label v-if="demo" class="marketPicker">
        Demo market
        <select
          :value="market.code"
          :disabled="busy || !!order"
          @change="changeMarket"
        >
          <option v-for="item in markets" :key="item.code" :value="item.code">
            {{ item.country }} · {{ item.currency }}
          </option>
        </select>
      </label>
    </div>
    <div class="panels grid gap-6">
      <section class="card purchase">
        <div class="flex items-center justify-between mb-5">
          <h2>Order summary</h2>
          <button class="link reset" :disabled="busy" @click="reset">
            <RotateCcw />Reset
          </button>
        </div>
        <Ticket :city="market.city" :code="market.code" />
        <form
          v-if="stage === 'idle' || stage === 'initializing'"
          @submit.prevent="checkout"
        >
          <fieldset :disabled="busy || !config">
            <div class="between item">
              <div>
                <b>Festival pass</b>
                <p>{{ money(unitPrice) }} per ticket</p>
              </div>
              <div class="counter flex items-center">
                <button
                  type="button"
                  aria-label="Remove one ticket"
                  :disabled="quantity <= 1"
                  @click="quantity--"
                >
                  <Minus />
                </button>
                <strong aria-live="polite">{{ quantity }}</strong>
                <button
                  type="button"
                  aria-label="Add one ticket"
                  :disabled="quantity >= (config?.maxQuantity || maxQuantity)"
                  @click="quantity++"
                >
                  <Plus />
                </button>
              </div>
            </div>
            <label
              >{{ demo ? 'Sample email address' : 'Email address' }}
              <span class="field"
                ><Mail /><input
                  type="email"
                  v-model="email"
                  required
                  maxlength="254"
                  pattern="[^@ ]+@[^@ ]+[.][^@ ]+"
                  placeholder="you@example.com"
                  :autocomplete="demo ? 'off' : 'email'"
              /></span>
            </label>
            <label v-if="demo"
              >Payment scenario
              <span class="field">
                <CircleCheck
                  v-if="scenario === 'success'"
                  class="good"
                /><CircleX
                  v-else-if="scenario === 'failed'"
                  class="bad"
                /><Clock3 v-else class="amber" />
                <select v-model="scenario" @change="tab = 'Request'">
                  <option value="success">Successful payment</option>
                  <option value="failed">Failed payment</option>
                  <option value="pending">Pending payment</option>
                </select>
                <ChevronDown class="end" />
              </span>
            </label>
            <div class="between total">
              <b>Total</b><strong>{{ money(price) }}</strong>
            </div>
            <button class="primary">
              <LoaderCircle class="animate-spin" v-if="busy" />{{
                busy
                  ? 'Initializing…'
                  : demo
                    ? 'Simulate payment'
                    : 'Pay with Paystack'
              }}<ArrowRight v-if="!busy" />
            </button>
          </fieldset>
        </form>
        <div v-else class="result text-center" aria-live="polite">
          <div class="symbol">
            <CircleCheck v-if="stage === 'success'" class="good" /><CircleX
              v-else-if="['failed', 'error'].includes(stage)"
              class="bad"
            />
            <Clock3
              v-else-if="stage === 'pending'"
              class="amber"
            /><LoaderCircle v-else class="animate-spin" />
          </div>
          <h2>{{ states[stage][0] }}</h2>
          <p>
            {{
              stage === 'pending' && demo
                ? 'Check again to simulate a successful retry.'
                : states[stage][1]
            }}
          </p>
          <strong v-if="order?.amount">{{ money(price) }}</strong>
          <code>{{ order?.reference }}</code>
          <button
            v-if="['pending', 'error'].includes(stage)"
            class="primary"
            @click="verify"
          >
            Check again <RotateCcw />
          </button>
          <button v-else-if="!busy" class="primary" @click="reset">
            New checkout <ArrowRight />
          </button>
        </div>
        <p role="alert" v-if="error" class="bad mt-3">{{ error }}</p>
        <p class="note flex items-center justify-center gap-2">
          <ShieldCheck v-if="demo" /><LockKeyhole v-else />{{
            demo
              ? 'Simulation only. No money moves.'
              : 'Test mode only. Use Paystack test details.'
          }}
        </p>
      </section>
      <div class="flex flex-col gap-5 min-w-0">
        <section class="card flow">
          <h2>Payment flow</h2>
          <ol>
            <li
              v-for="([title, desc, state], i) in steps"
              :key="title"
              class="flex gap-4"
              :class="state"
            >
              <span class="num"
                ><Check v-if="state === 'done'" /><X
                  v-else-if="state === 'bad'"
                /><template v-else>{{ i + 1 }}</template></span
              >
              <div>
                <b>{{ title }}</b>
                <p>{{ desc }}</p>
              </div>
            </li>
          </ol>
        </section>
        <section class="console flex flex-col grow">
          <div class="between tabs">
            <div class="flex items-center gap-5">
              <Terminal class="muted" />
              <button
                v-for="t in ['Request', 'Response']"
                :key="t"
                :aria-pressed="t === tab"
                @click="tab = t"
              >
                {{ t }}
              </button>
            </div>
            <button
              :disabled="!payload"
              class="link"
              @click="copy"
              aria-label="Copy JSON"
            >
              <Check v-if="copied" /><Copy v-else />{{
                copied ? 'Copied' : 'Copy'
              }}
            </button>
          </div>
          <div class="body grow">
            <div class="endpoint flex items-center gap-2">
              <b>POST</b> /api/{{
                returning ||
                (tab === 'Response' && order && stage !== 'redirecting')
                  ? 'verify'
                  : 'checkout'
              }}
            </div>
            <pre
              v-if="payload"
            ><template v-for="(line,i) in code.split('\n')" :key="i"><span class="line">{{i+1}}</span><template v-if="line.includes(': ')"><span class="key">{{line.slice(0,line.indexOf(':'))}}</span>: <span :class="line.includes(': &quot;')?'string':'number'">{{line.slice(line.indexOf(':')+2).replace(/,$/,'')}}</span>{{line.endsWith(',')?',':''}}</template><template v-else>{{line}}</template>{{'\n'}}</template></pre>
            <p v-else>Run a checkout to see the result here.</p>
          </div>
        </section>
      </div>
    </div>
    <footer class="between">
      <span>KoboKit · v0.3.0</span>
      <a
        class="link"
        href="https://github.com/segunolayioye/kobokit"
        target="_blank"
        rel="noreferrer"
      >
        View source on GitHub <ArrowUpRight />
      </a>
    </footer>
  </main>
  <dialog ref="guide" aria-labelledby="guide-heading">
    <div class="between">
      <h2 id="guide-heading">Quick guide</h2>
      <button aria-label="Close guide" @click="guide.close()"><X /></button>
    </div>
    <h3>1. Try the checkout</h3>
    <p>
      Choose up to eight tickets. In demo mode, use the sample email and pick a
      scenario. Pending becomes successful when you check again.
    </p>
    <h3>2. Inspect the numbers</h3>
    <p>
      One ticket at {{ money(unitPrice) }} is
      {{ unitPrice.toLocaleString('en') }} {{ market.subunit }}. The response
      shows the amount in these units and the currency code
      {{ market.currency }}.
      <template v-if="demo"
        >Each market has its own sample prices. No exchange rates are
        applied.</template
      >
    </p>
    <h3>3. Connect a test account</h3>
    <p>
      The standalone preview simulates both sides in this tab. For a hosted test
      checkout, run the source project with the test settings in its README.
      Keep your secret key on the server.
    </p>
    <a
      class="link mt-6"
      href="https://paystack.com/docs/payments/test-payments/"
      target="_blank"
      rel="noreferrer"
      >Paystack test details <ArrowUpRight
    /></a>
  </dialog>
</template>
