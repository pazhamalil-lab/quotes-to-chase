import { createClient } from '@supabase/supabase-js'
import { readFileSync, writeFileSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const index = line.indexOf('=')
      return [line.slice(0, index), line.slice(index + 1)]
    }),
)
const url = env.VITE_SUPABASE_URL
const key = env.VITE_SUPABASE_ANON_KEY
if (!url || !key) throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are required')

const accounts = [
  'coordinator@harbourlinefreight.com',
  'coordinator@kestrelcargo.com',
  'coordinator@nullarborfreight.com',
]

const tables = ['offices', 'profiles', 'quote_stages', 'quotes', 'quote_events', 'capture_messages']
const merged = Object.fromEntries(tables.map((table) => [table, new Map()]))

for (const email of accounts) {
  const client = createClient(url, key, { auth: { persistSession: false } })
  const { error: signInError } = await client.auth.signInWithPassword({ email, password: 'ChaseDemo2026!' })
  if (signInError) throw signInError
  for (const table of tables) {
    const { data, error } = await client.from(table).select('*')
    if (error) throw new Error(`${table} for ${email}: ${error.message}`)
    for (const row of data) merged[table].set(table === 'quote_stages' ? row.key : row.id, row)
  }
}

const backup = {
  exported_at: new Date().toISOString(),
  source: 'Supabase project cenrvdnhfmvcuzeaikqf, read as each owner through RLS',
  note: 'Logical data export. Auth password hashes are not included; recreate demo users from the seed migration or invite them again.',
  counts: Object.fromEntries(Object.entries(merged).map(([table, rows]) => [table, rows.size])),
  data: Object.fromEntries(Object.entries(merged).map(([table, rows]) => [table, Array.from(rows.values())])),
}

const path = 'evidence/backup-2026-10-26.json'
writeFileSync(path, JSON.stringify(backup, null, 2))
console.log('wrote', path)
console.log('counts', JSON.stringify(backup.counts))
const quoteTotal = backup.data.quotes
  .filter((quote) => quote.stage_key === 'waiting' || quote.stage_key === 'chasing')
  .reduce((sum, quote) => sum + (quote.amount_minor ?? 0), 0)
console.log('open priced total in export', quoteTotal)
