import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { formatMinor } from './lib/money'
import type { BoardRow, EventKind, Profile, RpcResult, Totals } from './lib/types'
import { SignIn } from './components/SignIn'
import { TotalBand } from './components/TotalBand'
import { QuoteRow } from './components/QuoteRow'
import { AddQuoteDialog, type NewQuote } from './components/AddQuoteDialog'
import { AmountDialog, ChaseDialog, CloseDialog } from './components/Dialogs'

type ChaseVars = { quote: BoardRow; kind: Extract<EventKind, 'call' | 'email'>; note: string }
type CloseVars = { quote: BoardRow; kind: Extract<EventKind, 'yes' | 'lost'> }

type Toast = { message: string; undo?: () => void }

export default function App() {
  const qc = useQueryClient()
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  const profileQuery = useQuery({
    queryKey: ['profile', session?.user.id],
    enabled: Boolean(session),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, role, office_id, offices(name, timezone)')
        .single()
      if (error) throw error
      return data as unknown as Profile
    },
  })

  const officeId = profileQuery.data?.office_id
  const officeName = profileQuery.data?.offices?.name ?? 'Your office'

  const boardQuery = useQuery({
    queryKey: ['board', officeId],
    enabled: Boolean(officeId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('board_rows')
        .select('id, office_id, client_name, client_contact, origin, destination, mode, amount_minor, currency, sent_at, last_contact_at, stage_key, stage_label, counts_as_waiting, days_since_sent, days_since_contact, needs_details, created_at, updated_at')
        .order('days_since_sent', { ascending: false })
        .order('sent_at', { ascending: true })
      if (error) throw error
      return data as unknown as BoardRow[]
    },
  })

  const totalsQuery = useQuery({
    queryKey: ['totals', officeId],
    enabled: Boolean(officeId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('office_waiting_total')
        .select('office_id, total_minor, unpriced_count, waiting_count')
        .single()
      if (error) throw error
      return data as unknown as Totals
    },
  })

  const rows = boardQuery.data ?? []
  const oldRows = useMemo(() => rows.filter((row) => row.days_since_sent >= 10), [rows])
  const freshRows = useMemo(() => rows.filter((row) => row.days_since_sent < 10), [rows])

  useEffect(() => {
    if (!officeId) return
    const channel = supabase
      .channel(`board-${officeId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quotes', filter: `office_id=eq.${officeId}` }, () => {
        void qc.invalidateQueries({ queryKey: ['board', officeId] })
        void qc.invalidateQueries({ queryKey: ['totals', officeId] })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quote_events', filter: `office_id=eq.${officeId}` }, () => {
        void qc.invalidateQueries({ queryKey: ['board', officeId] })
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [officeId, qc])

  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<number | null>(null)

  const showToast = useCallback((next: Toast) => {
    setToast(next)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 7000)
  }, [])

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
  }, [])

  const logMutation = useMutation({
    mutationFn: async (vars: ChaseVars | CloseVars) => {
      const { data, error } = await supabase.rpc('log_quote_event', {
        p_quote_id: vars.quote.id,
        p_kind: vars.kind,
        p_channel: vars.kind === 'call' ? 'phone' : vars.kind === 'email' ? 'email' : null,
        p_note: 'note' in vars && vars.note ? vars.note : null,
      })
      if (error) throw error
      return data as unknown as RpcResult
    },
    onMutate: async (vars) => {
      const boardKey = ['board', officeId]
      const totalsKey = ['totals', officeId]
      await qc.cancelQueries({ queryKey: boardKey })
      await qc.cancelQueries({ queryKey: totalsKey })
      const previousBoard = qc.getQueryData<BoardRow[]>(boardKey)
      const previousTotals = qc.getQueryData<Totals>(totalsKey)

      const closing = vars.kind === 'yes' || vars.kind === 'lost'
      qc.setQueryData<BoardRow[]>(boardKey, (old) => {
        if (!old) return old
        if (closing) return old.filter((row) => row.id !== vars.quote.id)
        return old.map((row) =>
          row.id === vars.quote.id
            ? {
                ...row,
                stage_key: 'chasing' as const,
                stage_label: 'Chasing',
                last_contact_at: new Date().toISOString(),
                days_since_contact: 0,
              }
            : row,
        )
      })

      if (previousTotals && closing) {
        const priced = vars.quote.amount_minor !== null
        qc.setQueryData<Totals>(totalsKey, {
          ...previousTotals,
          total_minor: priced ? previousTotals.total_minor - (vars.quote.amount_minor ?? 0) : previousTotals.total_minor,
          unpriced_count: priced ? previousTotals.unpriced_count : Math.max(0, previousTotals.unpriced_count - 1),
          waiting_count: Math.max(0, previousTotals.waiting_count - 1),
        })
      }
      return { previousBoard, previousTotals }
    },
    onError: (error, _vars, context) => {
      if (context?.previousBoard) qc.setQueryData(['board', officeId], context.previousBoard)
      if (context?.previousTotals) qc.setQueryData(['totals', officeId], context.previousTotals)
      showToast({ message: error instanceof Error ? error.message : 'The change did not save. The board was restored.' })
    },
    onSuccess: (result, vars) => {
      qc.setQueryData<Totals>(['totals', officeId], {
        office_id: officeId!,
        total_minor: result.total_minor,
        unpriced_count: result.unpriced_count,
        waiting_count: result.waiting_count,
      })
      const amount = vars.quote.amount_minor === null ? null : formatMinor(vars.quote.amount_minor, vars.quote.currency)
      if (vars.kind === 'yes' || vars.kind === 'lost') {
        showToast({
          message: vars.kind === 'yes'
            ? `Won — ${amount ?? 'this quote'} left the total.`
            : `Lost — ${amount ?? 'this quote'} left the total.`,
          undo: () => reopenMutation.mutate(vars.quote.id),
        })
      } else {
        showToast({ message: `${vars.kind === 'call' ? 'Call' : 'Email'} logged — still waiting, total unchanged.` })
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['board', officeId] })
    },
  })

  const reopenMutation = useMutation({
    mutationFn: async (quoteId: string) => {
      const { data, error } = await supabase.rpc('reopen_quote', { p_quote_id: quoteId })
      if (error) throw error
      return data as unknown as RpcResult
    },
    onSuccess: (result) => {
      qc.setQueryData<Totals>(['totals', officeId], {
        office_id: officeId!,
        total_minor: result.total_minor,
        unpriced_count: result.unpriced_count,
        waiting_count: result.waiting_count,
      })
      void qc.invalidateQueries({ queryKey: ['board', officeId] })
      showToast({ message: 'Quote reopened. The change is in its history.' })
    },
    onError: (error) => showToast({ message: error instanceof Error ? error.message : 'Could not reopen the quote.' }),
  })

  const amountMutation = useMutation({
    mutationFn: async ({ quote, minor }: { quote: BoardRow; minor: number }) => {
      const { data, error } = await supabase.rpc('set_quote_amount', {
        p_quote_id: quote.id,
        p_amount_minor: minor,
      })
      if (error) throw error
      return data as unknown as RpcResult
    },
    onSuccess: (result) => {
      qc.setQueryData<Totals>(['totals', officeId], {
        office_id: officeId!,
        total_minor: result.total_minor,
        unpriced_count: result.unpriced_count,
        waiting_count: result.waiting_count,
      })
      void qc.invalidateQueries({ queryKey: ['board', officeId] })
      setAmountQuote(null)
      showToast({ message: 'Amount added — the total now includes it.' })
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: ['board', officeId] })
    },
  })

  const createMutation = useMutation({
    mutationFn: async (quote: NewQuote) => {
      const { data, error } = await supabase.rpc('create_quote', {
        p_client_name: quote.client_name,
        p_origin: quote.origin,
        p_destination: quote.destination,
        p_amount_minor: quote.amount_minor,
        p_sent_at: quote.sent_at,
        p_currency: 'AUD',
        p_client_contact: quote.client_contact || null,
        p_mode: quote.mode || null,
      })
      if (error) throw error
      return data as unknown as RpcResult
    },
    onSuccess: (result) => {
      qc.setQueryData<Totals>(['totals', officeId], {
        office_id: officeId!,
        total_minor: result.total_minor,
        unpriced_count: result.unpriced_count,
        waiting_count: result.waiting_count,
      })
      void qc.invalidateQueries({ queryKey: ['board', officeId] })
      setAddOpen(false)
      showToast({ message: 'Quote added to the board.' })
    },
  })

  const [chase, setChase] = useState<{ quote: BoardRow; channel: 'call' | 'email' } | null>(null)
  const [close, setClose] = useState<{ quote: BoardRow; kind: 'yes' | 'lost' } | null>(null)
  const [amountQuote, setAmountQuote] = useState<BoardRow | null>(null)
  const [addOpen, setAddOpen] = useState(false)

  if (session === undefined) {
    return <div className="loading-state" style={{ margin: 32 }}>Opening the board…</div>
  }

  if (session === null) {
    return <SignIn />
  }

  if (profileQuery.isError) {
    return (
      <div className="error-state" style={{ margin: 32 }}>
        <h3>This account is not attached to an office</h3>
        <p>{profileQuery.error instanceof Error ? profileQuery.error.message : 'Ask an administrator to add you to an office.'}</p>
        <button className="btn btn-ink" type="button" onClick={() => void supabase.auth.signOut()}>Sign out</button>
      </div>
    )
  }

  if (!profileQuery.data) {
    return (
      <>
        <header className="app-header">
          <div className="header-inner">
            <div className="wordmark">
              <span className="mark" aria-hidden="true">Q</span>
              Quotes to Chase
            </div>
          </div>
        </header>
        <div className="loading-state" style={{ margin: 32 }}>Opening the board…</div>
      </>
    )
  }

  const boardError = boardQuery.isError || totalsQuery.isError
  const boardPending = !boardQuery.data && !boardQuery.isError
  const totalsPending = !totalsQuery.data && !totalsQuery.isError

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="wordmark">
            <span className="mark" aria-hidden="true">Q</span>
            Quotes to Chase
          </div>
          <div className="header-spacer" />
          <div className="header-meta">
            <div className="header-office">
              <div className="office-name">{officeName}</div>
              <div className="header-user">{profileQuery.data?.full_name}</div>
            </div>
            <button className="btn btn-primary btn-add" type="button" onClick={() => setAddOpen(true)} disabled={!officeId}>
              <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1 }}>+</span>
              <span>Add quote</span>
            </button>
            <button className="btn btn-signout" type="button" style={{ color: '#fff' }} onClick={() => void supabase.auth.signOut()}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <TotalBand totals={totalsQuery.data} oldCount={oldRows.length} loading={totalsPending} failed={boardError} />

      <main className="board">
        {boardError ? (
          <div className="error-state" style={{ marginTop: 56 }} role="alert">
            <h3>The board could not load</h3>
            <p>{boardQuery.error instanceof Error ? boardQuery.error.message : totalsQuery.error instanceof Error ? totalsQuery.error.message : 'Check the connection and try again. No numbers are shown because none were read.'}</p>
            <button
              className="btn btn-ink"
              type="button"
              onClick={() => {
                void boardQuery.refetch()
                void totalsQuery.refetch()
              }}
            >
              Try again
            </button>
          </div>
        ) : boardPending ? (
          <div style={{ marginTop: 56 }}>
            <div className="band-head">
              <h2 className="band-title">Reading the board</h2>
              <div className="band-rule" />
            </div>
            <div className="rows">
              <div className="skeleton-row" />
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </div>
          </div>
        ) : rows.length === 0 ? (
          <div className="empty-state reveal" style={{ marginTop: 56 }}>
            <h3>No open quotes</h3>
            <p>
              This office has no open quotes and no total to show. Anything sent appears here
              the moment it goes out — nothing is hidden.
            </p>
            <button className="btn btn-primary" type="button" onClick={() => setAddOpen(true)}>Add a quote</button>
          </div>
        ) : (
          <>
            <section className="band band-hot reveal" aria-labelledby="old-band-title">
              <div className="band-head">
                <h2 className="band-title" id="old-band-title">Past ten days</h2>
                <div className="band-count">{oldRows.length} {oldRows.length === 1 ? 'quote' : 'quotes'}</div>
                <div className="band-rule" />
              </div>
              {oldRows.length === 0 ? (
                <p className="band-note">The quiet band is clear. Nothing has been waiting longer than ten days.</p>
              ) : (
                <>
                  <p className="band-note">Oldest silence first. Log a chase — it stays in the total, and the clock keeps running.</p>
                  <div className="rows">
                    {oldRows.map((row) => (
                      <QuoteRow
                        key={row.id}
                        row={row}
                        onChase={(quote, channel) => setChase({ quote, channel })}
                        onClose={(quote, kind) => setClose({ quote, kind })}
                        onAddAmount={(quote) => setAmountQuote(quote)}
                      />
                    ))}
                  </div>
                </>
              )}
            </section>

            <section className="band reveal" aria-labelledby="fresh-band-title" style={{ animationDelay: '80ms' }}>
              <div className="band-head">
                <h2 className="band-title" id="fresh-band-title">The rest of the board</h2>
                <div className="band-count">{freshRows.length} {freshRows.length === 1 ? 'quote' : 'quotes'}</div>
                <div className="band-rule" />
              </div>
              {freshRows.length === 0 ? (
                <p className="band-note">Every open quote is past ten days.</p>
              ) : (
                <div className="rows">
                  {freshRows.map((row) => (
                    <QuoteRow
                      key={row.id}
                      row={row}
                      onChase={(quote, channel) => setChase({ quote, channel })}
                      onClose={(quote, kind) => setClose({ quote, kind })}
                      onAddAmount={(quote) => setAmountQuote(quote)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div>
            <strong>Pilot board, demo data only.</strong> Quotes can be added with the button above;
            the email provider is not connected in this build.
          </div>
          <div>
            Total is derived from the Waiting and Chasing rows on every load, never stored.
          </div>
        </div>
      </footer>

      <ChaseDialog
        quote={chase?.quote ?? null}
        channel={chase?.channel ?? 'call'}
        busy={logMutation.isPending}
        onClose={() => setChase(null)}
        onSubmit={(note) => {
          if (!chase) return
          logMutation.mutate(
            { quote: chase.quote, kind: chase.channel, note },
            { onSuccess: () => setChase(null) },
          )
        }}
      />

      <CloseDialog
        quote={close?.quote ?? null}
        kind={close?.kind ?? 'yes'}
        busy={logMutation.isPending}
        onClose={() => setClose(null)}
        onConfirm={() => {
          if (!close) return
          logMutation.mutate(
            { quote: close.quote, kind: close.kind },
            { onSuccess: () => setClose(null) },
          )
        }}
      />

      <AmountDialog
        quote={amountQuote}
        busy={amountMutation.isPending}
        serverError={amountMutation.isError ? (amountMutation.error instanceof Error ? amountMutation.error.message : 'The amount did not save.') : null}
        onClose={() => setAmountQuote(null)}
        onSubmit={(minor) => {
          if (!amountQuote) return
          amountMutation.mutate({ quote: amountQuote, minor })
        }}
      />

      <AddQuoteDialog
        open={addOpen}
        busy={createMutation.isPending}
        serverError={createMutation.isError ? (createMutation.error instanceof Error ? createMutation.error.message : 'The quote did not save.') : null}
        onClose={() => setAddOpen(false)}
        onSubmit={(quote) => createMutation.mutate(quote)}
      />

      {toast ? (
        <div className="toast" role="status">
          <p>{toast.message}</p>
          {toast.undo ? (
            <button className="btn btn-quiet" type="button" onClick={() => { toast.undo?.(); setToast(null) }}>
              Undo
            </button>
          ) : null}
          <button className="close-x" type="button" style={{ position: 'static', color: '#fff' }} onClick={() => setToast(null)} aria-label="Dismiss">
            ×
          </button>
        </div>
      ) : null}
    </>
  )
}
