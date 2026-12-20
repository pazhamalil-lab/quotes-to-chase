import { formatMinor } from '../lib/money'
import { lastContactLabel } from '../lib/age'
import { StageBadge } from './StageBadge'
import type { BoardRow, EventKind } from '../lib/types'

type Props = {
  row: BoardRow
  onChase: (row: BoardRow, channel: 'call' | 'email') => void
  onClose: (row: BoardRow, kind: Extract<EventKind, 'yes' | 'lost'>) => void
  onAddAmount: (row: BoardRow) => void
}

export function QuoteRow({ row, onChase, onClose, onAddAmount }: Props) {
  const old = row.days_since_sent >= 10
  return (
    <article className={`quote-row${old ? ' is-hot' : ''}${row.needs_details ? ' is-flagged' : ''}`}>
      <div className="quote-main">
        <h3 className="client-name">{row.client_name}</h3>
        <div className="route">
          <span>{row.origin}</span>
          <span aria-hidden="true">→</span>
          <span>{row.destination}</span>
          {row.mode ? <span className="mode">{row.mode}</span> : null}
        </div>
        <div className="contact-since">
          {lastContactLabel(row.last_contact_at ? row.days_since_contact : null)}
        </div>
      </div>

      <div className="amount-block">
        {row.amount_minor === null ? (
          <>
            <button className="btn btn-quiet" type="button" onClick={() => onAddAmount(row)}>
              Add amount
            </button>
            <div className="amount-label" style={{ color: 'var(--orange-deep)' }}>Amount missing</div>
          </>
        ) : (
          <>
            <div className="amount">{formatMinor(row.amount_minor, row.currency)}</div>
            <div className="amount-label">Quoted value</div>
          </>
        )}
      </div>

      <div className={`age${old ? ' is-hot' : ''}`}>
        <div className="age-value">{row.days_since_sent}</div>
        <div className="age-label">{row.days_since_sent === 1 ? 'Day old' : 'Days old'}</div>
      </div>

      <div className="stage-block">
        <StageBadge stage={row.stage_key} label={row.stage_label} />
      </div>

      <div className="row-actions">
        <button
          className="btn btn-primary"
          type="button"
          onClick={() => onChase(row, 'call')}
          aria-label={`Log a call to ${row.client_name}`}
        >
          Call
        </button>
        <button
          className="btn btn-quiet"
          type="button"
          onClick={() => onChase(row, 'email')}
          aria-label={`Log an email to ${row.client_name}`}
        >
          Email
        </button>
        <button
          className="btn btn-ink"
          type="button"
          onClick={() => onClose(row, 'yes')}
          aria-label={`Mark ${row.client_name} as won`}
        >
          Yes
        </button>
        <button
          className="btn btn-danger"
          type="button"
          onClick={() => onClose(row, 'lost')}
          aria-label={`Mark ${row.client_name} as lost`}
        >
          Lost
        </button>
      </div>
    </article>
  )
}
