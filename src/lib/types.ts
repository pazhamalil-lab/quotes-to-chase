export type StageKey = 'waiting' | 'chasing' | 'won' | 'lost'

export type BoardRow = {
  id: string
  office_id: string
  client_name: string
  client_contact: string | null
  origin: string
  destination: string
  mode: string | null
  amount_minor: number | null
  currency: string
  sent_at: string
  last_contact_at: string | null
  stage_key: StageKey
  stage_label: string
  counts_as_waiting: boolean
  days_since_sent: number
  days_since_contact: number
  needs_details: boolean
  created_at: string
  updated_at: string
}

export type Totals = {
  office_id: string
  total_minor: number
  unpriced_count: number
  waiting_count: number
}

export type Profile = {
  id: string
  full_name: string
  role: string
  office_id: string
  offices: { name: string; timezone: string } | null
}

export type EventKind = 'call' | 'email' | 'yes' | 'lost'

export type RpcResult = {
  quote_id: string
  stage_key?: StageKey
  total_minor: number
  unpriced_count: number
  waiting_count: number
}
