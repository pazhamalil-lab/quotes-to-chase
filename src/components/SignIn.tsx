import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

const DEMO = [
  { office: 'Harbourline Freight', email: 'coordinator@harbourlinefreight.com' },
  { office: 'Kestrel Cargo', email: 'coordinator@kestrelcargo.com' },
]

export function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function signIn(nextEmail: string, nextPassword: string) {
    setBusy(true)
    setError(null)
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: nextEmail,
      password: nextPassword,
    })
    if (authError) {
      setError(authError.message === 'Invalid login credentials'
        ? 'That email and password do not match an account.'
        : authError.message)
      setBusy(false)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    void signIn(email.trim(), password)
  }

  function useDemo(demoEmail: string) {
    setEmail(demoEmail)
    setPassword('ChaseDemo2026!')
    void signIn(demoEmail, 'ChaseDemo2026!')
  }

  return (
    <main className="auth">
      <section className="auth-hero">
        <div className="wordmark">
          <span className="mark" aria-hidden="true">Q</span>
          Quotes to Chase
        </div>
        <div>
          <h2 className="auth-headline">
            The quotes that went <em>quiet.</em>
          </h2>
          <p className="auth-sub">
            One board for every quote your office sent and has not heard back about.
            Work the oldest silence first.
          </p>
        </div>
        <div className="auth-facts">
          <div className="auth-fact"><strong>Age first</strong>Rows past ten days sit at the top.</div>
          <div className="auth-fact"><strong>One total</strong>The money still waiting, summed live.</div>
          <div className="auth-fact"><strong>One tap</strong>A call, an email, a yes or a loss.</div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <h1>Sign in</h1>
          <p>This board is private to your office.</p>
          <form onSubmit={onSubmit} noValidate>
            {error ? <div className="form-error" role="alert">{error}</div> : null}
            <label className="field">
              <span className="field-label">Email</span>
              <input
                className="input"
                type="email"
                name="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Password</span>
              <input
                className="input"
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? 'Opening the board…' : 'Open the board'}
            </button>
          </form>

          <div className="demo-box">
            <h2>Demo offices</h2>
            <p>Fake data only. Both use the same password: <strong>ChaseDemo2026!</strong></p>
            <div className="demo-buttons">
              {DEMO.map((account) => (
                <button
                  key={account.email}
                  className="btn btn-quiet"
                  type="button"
                  disabled={busy}
                  onClick={() => useDemo(account.email)}
                >
                  {account.office}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
