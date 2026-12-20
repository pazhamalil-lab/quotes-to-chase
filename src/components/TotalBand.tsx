import { formatMinor } from '../lib/money'
import type { Totals } from '../lib/types'

type Props = {
  totals: Totals | undefined
  oldCount: number
  loading: boolean
  failed: boolean
}

export function TotalBand({ totals, oldCount, loading, failed }: Props) {
  const waiting = totals?.waiting_count ?? 0
  const unpriced = totals?.unpriced_count ?? 0
  const priced = waiting - unpriced
  const nothingWaiting = !loading && !failed && totals != null && waiting === 0
  const noPriceAtAll = !loading && !failed && totals != null && waiting > 0 && priced === 0
  const partial = unpriced > 0 && priced > 0

  return (
    <section className="total-band" aria-label="Money still waiting">
      <div className="total-inner">
        <div>
          <div className="eyebrow">Money still waiting</div>
          {failed ? (
            <div className="total-figure" style={{ fontSize: 'clamp(2rem, 4.6vw, 3.2rem)', lineHeight: 1.05 }}>
              Board unavailable
            </div>
          ) : loading ? (
            <div className="total-figure" aria-hidden="true">…</div>
          ) : nothingWaiting ? (
            <div className="total-figure" style={{ fontSize: 'clamp(2rem, 4.6vw, 3.2rem)', lineHeight: 1.05 }}>
              Nothing waiting
            </div>
          ) : noPriceAtAll ? (
            <div className="total-figure">—</div>
          ) : (
            <div className="total-figure">
              {formatMinor(totals?.total_minor ?? 0, 'AUD')}
            </div>
          )}

          {failed ? (
            <p className="total-note">
              No total is shown while the rows cannot be read. Retry the board below.
            </p>
          ) : loading ? (
            <p className="total-note">Reading the board…</p>
          ) : nothingWaiting ? (
            <p className="total-note">
              No open quotes right now. Anything sent by this office appears here the moment it goes out.
            </p>
          ) : noPriceAtAll ? (
            <p className="total-note">
              None of the waiting quotes has an amount yet, so there is no honest total to show.
            </p>
          ) : (
            <p className="total-note">
              {waiting} open {waiting === 1 ? 'quote' : 'quotes'} · summed from the Waiting and Chasing rows below.
            </p>
          )}

          {!loading && !failed && partial ? (
            <div className="total-warning" role="status">
              <span aria-hidden="true">!</span>
              {unpriced} {unpriced === 1 ? 'quote has' : 'quotes have'} no amount — the total is incomplete.
            </div>
          ) : null}
        </div>

        <div className="stat-strip">
          <div className="stat">
            <div className="stat-value">{loading || failed ? '—' : waiting}</div>
            <div className="stat-label">Open quotes</div>
          </div>
          <div className="stat">
            <div className="stat-value">{loading || failed ? '—' : oldCount}</div>
            <div className="stat-label">Past ten days</div>
          </div>
          <div className="stat">
            <div className="stat-value">{loading || failed ? '—' : unpriced}</div>
            <div className="stat-label">Need an amount</div>
          </div>
        </div>
      </div>
    </section>
  )
}
