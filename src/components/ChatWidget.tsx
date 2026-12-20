import { useEffect, useRef, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Role = 'bot' | 'user'
type Flow = 'idle' | 'ask_name' | 'ask_email'

type Message = { id: string; role: Role; text: string }

const WELCOME =
  "Hi, I'm the Freight Desk Works help assistant. Ask me about what we build, setup, pricing, timing, or how the quote follow-up works."

const ERROR_REPLY =
  "Sorry — the help chat couldn't reach the server just now. You can email hello@freightdeskworks.com.au or call +61 2 8000 4127 (Mon–Fri, 8:30am–5:30pm Sydney time)."

const CHIPS = [
  'How much does setup cost?',
  'How long does setup take?',
  'How does quote follow-up work?',
  'How do I get started?',
]

function nextId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `m-${Date.now()}-${Math.random().toString(36).slice(2)}`
  }
}

function newSessionId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `s-${Date.now()}-${Math.random().toString(36).slice(2)}`
  }
}

function cleanName(value: string): string {
  return value
    .replace(/^(my name is|i am|im|this is)\s+/i, '')
    .replace(/[.!]+$/g, '')
    .trim()
    .slice(0, 80)
}

export function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', role: 'bot', text: WELCOME },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [flow, setFlow] = useState<Flow>('idle')
  const [leadQuestion, setLeadQuestion] = useState('')
  const [leadName, setLeadName] = useState('')
  const [sessionId] = useState(newSessionId)

  const launcherRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        launcherRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    if (!open || !listRef.current) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    listRef.current.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: reduced ? 'auto' : 'smooth',
    })
  }, [messages, loading, open])

  useEffect(() => {
    if (!open || !listRef.current) return
    const list = listRef.current
    const observer = new ResizeObserver(() => {
      list.scrollTop = list.scrollHeight
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [open])

  async function send(raw: string) {
    const text = raw.trim().slice(0, 1000)
    if (!text || loading) return

    const previousFlow = flow
    const questionForLead = previousFlow === 'idle' ? text : leadQuestion
    const nameForLead =
      previousFlow === 'ask_email' ? leadName : previousFlow === 'ask_name' ? cleanName(text) : ''

    setInput('')
    setMessages((prev) => [...prev, { id: nextId(), role: 'user', text }])
    setLoading(true)

    try {
      const { data, error } = await supabase.functions.invoke('help-chat', {
        body: {
          session_id: sessionId,
          message: text,
          state: previousFlow,
          lead: { question: questionForLead, name: nameForLead },
        },
      })
      if (error || !data || typeof data.reply !== 'string') {
        setMessages((prev) => [...prev, { id: nextId(), role: 'bot', text: ERROR_REPLY }])
        return
      }

      const nextState: Flow =
        data.state === 'ask_name' || data.state === 'ask_email' ? data.state : 'idle'
      setMessages((prev) => [...prev, { id: nextId(), role: 'bot', text: data.reply }])

      if (previousFlow === 'idle' && nextState === 'ask_name') {
        setLeadQuestion(text)
        setLeadName('')
      } else if (previousFlow === 'ask_name' && nextState === 'ask_email') {
        setLeadName(nameForLead)
      } else if (previousFlow === 'ask_email' && nextState === 'idle') {
        setLeadQuestion('')
        setLeadName('')
      }
      setFlow(nextState)
    } catch {
      setMessages((prev) => [...prev, { id: nextId(), role: 'bot', text: ERROR_REPLY }])
    } finally {
      setLoading(false)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void send(input)
  }

  function close() {
    setOpen(false)
    launcherRef.current?.focus()
  }

  const showChips = flow === 'idle' && !loading && messages.every((message) => message.role === 'bot')

  return (
    <>
      {open ? (
        <section
          className="chat-panel"
          id="help-chat-panel"
          role="dialog"
          aria-label="Freight Desk Works help chat"
        >
          <header className="chat-header">
            <div className="chat-avatar" aria-hidden="true">FDW</div>
            <div className="chat-heading">
              <div className="chat-title">Freight Desk Works</div>
              <div className="chat-subtitle">Help chat · answers from our FAQ</div>
            </div>
            <button className="chat-close" type="button" aria-label="Close chat" onClick={close}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </header>

          <div className="chat-messages" ref={listRef} aria-live="polite">
            {messages.map((message) => (
              <div key={message.id} className={`chat-row chat-row-${message.role}`}>
                <div className={`chat-bubble chat-bubble-${message.role}`}>{message.text}</div>
              </div>
            ))}

            {loading ? (
              <div className="chat-row chat-row-bot">
                <div className="chat-bubble chat-bubble-bot chat-typing" aria-label="Assistant is typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            ) : null}

            {showChips ? (
              <div className="chat-chips">
                {CHIPS.map((chip) => (
                  <button key={chip} className="chat-chip" type="button" onClick={() => void send(chip)}>
                    {chip}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <form className="chat-form" onSubmit={onSubmit}>
            <label className="sr-only" htmlFor="help-chat-input">Message</label>
            <input
              id="help-chat-input"
              ref={inputRef}
              className="chat-input"
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={
                flow === 'ask_name'
                  ? 'Your name'
                  : flow === 'ask_email'
                    ? 'name@company.com.au'
                    : 'Type a question…'
              }
              maxLength={1000}
              autoComplete="off"
            />
            <button
              className="chat-send"
              type="submit"
              aria-label="Send message"
              disabled={loading || !input.trim()}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </form>
        </section>
      ) : null}

      <button
        ref={launcherRef}
        className="chat-launcher"
        type="button"
        aria-label={open ? 'Close Freight Desk Works help chat' : 'Open Freight Desk Works help chat'}
        aria-expanded={open}
        aria-controls={open ? 'help-chat-panel' : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path
              d="M4.5 5.5h15a1.5 1.5 0 011.5 1.5v8a1.5 1.5 0 01-1.5 1.5H10l-4.2 3.2a.4.4 0 01-.8-.3V16.5H4.5A1.5 1.5 0 013 15V7a1.5 1.5 0 011.5-1.5z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <circle cx="8.2" cy="11" r="1.1" fill="currentColor" />
            <circle cx="12" cy="11" r="1.1" fill="currentColor" />
            <circle cx="15.8" cy="11" r="1.1" fill="currentColor" />
          </svg>
        )}
      </button>
    </>
  )
}
