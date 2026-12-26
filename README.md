# KoboKit

Try checkout in Nigeria, Ghana, Kenya and South Africa with Vue 3 or React and TypeScript. Explore how the UI handles a failed or pending payment, then inspect the request and receipt. Both examples share a Node.js server with Express and SQLite when you run them locally.

## Try it in your browser

| Demo | Try this | Expected result |
| --- | --- | --- |
| [Festival tickets · Vue](https://segunolayioye.github.io/kobokit/) | Add a second ticket and select **Simulate payment**. | The receipt shows ₦15,000. The response shows `1500000` kobo and `NGN`. |
| [School fees · React and TypeScript](https://segunolayioye.github.io/kobokit/?example=school) | Keep French selected, choose **Pending payment**, simulate it and select **Check again**. | The same ₦80,000 order changes from pending to successful. |

Both public demos run entirely in the browser. Use the sample email provided. The simulator needs no installation or API key and makes no real payment.

## Choose a demo market

Pick **Demo market** before checkout. Each market uses fictional local prices. There is no currency conversion. The selected market stays with you when switching examples. For a fresh order in another currency, choose **New checkout** or **Reset** first.

| Market | Festival pass · Vue | French course · React | Receipt unit |
| --- | --- | --- | --- |
| Nigeria · NGN | [₦7,500](https://segunolayioye.github.io/kobokit/?market=NG) | [₦80,000](https://segunolayioye.github.io/kobokit/?example=school&market=NG) | kobo |
| Ghana · GHS | [GH₵85](https://segunolayioye.github.io/kobokit/?market=GH) | [GH₵850](https://segunolayioye.github.io/kobokit/?example=school&market=GH) | pesewas |
| Kenya · KES | [KSh 950](https://segunolayioye.github.io/kobokit/?market=KE) | [KSh 9,000](https://segunolayioye.github.io/kobokit/?example=school&market=KE) | cents |
| South Africa · ZAR | [R125](https://segunolayioye.github.io/kobokit/?market=ZA) | [R1,250](https://segunolayioye.github.io/kobokit/?example=school&market=ZA) | cents |

**Try Ghana.** Choose two tickets and simulate a pending payment. The total is GH₵170. The JSON response shows `"amount": 17000` and `"currency": "GHS"`. Select **Check again** and compare the references. The same order should succeed without changing the amount.

**Paystack test mode remains NGN only.** The additional currencies work in the browser and local simulators. Test mode ignores the market in the URL and rejects a market field in a checkout request. No live payments are supported.

## Choose a setup

- **Explore both frameworks locally** with the [GitHub version](#try-the-react-and-typescript-example). Open `/` for Vue or `/school` for React.
- **Start a Vue project** with the [npm generator](#create-a-vue-project-with-npm).
- **Trace a payment** from the [UI to the verification server](#follow-a-payment-through-the-code).

**Version guide** — The GitHub source and public demo include all four markets in 0.3.0. The published npm starter at 0.1.0 includes festival tickets only. Paystack test mode is implemented and covered by mock responses. A hosted sandbox transaction is still pending verification.

**Independent MIT-licensed starter. Demo and Paystack test mode only.** No live charges, merchant accounts, ticket issuance or affiliation with Paystack.

## Try the React and TypeScript example

Install [Node.js 24 or newer](https://nodejs.org/) and Git. In a terminal run

```sh
git clone https://github.com/segunolayioye/kobokit.git
cd kobokit
npm ci
npm run dev
```

Open [the local school example](http://localhost:3000/school). Pick French (₦80,000) or Spanish (₦100,000). These are fictional course fees. The server receives a course ID, ignores any browser-supplied price and requires quantity 1. It records the course and amount in kobo. Neither example enrols a student or issues a ticket.

### Verify a Paystack sandbox payment locally

1. Stop the demo with Ctrl+C. Copy `.env.example` to `.env` in the project root. In PowerShell use `Copy-Item .env.example .env`.
2. Put your Paystack **test** secret in `PAYSTACK_SECRET_KEY` in that file only. Keep it off GitHub and out of chat. Leave the webhook settings blank for this callback test.
3. Run `npm run sandbox`. This command forces test mode, refuses live or missing keys and builds both examples. Visit [the school checkout](http://localhost:3000/school). The badge should say **Paystack test mode**. There is no scenario selector in this mode.
4. Choose French and use a test email you control. Complete the hosted checkout using [Paystack test details](https://paystack.com/docs/payments/test-payments/). Do not enter real payment details.
5. On return to `/school`, check for a verified success with course `fr-a1`, amount `8000000` and currency `NGN`. Compare the reference and amount with your Paystack test dashboard. Refresh the callback to confirm that the reference stays the same.
6. Record the result privately. If reporting a bug, include the course, status and step that failed. Remove emails, references, account details, keys and payment data.

The server checks the returned reference, test domain, amount, currency and transaction status. A redirect by itself never marks the order successful. On startup, older databases gain any missing course and currency columns. Existing orders retain their values in NGN. Keep a backup of your local test database before upgrading.

## Create a Vue project with npm

[View KoboKit on npm](https://www.npmjs.com/package/kobokit-paystack-starter)

With Node.js 24 or later, run the generator in the folder where you keep projects. Choose a new directory name.

```sh
npx kobokit-paystack-starter@0.1.0 my-checkout
cd my-checkout
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000) to try the simulator. The generated project is marked private to prevent accidental publication.

## Generate both examples from a local clone

From the root of your cloned repository, run the generator. It creates a private local project and refuses to overwrite existing folders.

```sh
node bin/create.js my-checkout
cd my-checkout
npm install
npm run dev
```

For a ZIP download, use the steps below instead.

## Start in VS Code

Install [Node.js 24 LTS](https://nodejs.org/). Extract the ZIP, open the directory containing this README in VS Code and choose **Terminal → New Terminal**. Run these commands one at a time.

```sh
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000). No keys or .env file are needed. On Windows, if PowerShell blocks npm.ps1, use the Command Prompt terminal profile in VS Code or type `npm.cmd` in place of `npm`. Use Ctrl+C to stop the server. The dev command rebuilds once on startup. Restart it after source changes. For reproducible installs from the source ZIP or Git repository, use `npm ci` instead of `npm install`.

## Your first five minutes in the Nigeria demo

1. Increase the quantity to two. The browser requests two tickets. The server calculates ₦15,000 and records 1500000 kobo.
2. Choose **Successful payment**, then **Simulate payment**. Inspect **Response** for the amount, reference and status. No card is required.
3. Press **New checkout** and choose **Failed payment**. Check that the status stays failed.
4. Try **Pending payment**, then **Check again**. Only the second simulated check succeeds. This retry behaviour is specific to the demo.
5. Change the unit price in `src/catalog.js` and the ticket artwork in `src/Ticket.vue`. Restart the server and confirm the totals. Update price assertions if you change the sample fixture.

## Connect the Vue example to Paystack test mode

1. Stop the server. Copy `.env.example` to `.env` in the project root. In PowerShell run `Copy-Item .env.example .env`.
2. In the new file set `MODE=test` and paste your own **test secret** after `PAYSTACK_SECRET_KEY=`. Keep the key local. Never use a VITE_ variable for secrets. Never share your .env or commit it.
3. Run `npm run dev`. Use the exact configured origin. For local use this is http://localhost:3000. Use a test address you control and the [Paystack test payment details](https://paystack.com/docs/payments/test-payments/) on the hosted checkout.
4. Paystack returns the customer to the configured origin. The server queries Paystack before showing success. If Paystack requires a public callback for your setup, use a controlled HTTPS tunnel to the local port and set APP_ORIGIN to that HTTPS origin without a final slash. Restart and browse through the same origin.
5. Check the reference and amount in your test dashboard. Verify that returning to the same callback does not create a second order.

### Optional webhook

For local callback testing the webhook is optional. To receive events while the customer is away, configure the test dashboard webhook URL to your public HTTPS origin plus `/api/webhook`. The app binds to loopback. Use a tunnel you control and close it after testing.

Use the webhook signing secret in PAYSTACK_WEBHOOK_SECRET for timestamped Paystack-Signature verification. Keep the system clock accurate. For accounts still sending only x-paystack-signature, leave that variable blank and explicitly set LEGACY_WEBHOOK=true. The legacy header has no timestamp. The server accepts one method at a time. Restart after changing settings. With neither setting, webhook delivery is disabled.

## Follow a payment through the code

| File | What to look for |
| --- | --- |
| src/school/School.tsx | React course checkout, retry and test callback |
| src/school/payments.ts | Typed payment adapter and receipt checks |
| src/App.vue | Form, result, retry, callback and request inspector |
| src/api.js | Same-origin fetch calls and the separate standalone simulator |
| src/catalog.js | Market prices in integer subunits and quantity limits |
| server/app.js | Persist orders, match payment fields, update once |
| server/paystack.js | Key validation, hosted redirect and webhook signatures |
| test/checkout.test.js | Network-independent tests with fake provider responses |

| Endpoint | Behaviour |
| --- | --- |
| GET /api/config | Returns mode, default NGN unit price and quantity limit |
| POST /api/checkout | Accepts email, quantity, optional course ID and, in demo mode, a scenario and optional market code. Creates a random reference. Test mode returns a hosted redirect. |
| POST /api/verify | Accepts a reference and optional example (school or festival). Returns the saved amount, currency, quantity and verified status. |
| POST /api/webhook | Authenticates raw JSON and rechecks known successful charges with Paystack. |

Example request in demo mode for Ghana

```json
{"email":"ada@example.com","quantity":2,"scenario":"pending","market":"GH"}
```

The server chooses the price and currency from its own catalogue. Omit the market to default to Nigeria. The test adapter checks the transaction status inside data along with the exact reference, test domain, currency and amount. A conditional SQLite update prevents later callbacks from undoing an accepted success. The order table omits email. In test mode the email goes to Paystack. Treat transaction links and any logs as private.

## Test, preview and package

- `npm run typecheck` checks the React TypeScript source. The build also runs this step.
- `npm test` runs the Node tests without contacting Paystack.
- `npm run preview:offline` creates `offline/index.html`. Open it in a modern browser. It simulates both sides in memory, has no access to the server, and forgets orders on reload.
- `npm pack` creates a local npm archive with a project generator. From a different directory run `npx --package=./kobokit-paystack-starter-0.3.0.tgz create-kobokit my-checkout` using the path to your archive. The generator refuses existing directories. No registry publication is required.

## Boundaries

This is a teaching project. It does not handle real funds, accounts, fulfilment, refunds, disputes, stock or reconciliation. The demo accepts a user-selected outcome. Keep it separate from real services. SQLite saves local test orders in orders.sqlite. Stop the process before deleting that file to clear the data. Do not place the app on a public production server. A real merchant integration needs independent review, customer authorization, durable fulfilment and reconciliation, monitoring, data retention controls and deployment-specific protections.

Read Paystack's [transaction API](https://paystack.com/docs/api/transaction/), [payment verification guide](https://paystack.com/docs/payments/verify-payments/) and [webhook guide](https://paystack.com/docs/payments/webhooks/). See [CONTRIBUTING.md](CONTRIBUTING.md) for local checks and safe bug reporting.
