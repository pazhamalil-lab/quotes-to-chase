import { useEffect, useState, type FormEvent } from 'react'
import { Modal } from './Modal'
import { formatMinor, parseAmountToMinor } from '../lib/money'
import type { BoardRow, EventKind } from '../lib/types'

type ChaseProps = {
  quote: BoardRow | null
  channel: 'call' | 'email'
  busy: boolean
  onClose: () => void
  onSubmit: (note: string) => void
}

export function ChaseDialog({ quote, channel, busy, onClose, onSubmit }: ChaseProps) {
  const [note, setNote] = useState('')

  useEffect(() => {
    if (quote) setNote('')
  }, [quote, channel])

  const verb = channel === 'call' ? 'call' : 'email'

  return (
    <Modal
      open={quote !== null}
      onOpenChange={(open) => { if (!open) onClose() }}
      title={`Log a ${verb}`}
      sub={quote ? `${quote.client_name} · ${quote.origin} → ${quote.destination}` : undefined}
    >
      {quote ? (
        <form onSubmit={(event: FormEvent) => { event.preventDefault(); onSubmit(note.trim()) }}>
          <label className="field">
            <span className="field-label">What was said? (optional)</span>
            <textarea
              className="input"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Left a voicemail with their transport manager."
              autoFocus
            />
            <span className="input-hint">The quote stays waiting and in the total. This only records the chase.</span>
          </label>
          <div className="dialog-actions">
            <button className="btn btn-ghost" type="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="btn btn-ink" type="submit" disabled={busy}>
              {busy ? 'Logging…' : `Log ${verb}`}
            </button>
          </div>
        </form>
      ) : null}
    </Modal>
  )
}

type CloseProps = {
  quote: BoardRow | null
  kind: Extract<EventKind, 'yes' | 'lost'>
  busy: boolean
  onClose: () => void
  onConfirm: () => void
}

export function CloseDialog({ quote, kind, busy, onClose, onConfirm }: CloseProps) {
  const won = kind === 'yes'
  return (
    <Modal
      open={quote !== null}
      onOpenChange={(open) => { if (!open) onClose() }}
      title={won ? 'Mark this quote won?' : 'Mark this quote lost?'}
      sub={won
        ? 'Only do this after the client has actually said yes. Its amount leaves the total immediately.'
        : 'Only do this on a clear no or a lost job. Its amount leaves the total immediately.'}
    >
      {quote ? (
        <>
          <div className="dialog-summary">
            <strong>{quote.client_name}</strong>
            <span>{quote.origin} → {quote.destination}</span>
            <span>{quote.amount_minor === null ? 'No amount on this quote' : `${formatMinor(quote.amount_minor, quote.currency)} quoted`}</span>
          </div>
          <div className="dialog-actions">
            <button className="btn btn-ghost" type="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button
              className={won ? 'btn btn-primary' : 'btn btn-ink'}
              type="button"
              onClick={onConfirm}
              disabled={busy}
            >
              {busy ? 'Saving…' : won ? 'Yes, it is won' : 'Yes, mark it lost'}
            </button>
          </div>
        </>
      ) : null}
    </Modal>
  )
}

type AmountProps = {
  quote: BoardRow | null
  busy: boolean
  serverError: string | null
  onClose: () => void
  onSubmit: (minor: number) => void
}

export function AmountDialog({ quote, busy, serverError, onClose, onSubmit }: AmountProps) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (quote) {
      setValue('')
      setError(null)
    }
  }, [quote])

  function submit(event: FormEvent) {
    event.preventDefault()
    const minor = parseAmountToMinor(value)
    if (minor === null) {
      setError('Enter a dollar amount greater than zero, for example 4850 or 4850.50.')
      return
    }
    setError(null)
    onSubmit(minor)
  }

  return (
    <Modal
      open={quote !== null}
      onOpenChange={(open) => { if (!open) onClose() }}
      title="Add the missing amount"
      sub={quote ? `${quote.client_name} · ${quote.origin} → ${quote.destination}` : undefined}
    >
      {quote ? (
        <form onSubmit={submit} noValidate>
          {error || serverError ? <div className="form-error" role="alert">{error ?? serverError}</div> : null}
          <label className="field">
            <span className="field-label">Quoted value (AUD)</span>
            <input
              className="input"
              inputMode="decimal"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="4850"
              autoFocus
            />
            <span className="input-hint">Adding it moves the quote into the waiting total immediately.</span>
          </label>
          <div className="dialog-actions">
            <button className="btn btn-ghost" type="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Add to total'}
            </button>
          </div>
        </form>
      ) : null}
    </Modal>
  )
}
