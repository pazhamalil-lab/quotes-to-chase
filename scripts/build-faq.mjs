import { readFileSync, writeFileSync } from 'node:fs'
const text = readFileSync('faq.txt', 'utf8')
const lines = text.split(/\r?\n/)
const start = lines.findIndex((l) => l.includes('20 QUESTIONS WE GET ASKED'))
const end = lines.findIndex((l) => l.includes('GUESSES I MADE'))
const entries = []
let current = null
for (const line of lines.slice(start + 1, end)) {
  const m = line.match(/^(\d+)\.\s+(.*)$/)
  if (m) {
    current = { id: Number(m[1]), q: m[2].trim(), a: '' }
    entries.push(current)
  } else if (current && line.trim() && !/^=+$/.test(line.trim())) {
    current.a += (current.a ? ' ' : '') + line.trim()
  }
}
console.log('entries', entries.length, 'ids', entries.map((e) => e.id).join(','))
console.log('first', JSON.stringify(entries[0]))
console.log('last', JSON.stringify(entries[entries.length - 1]))
const ts = `export type Faq = { id: number; q: string; a: string }\n\nexport const FAQ: Faq[] = ${JSON.stringify(entries, null, 2)}\n`
writeFileSync('supabase/functions/help-chat/faq.ts', ts, 'utf8')
console.log('wrote faq.ts', ts.length, 'bytes')

