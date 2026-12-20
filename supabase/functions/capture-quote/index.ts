const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function clean(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length ? trimmed : null
}

function readField(text: string, labels: string[]): string | null {
  for (const label of labels) {
    const match = text.match(new RegExp('^\\s*' + label + '\\s*:\\s*(.+)$', 'im'))
    if (match) return match[1].trim()
  }
  return null
}

function amountToMinor(raw: string | null): number | null {
  if (!raw) return null
  const cleaned = raw.replace(/[^0-9.,]/g, '').replace(/,/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value <= 0) return null
  return Math.round(value * 100)
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const token = req.headers.get('x-capture-token') ?? ''
  if (!token) return json({ error: 'missing capture token' }, 401)

  let payload: Record<string, unknown>
  try {
    payload = await req.json()
  } catch {
    return json({ error: 'body must be JSON' }, 400)
  }

  const to = clean(payload.to)
  const providerMessageId = clean(payload.provider_message_id)
  if (!to || !providerMessageId) {
    return json({ error: 'to and provider_message_id are required' }, 422)
  }

  const hash = await sha256Hex(token)
  const lookup = new URLSearchParams({
    capture_address: `eq.${to}`,
    capture_token_hash: `eq.${hash}`,
    select: 'id',
  })
  const officeRes = await fetch(`${SUPABASE_URL}/rest/v1/offices?${lookup.toString()}`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  })
  if (!officeRes.ok) return json({ error: 'office lookup failed' }, 502)
  const offices = await officeRes.json()
  if (!Array.isArray(offices) || offices.length !== 1) {
    return json({ error: 'capture address or token is not valid' }, 401)
  }

  const text = typeof payload.text === 'string' ? payload.text : ''
  const routeRaw = readField(text, ['Route', 'Lane'])
  const routeParts = routeRaw
    ? routeRaw.split(/\s*(?:→|->|—|–| to )\s*/i).filter((part) => part.trim().length)
    : []
  const amountRaw = readField(text, ['Amount', 'Total', 'Quoted value', 'Rate'])
  const clientName = readField(text, ['Client', 'Customer', 'Account'])
  const origin = routeParts.length >= 2 ? routeParts[0].trim() : null
  const destination = routeParts.length >= 2 ? routeParts.slice(1).join(' ').trim() : null
  const currency = (amountRaw?.match(/\b(AUD|NZD|USD|GBP|EUR)\b/i)?.[1] ?? 'AUD').toUpperCase()

  const dateRaw = clean(payload.date) ?? readField(text, ['Date', 'Sent'])
  const parsedDate = dateRaw ? new Date(dateRaw) : null
  const sentAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null

  const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/capture_quote`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      p_office_id: offices[0].id,
      p_provider_message_id: providerMessageId,
      p_from_address: clean(payload.from),
      p_subject: clean(payload.subject),
      p_raw_text: text,
      p_sent_at: sentAt,
      p_client_name: clientName,
      p_origin: origin,
      p_destination: destination,
      p_amount_minor: amountToMinor(amountRaw),
      p_currency: currency,
      p_needs_details: !sentAt,
      p_error: !sentAt ? 'send date could not be read' : null,
    }),
  })

  if (!rpcRes.ok) {
    const detail = await rpcRes.text()
    return json({ error: 'capture write failed', detail }, 500)
  }

  return json(await rpcRes.json())
})
