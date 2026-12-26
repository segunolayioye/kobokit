import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  courseById,
  markets,
  nigeria,
  validReference,
  formatMoney,
} from '../catalog.js'
import { exampleLink, initialMarket, selectMarket } from '../navigation.js'
import {
  getMode,
  initialize,
  verify,
  type Mode,
  type Receipt,
  type Scenario,
} from './payments'
import './school.css'

const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not reach checkout.'
const language = (id: string) => (id === 'fr-a1' ? 'French' : 'Spanish')

function CourseArt({ french }: { french: boolean }) {
  return (
    <svg className="courseArt" viewBox="0 0 460 180" aria-hidden="true">
      <defs>
        <pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1" fill="#bbb6ff" opacity=".38" />
        </pattern>
        <linearGradient id="sky">
          <stop stopColor="#211977" />
          <stop offset="1" stopColor="#5145ee" />
        </linearGradient>
      </defs>
      <rect width="460" height="180" fill="url(#sky)" />
      <rect width="460" height="180" fill="url(#dots)" />
      <circle
        cx="372"
        cy="103"
        r="122"
        stroke="#a29aff"
        fill="none"
        strokeDasharray="5 6"
      />
      <g transform="rotate(-10 340 100)">
        <rect x="284" y="126" width="149" height="35" rx="12" fill="#151358" />
        <path d="M297 130H429V155H297Q280 142 297 130Z" fill="#f8f5ff" />
        <path d="M300 139H427M299 146H427" stroke="#b7b6dc" strokeWidth="2" />
        <rect x="268" y="98" width="140" height="33" rx="8" fill="#c1b8ff" />
        <path
          d="M285 98V131M291 98V131M386 98V131"
          stroke="#5245e7"
          strokeWidth="3"
        />
        <rect x="290" y="68" width="119" height="31" rx="8" fill="#ccff83" />
        <path d="M314 68V99M320 68V99" stroke="#207461" strokeWidth="3" />
        <path d="M356 76h38v15h-38z" fill="#285a52" />
        <path d="M362 83H387" stroke="white" strokeWidth="2" />
      </g>
      <g fill="#cbfc6a">
        <path d="M297 16Q299 37 317 38Q298 40 297 60Q295 41 278 38Q295 36 297 16" />
        <path d="M427 51Q429 63 439 65Q428 67 427 79Q426 67 415 65Q426 63 427 51" />
      </g>
      <g fill="white">
        <text x="25" y="38" fontSize="11" letterSpacing="2.4" fontWeight="700">
          LANGUAGE SCHOOL
        </text>
        <text
          x="23"
          y="105"
          fontSize="49"
          letterSpacing="-2.9"
          fontWeight="820"
        >
          {french ? 'Bonjour !' : '¡Hola!'}
        </text>
        <text x="25" y="148" fontSize="15" fontWeight="520">
          Level A1 · Beginner
        </text>
      </g>
    </svg>
  )
}

function School() {
  const [mode, setMode] = useState<Mode>()
  const [market, setMarket] = useState(nigeria)
  const { courses } = market
  const money = (amount: number) => formatMoney(amount, market)
  const school = exampleLink('school', market)
  const festival = exampleLink('festival', market)
  const [course, setCourse] = useState(courses[0].id)
  const [email, setEmail] = useState('')
  const [scenario, setScenario] = useState<Scenario>('success')
  const [busy, setBusy] = useState('Loading checkout…')
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<Receipt>()
  const [reference, setReference] = useState('')
  const [copied, setCopied] = useState(false)
  const checking = useRef(false)
  const selected = courseById(course, market)!
  const demo = mode === 'demo'
  const ready = receipt && receipt.status !== 'created'
  const pending = receipt?.status === 'pending'
  const success = receipt?.status === 'success'

  async function check(ref: string) {
    if (checking.current) return
    checking.current = true
    setBusy('Verifying payment…')
    setError('')
    setReference(ref)
    try {
      const result = await verify(ref, market)
      setReceipt(result)
      setCourse(result.course)
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy('')
      checking.current = false
    }
  }

  useEffect(() => {
    document.title = 'School fees · KoboKit'
    const params = new URLSearchParams(location.search)
    const ref = params.get('reference') || params.get('trxref')
    getMode()
      .then(async (next) => {
        setMode(next)
        if (next === 'demo') {
          setMarket(initialMarket(next))
          setEmail('ada@example.com')
        }
        if (next === 'test' && ref) {
          if (!validReference(ref)) throw Error('Invalid return reference.')
          await check(ref)
        } else setBusy('')
      })
      .catch((err) => {
        setError(message(err))
        setBusy('')
      })
  }, [])

  useEffect(() => {
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted && mode === 'test' && reference && !success)
        void check(reference)
    }
    window.addEventListener('pageshow', restored)
    return () => window.removeEventListener('pageshow', restored)
  }, [reference, mode, success])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!mode || busy || reference) return
    setBusy('Creating order…')
    setError('')
    try {
      const created = await initialize(mode, email, course, scenario, market)
      setReceipt(created)
      setReference(created.reference)
      if (mode === 'test' && created.redirect) {
        setBusy('Opening Paystack…')
        location.assign(created.redirect)
      } else await check(created.reference)
    } catch (err) {
      setError(message(err))
      setBusy('')
    }
  }

  return (
    <div className="school">
      <header>
        <nav className="wrap between">
          <a className="schoolBrand" href={festival}>
            <b>K</b> KoboKit
          </a>
          <a
            className="codeLink"
            href="https://github.com/segunolayioye/kobokit/tree/main/src/school"
            target="_blank"
            rel="noreferrer"
          >
            View React code
          </a>
        </nav>
      </header>
      <main className="wrap">
        <div className="intro flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1>School fees</h1>
            <p>Try a language course checkout with React and TypeScript.</p>
          </div>
          <span className="badge">
            <i />
            {demo
              ? 'Demo mode'
              : mode === 'test'
                ? 'Paystack test mode'
                : 'Connecting'}
          </span>
        </div>
        <div className="demoTools">
          <div className="examples" role="group" aria-label="Checkout examples">
            <a href={festival}>
              Festival tickets <small>Vue</small>
            </a>
            <a href={school} aria-current="page">
              School fees <small>React + TS</small>
            </a>
          </div>
          {demo && (
            <label className="marketPicker">
              Demo market
              <select
                value={market.code}
                disabled={!!busy || !!reference}
                onChange={(event) => {
                  setMarket(selectMarket(event.target.value, 'school'))
                  setError('')
                }}
              >
                {markets.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.country} · {item.currency}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="panels grid gap-6">
          <section className="card">
            <CourseArt french={course === 'fr-a1'} />
            {!reference ? (
              <form onSubmit={submit}>
                <fieldset disabled={!mode || !!busy}>
                  <legend>Choose a course</legend>
                  {courses.map((item) => (
                    <label className="courseRow" key={item.id}>
                      <input
                        type="radio"
                        name="course"
                        value={item.id}
                        checked={course === item.id}
                        onChange={() => setCourse(item.id)}
                      />
                      <span>
                        <b>{item.title}</b>
                        <small>{item.weeks} weeks · Online</small>
                      </span>
                      <b>{money(item.price)}</b>
                    </label>
                  ))}
                  <label className="student">
                    {demo ? 'Sample student email' : 'Student test email'}
                    <input
                      required
                      type="email"
                      autoComplete="off"
                      value={email}
                      maxLength={254}
                      pattern="[^@ ]+@[^@ ]+[.][^@ ]+"
                      placeholder="you@example.com"
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </label>
                  {demo && (
                    <label>
                      Payment scenario
                      <select
                        value={scenario}
                        onChange={(e) =>
                          setScenario(e.target.value as Scenario)
                        }
                      >
                        <option value="success">Successful payment</option>
                        <option value="pending">Pending payment</option>
                        <option value="failed">Failed payment</option>
                      </select>
                    </label>
                  )}
                  <button className="primary" type="submit">
                    {busy ||
                      (demo ? 'Simulate' : 'Pay in test mode') +
                        ' · ' +
                        money(selected.price) +
                        ' →'}
                  </button>
                </fieldset>
              </form>
            ) : (
              <div className="schoolResult" role="status">
                <h2>
                  {busy ||
                    (error
                      ? 'Verification unavailable'
                      : success
                        ? 'Payment successful'
                        : pending
                          ? 'Payment pending'
                          : 'Payment failed')}
                </h2>
                {ready && (
                  <>
                    <p>
                      {selected.title} · {money(receipt.amount)}
                    </p>
                    <p>
                      {success
                        ? demo
                          ? 'This simulated payment does not enrol a student.'
                          : 'The server verified a Paystack test transaction.'
                        : pending
                          ? demo
                            ? 'Check again to simulate confirmation.'
                            : 'Wait for confirmation before starting a new order.'
                          : 'No enrolment was recorded.'}
                    </p>
                  </>
                )}
                <code>{reference}</code>
                {!busy && (pending || error) && (
                  <button className="primary" onClick={() => check(reference)}>
                    Check again
                  </button>
                )}
                {!busy && (
                  <a className="newOrder" href={school}>
                    New checkout
                  </a>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="bad mt-3">
                {error}
              </p>
            )}
            <p className="note text-center">
              Fictional courses. No real payment or enrolment.
            </p>
          </section>
          <aside className="flex flex-col gap-5 min-w-0">
            <section className="card">
              <h2>Fee breakdown</h2>
              {reference && !receipt ? (
                <p className="mt-4">Looking up the order by reference.</p>
              ) : (
                <>
                  <div className="feeRow between">
                    <span>{language(course)} · A1 tuition</span>
                    <b>{money(selected.price)}</b>
                  </div>
                  <div className="feeRow between">
                    <span>Course materials</span>
                    <b>Included</b>
                  </div>
                  <div className="total between">
                    <b>Total</b>
                    <strong>{money(selected.price)}</strong>
                  </div>
                  <p className="explain">
                    {demo
                      ? 'This example simulates server pricing.'
                      : 'The server selects the fee using the course ID.'}{' '}
                    {money(selected.price)} equals{' '}
                    {selected.price.toLocaleString('en')} {market.subunit}.
                  </p>
                </>
              )}
            </section>
            <section className="console grow">
              <div className="tabs between">
                <b>{reference ? 'Verification' : 'Checkout request'}</b>
                <span>JSON</span>
              </div>
              <div className="body">
                <div className="endpoint">
                  <b>POST</b> /api/{reference ? 'verify' : 'checkout'}
                </div>
                <pre>
                  {JSON.stringify(
                    ready
                      ? receipt
                      : reference
                        ? { reference, example: 'school' }
                        : {
                            course,
                            quantity: 1,
                            email: email.trim(),
                            ...(demo ? { scenario, market: market.code } : {}),
                          },
                    null,
                    2,
                  )}
                </pre>
                {ready && (
                  <button
                    className="copyReceipt"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          JSON.stringify(receipt, null, 2),
                        )
                        setCopied(true)
                      } catch {
                        window
                          .getSelection()
                          ?.selectAllChildren(document.querySelector('pre')!)
                      }
                    }}
                  >
                    {copied ? 'Copied' : 'Copy result'}
                  </button>
                )}
              </div>
            </section>
          </aside>
        </div>
        <footer className="between">
          <span>KoboKit · v0.3.0</span>
          <a
            href="https://paystack.com/docs/payments/test-payments/"
            target="_blank"
            rel="noreferrer"
          >
            Paystack test details
          </a>
        </footer>
      </main>
    </div>
  )
}
createRoot(document.getElementById('app')!).render(<School />)
