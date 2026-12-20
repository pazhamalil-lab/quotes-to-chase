import { useEffect, useState, type FormEvent } from 'react'
import { Modal } from './Modal'
import { parseAmountToMinor } from '../lib/money'

export type NewQuote = {
  client_name: string
  client_contact: string
  origin: string
  destination: string
  mode: string
  amount_minor: number
  sent_at: string
}

type Props = {
  open: boolean
  busy: boolean
  serverError: string | null
  onClose: () => void
  onSubmit: (quote: NewQuote) => void
}

function localDateTimeValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function AddQuoteDialog({ open, busy, serverError, onClose, onSubmit }: Props) {
  const [client, setClient] = useState('')
  const [contact, setContact] = useState('')
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [mode, setMode] = useState('Road')
  const [amount, setAmount] = useState('')
  const [sentAt, setSentAt] = useState(localDateTimeValue(new Date()))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setClient('')
    setContact('')
    setOrigin('')
    setDestination('')
    setMode('Road')
    setAmount('')
    setSentAt(localDateTimeValue(new Date()))
    setError(null)
  }, [open])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!client.trim()) return setError('Client name is required.')
    if (!origin.trim()) return setError('Origin is required.')
    if (!destination.trim()) return setError('Destination is required.')
    const minor = parseAmountToMinor(amount)
    if (minor === null) return setError('Enter the quoted amount in dollars, greater than zero.')
    if (!sentAt) return setError('The send date and time are required.')
    const when = new Date(sentAt)
    if (Number.isNaN(when.getTime())) return setError('That send date is not valid.')
    if (when.getTime() > Date.now() + 5 * 60 * 1000) return setError('The send date cannot be in the future.')

    setError(null)
    onSubmit({
      client_name: client.trim(),
      client_contact: contact.trim(),
      origin: origin.trim(),
      destination: destination.trim(),
      mode,
      amount_minor: minor,
      sent_at: when.toISOString(),
    })
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => { if (!next) onClose() }}
      title="Add a quote"
      sub="Fallback capture for the pilot. In production a quote arrives by email at the moment it is sent."
    >
      <form onSubmit={submit} noValidate>
        {error || serverError ? <div className="form-error" role="alert">{error ?? serverError}</div> : null}
        <label className="field">
          <span className="field-label">Client</span>
          <input className="input" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Pacific Fresh Produce" autoFocus />
        </label>
        <label className="field">
          <span className="field-label">Contact (optional)</span>
          <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Accounts payable" />
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <label className="field">
            <span className="field-label">Origin</span>
            <input className="input" value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Sydney NSW" />
          </label>
          <label className="field">
            <span className="field-label">Destination</span>
            <input className="input" value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Melbourne VIC" />
          </label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <label className="field">
            <span className="field-label">Mode</span>
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option>Road</option>
              <option>Sea</option>
              <option>Rail</option>
              <option>Air</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">Quoted value (AUD)</span>
            <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="4850" />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Sent at</span>
          <input className="input" type="datetime-local" value={sentAt} onChange={(e) => setSentAt(e.target.value)} />
          <span className="input-hint">The true send time. The age of the quote and the ten-day band come from this.</span>
        </label>
        <div className="dialog-actions">
          <button className="btn btn-ghost" type="button" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? 'Adding…' : 'Add to the board'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
