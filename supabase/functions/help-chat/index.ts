import { FAQ } from './faq.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
}

type ChatState = 'idle' | 'ask_name' | 'ask_email'

const ANSWERS = new Map(FAQ.map((item) => [item.id, item.a]))
const answer = (id: number) => ANSWERS.get(id) ?? ''

const WELCOME =
  "Hi, I'm the Freight Desk Works help assistant. Ask me about what we build, setup, pricing, timing, or how the quote follow-up works."

const FALLBACK =
  "That's a good question, but I don't want to guess on that one. I'll have the owner get back to you personally within one business day. Could I start with your name?"

function pricingAnswer(): string {
  return [
    'Setup is $1,000, then $400 a month.',
    `The $1,000 setup includes: ${answer(3)}`,
    `The $400 a month covers: ${answer(4)}`,
    'One other cost: your n8n workspace and any AI usage are paid to those providers directly, at cost. For most small offices that is around US$25 to US$40 a month. We never mark it up.',
    answer(18),
  ].join('\n\n')
}

function timingAnswer(): string {
  return [
    answer(6),
    'After you pay the setup, you get a kickoff call within 2 business days, and you are live before the second invoice.',
  ].join('\n\n')
}

function aboutAnswer(): string {
  return 'We are Freight Desk Works. A small team of three, and we only work with small freight forwarding offices. We build small n8n workflows and simple web pages that do three jobs: sort every new enquiry the moment it arrives, keep every quote still waiting on an answer on one list you can see, and send one weekly freight update to your regular clients. We work Australia-wide, remotely.'
}

function freeCallAnswer(): string {
  return 'The first call is free: a 20-minute call to look at how enquiries reach you now and tell you honestly whether this will help. Call +61 2 8000 4127 or email hello@freightdeskworks.com.au with "quote follow-up" in the subject.'
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const STOP = new Set(
  'a an the is are was were am be been being do does did done can could would should will shall i im me my mine you your yours we our us they them their he she it its this that these those to of and or but for in on at by with about from as if then than so not no yes please tell know want need have has had get got there here what how when where who why which also just really much many some any more most other others'.split(
    ' ',
  ),
)

const SYNONYMS: Record<string, string[]> = {
  price: ['cost', 'pricing', 'fee', 'charge', 'pay', 'payment'],
  pricing: ['cost', 'price', 'fee', 'charge'],
  cost: ['price', 'pricing', 'fee', 'charge', 'pay'],
  costs: ['price', 'pricing', 'fee', 'charge'],
  fee: ['cost', 'price', 'charge'],
  fees: ['cost', 'price', 'charge'],
  charge: ['cost', 'price', 'fee'],
  charges: ['cost', 'price', 'fee'],
  setup: ['set', 'onboard', 'start', 'install'],
  set: ['setup', 'install'],
  time: ['long', 'weeks', 'week', 'days', 'duration', 'timeline', 'soon'],
  long: ['time', 'weeks', 'duration', 'timeline'],
  weeks: ['week', 'time', 'duration'],
  days: ['day', 'time', 'duration'],
  start: ['begin', 'started', 'kickoff'],
  started: ['start', 'begin', 'kickoff'],
  begin: ['start', 'started'],
  quote: ['quotes', 'followup', 'chase', 'nudge'],
  quotes: ['quote', 'followup', 'chase', 'nudge'],
  followup: ['quote', 'chase', 'nudge'],
  cheaper: ['cost', 'price', 'discount'],
  refund: ['refunds', 'money', 'back'],
  refunds: ['refund', 'money', 'back'],
  email: ['emails', 'inbox'],
  emails: ['email', 'inbox'],
  phone: ['call', 'calls'],
  calls: ['call', 'phone'],
  contract: ['lockin', 'term', 'cancel', 'notice'],
  cancel: ['contract', 'notice', 'lockin'],
  team: ['people', 'office', 'offices'],
  office: ['offices', 'team'],
  offices: ['office', 'team'],
  small: ['size', 'fit'],
  where: ['area', 'location', 'australia'],
  workflows: ['workflow', 'automation'],
  workflow: ['workflows', 'automation'],
}

function stem(word: string): string {
  if (word.length <= 3) return word
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y'
  if (word.endsWith('ing')) return word.slice(0, -3)
  if (word.endsWith('ed')) return word.slice(0, -2)
  if (word.endsWith('es')) return word.slice(0, -2)
  if (word.endsWith('s')) return word.slice(0, -1)
  return word
}

function expand(text: string): Set<string> {
  const out = new Set<string>()
  for (const raw of normalize(text).split(' ')) {
    if (!raw || STOP.has(raw)) continue
    const base = stem(raw)
    if (STOP.has(base)) continue
    out.add(base)
    for (const synonym of SYNONYMS[raw] ?? SYNONYMS[base] ?? []) {
      const token = stem(synonym)
      if (!STOP.has(token)) out.add(token)
    }
  }
  return out
}

function searchFaq(message: string): number | null {
  const query = expand(message)
  if (query.size === 0) return null
  let bestId: number | null = null
  let bestScore = 0
  for (const entry of FAQ) {
    const qTokens = expand(entry.q)
    const aTokens = expand(entry.a)
    let score = 0
    for (const token of query) {
      if (qTokens.has(token)) score += 4
      else if (aTokens.has(token)) score += 1
    }
    if (score > bestScore) {
      bestScore = score
      bestId = entry.id
    }
  }
  return bestScore >= 4 ? bestId : null
}

type Intent = { re: RegExp; reply: () => string }

const INTENTS: Intent[] = [
  {
    re: /\b(are you (a )?(human|real|bot|robot)|is this a bot|who am i talking to|are you ai|is this ai)\b/,
    reply: () =>
      "I'm the Freight Desk Works help assistant. I answer from our FAQ. If I can't help with something, I'll take your name and email so the team can follow up.",
  },
  {
    re: /^(hi|hello|hey|howdy|good (morning|afternoon|evening))(\s+(there|team|freight desk works))?$/,
    reply: () => WELCOME,
  },
  {
    re: /^(thanks|thank you|cheers|thanks a lot|thank you very much)(\s+(for your help|for that))?$/,
    reply: () => "You're welcome. If you have another question about Freight Desk Works, ask away.",
  },
  {
    re: /\b(who are you|what is freight desk works|about you|about freight desk works|tell me about (your company|your business|you)|how big is your team|how many people (are you|work there|on your team))\b/,
    reply: aboutAnswer,
  },
  {
    re: /\b(other|extra|hidden|additional|third party|thirdparty)\b.*\b(cost|costs|fee|fees|charge|charges)\b|\b(n8n|ai)\b.*\b(cost|costs|usage|bill|fee|fees)\b|\bprovider(s)?\b.*\b(cost|charge|fee)\b/,
    reply: () => answer(5),
  },
  {
    re: /\b(how much time|my time|time commitment|how many hours|hours? (do|will) (you|i)|two hours|spend time|time.*need)\b/,
    reply: () => answer(6),
  },
  {
    re: /\b(400|four hundred)\b.*\b(cover|covers|include|includes|included|for)\b|\bwhat does the 400\b/,
    reply: () => answer(4),
  },
  {
    re: /\b(1000|1 000|one thousand|setup)\b.*\b(include|includes|included|covered|cover|get)\b|\bwhat do i get for\b/,
    reply: () => answer(3),
  },
  {
    re: /\b(change|changes|new field|new wording|new workflow|new workflows|modify|customi[sz]e|custom work|custom workflow|custom build|after its built|after it is built|tweak)\b/,
    reply: () => answer(17),
  },
  {
    re: /\b(after (i )?pay|after paying|once (i )?pay|what happens (after|next)|paid|second invoice)\b/,
    reply: () => answer(16),
  },
  {
    re: /\b(what do you need|need from me|what.*(access|mailbox|provide)|access to|what.*need to start|what data|data do you need)\b/,
    reply: () => answer(7),
  },
  {
    re: /\b(quote|follow up|followup|chase|waiting|nudge|red flag|gone quiet|quiet)\b/,
    reply: () => answer(10),
  },
  {
    re: /\b(email|message|send)\b.*\b(customers?|clients?)\b.*\b(without|see|approval|automatic|auto|automatically)\b|\bwithout me seeing\b|\bauto(matic|matically)? send\b/,
    reply: () => answer(11),
  },
  {
    re: /\b(email.*website|website.*email|phone calls?|missed calls?|after hours|enquir|inquir|channels?|phone.*(enquir|lead))\b/,
    reply: () => answer(9),
  },
  {
    re: /\b(tools?|connect|integration|integrate|gmail|outlook|microsoft 365|spreadsheets?|slack|teams|api|quoting tools?|quoting software|freight software|xero|myob|zapier|salesforce)\b/,
    reply: () => answer(8),
  },
  {
    re: /\b(weekly|regular clients|newsletter|freight update|template)\b/,
    reply: () => answer(13),
  },
  {
    re: /\b(too small|how small|how big|big offices?|large offices?|small offices?|team size|how many people|2 to 20|15 quotes|quotes a month|fit)\b/,
    reply: () => answer(14),
  },
  {
    re: /\b(area|where.*(based|are you|serve)|australia|sydney|remote|location|time zone|serve my|do you work in|work in)\b/,
    reply: () => answer(15),
  },
  {
    re: /\b(own|owns|ownership|who owns|data|leave|keep|mine|client list|hold my)\b/,
    reply: () => answer(12),
  },
  {
    re: /\b(contract|lock in|lockin|minimum term|term|cancel|notice|month to month|tied in)\b/,
    reply: () => answer(18),
  },
  {
    re: /\b(break|breaks|broken|down|support|stuck|not working|reply|reply time|response time|support hours|how fast|how long.*(reply|respond|support))\b/,
    reply: () => answer(19),
  },
  {
    re: /\b(code|coding|technical|know n8n|learn n8n|training|need to know|learn|no new software|install|software|hard to use|difficult|easy to use)\b/,
    reply: () => answer(2),
  },
  {
    re: /\b(free call|first call|20 minute call|20 minute|is the first call free|charge for the call)\b/,
    reply: freeCallAnswer,
  },
  {
    re: /\b(how long|how many weeks|how many days|when.*(live|start|begin|ready)|timeline|duration|how soon|kickoff)\b/,
    reply: timingAnswer,
  },
  {
    re: /\b(price|pricing|cost|costs|fee|fees|charge|charges|how much|monthly|per month|a month|dollars?|1000|400|pay|payment|invoice)\b/,
    reply: pricingAnswer,
  },
  {
    re: /\b(what.*(build|do|make|offer|deliver|services?)|how does it work|how do you work|how do you help|what is this)\b/,
    reply: () => answer(1),
  },
  {
    re: /\b(get started|start|begin|next step|book|contact|call|email|phone|reach|get in touch|talk to|speak to)\b/,
    reply: () => answer(20),
  },
]

function matchIntent(message: string): string | null {
  const text = normalize(message)
  for (const intent of INTENTS) {
    if (intent.re.test(text)) return intent.reply()
  }
  return null
}

function cleanName(value: string): string {
  return value
    .replace(/^(my name is|i am|im|this is)\s+/i, '')
    .replace(/[.!]+$/g, '')
    .trim()
    .slice(0, 80)
}

function extractEmail(value: string): string | null {
  const match = value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)
  return match ? match[0].toLowerCase() : null
}

async function saveLead(input: {
  session_id: string
  name: string
  email: string
  question: string
}): Promise<boolean> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/chat_leads`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'content-type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      session_id: input.session_id,
      name: input.name,
      email: input.email,
      question: input.question,
      source: 'help-chat',
    }),
  })
  return response.ok
}

function reply(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: HEADERS })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS })
  if (req.method !== 'POST') return reply({ error: 'method not allowed' }, 405)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'body must be JSON' }, 400)
  }

  const message = typeof body.message === 'string' ? body.message.trim() : ''
  const state: ChatState =
    body.state === 'ask_name' || body.state === 'ask_email' ? body.state : 'idle'
  const sessionId =
    typeof body.session_id === 'string' && body.session_id.trim()
      ? body.session_id.trim().slice(0, 80)
      : 'anonymous'
  const lead = (body.lead ?? {}) as Record<string, unknown>
  const leadQuestion = typeof lead.question === 'string' ? lead.question.trim().slice(0, 1000) : ''
  const leadName = typeof lead.name === 'string' ? lead.name.trim().slice(0, 80) : ''

  if (!message) return reply({ error: 'message is required' }, 422)
  if (message.length > 1000) return reply({ error: 'message is too long' }, 413)

  if (state === 'ask_name') {
    const name = cleanName(message)
    if (!name || message.includes('?') || name.split(/\s+/).length > 6) {
      return reply({
        reply: "Sorry — I didn't catch your name. What should I call you?",
        state: 'ask_name',
      })
    }
    return reply({
      reply: `Thanks, ${name}. What's the best email address for you?`,
      state: 'ask_email',
    })
  }

  if (state === 'ask_email') {
    const email = extractEmail(message)
    if (!email) {
      return reply({
        reply: "That doesn't look like an email address. Could you send it again, for example name@company.com.au?",
        state: 'ask_email',
      })
    }
    const name = cleanName(leadName)
    if (!name || !leadQuestion) {
      return reply({ reply: FALLBACK, state: 'ask_name' })
    }
    const saved = await saveLead({
      session_id: sessionId,
      name,
      email,
      question: leadQuestion,
    })
    if (!saved) {
      return reply({
        reply:
          "I couldn't save that just now. Please email hello@freightdeskworks.com.au or call +61 2 8000 4127 and we'll pick it up.",
        state: 'idle',
      })
    }
    return reply({
      reply: `Thanks, ${name}. I've saved your question for the Freight Desk Works team — the owner will get back to you within one business day.`,
      state: 'idle',
    })
  }

  const intentReply = matchIntent(message)
  if (intentReply) return reply({ reply: intentReply, state: 'idle' })

  const faqId = searchFaq(message)
  if (faqId) return reply({ reply: answer(faqId), state: 'idle' })

  return reply({ reply: FALLBACK, state: 'ask_name' })
})
