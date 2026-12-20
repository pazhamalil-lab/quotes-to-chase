import { readFileSync } from 'node:fs'
import https from 'node:https'

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const index = line.indexOf('=')
      return [line.slice(0, index), line.slice(index + 1)]
    }),
)

const host = new URL(env.VITE_SUPABASE_URL).hostname
const path = '/functions/v1/help-chat'
const key = env.VITE_SUPABASE_ANON_KEY
const ip = process.env.SUPABASE_IP ?? '172.64.149.246'
const session = `verify-${Date.now()}`

function call(method, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : undefined
    const request = https.request(
      {
        host,
        path,
        method,
        family: 4,
        autoSelectFamily: false,
        lookup: (_hostname, _options, callback) => callback(null, ip, 4),
        headers: {
          host,
          'content-type': 'application/json',
          apikey: key,
          ...(payload ? { 'content-length': Buffer.byteLength(payload) } : {}),
        },
      },
      (response) => {
        let text = ''
        response.on('data', (chunk) => (text += chunk))
        response.on('end', () => {
          let data = {}
          try {
            data = JSON.parse(text)
          } catch {
            data = { raw: text.slice(0, 200) }
          }
          resolve({ status: response.statusCode, data })
        })
      },
    )
    request.on('error', reject)
    if (payload) request.write(payload)
    request.end()
  })
}

async function chat(label, body) {
  const { status, data } = await call('POST', body)
  console.log(`${label}: HTTP ${status} state=${data.state ?? '-'} reply=${JSON.stringify((data.reply ?? data.error ?? '').slice(0, 220))}`)
  return data
}

await chat('greeting', { session_id: session, message: 'Hello' })
await chat('pricing', { session_id: session, message: 'How much does setup cost?' })
await chat('timing', { session_id: session, message: 'How long does setup take?' })
await chat('follow-up', { session_id: session, message: 'How does the quote follow-up work?' })
await chat('phone number', { session_id: session, message: "What's your phone number?" })
await chat('free call cost', { session_id: session, message: 'How much is the free call?' })
await chat('refund', { session_id: session, message: 'Do you offer a refund?' })

const question = 'Do you offer a refund?'
await chat('name', { session_id: session, message: 'Test Lead', state: 'ask_name', lead: { question } })
await chat('bad email', { session_id: session, message: 'not-an-email', state: 'ask_email', lead: { question, name: 'Test Lead' } })
await chat('good email', { session_id: session, message: 'test.lead@example.com', state: 'ask_email', lead: { question, name: 'Test Lead' } })

const empty = await call('POST', { session_id: session, message: '   ' })
console.log(`empty message: HTTP ${empty.status} ${JSON.stringify(empty.data)}`)
const long = await call('POST', { session_id: session, message: 'x'.repeat(1001) })
console.log(`long message: HTTP ${long.status} ${JSON.stringify(long.data)}`)
const get = await call('GET')
console.log(`GET: HTTP ${get.status} ${JSON.stringify(get.data)}`)
