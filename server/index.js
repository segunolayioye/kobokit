import { DatabaseSync } from 'node:sqlite'
import { createApp } from './app.js'
import { config } from './paystack.js'

const sandbox = process.argv.includes('--sandbox')
const settings = config(
  sandbox ? { ...process.env, MODE: 'test' } : process.env,
)
const db = new DatabaseSync('orders.sqlite')
createApp(settings, db).listen(settings.port, '127.0.0.1', () => {
  console.log('KoboKit · ' + settings.mode + ' · ' + settings.origin)
  console.log('React school fees · ' + settings.origin + '/school')
})
