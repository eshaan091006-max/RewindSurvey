import { useEffect, useId, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { useLocation } from 'react-router-dom'
import { Reels } from '../components/Reels'
import { joinWaitlist, submitResponse } from '../lib/data'
import {
  FEATURES, FREQUENCIES, MODELS, OSES, parseRupees, ROLES, SAFEGUARDS, TRUSTS, validateStep, WORKAROUNDS,
  type Answers, type PriceAnswers, type Step,
} from '../lib/survey'
import './survey.css'

const DRAFT_KEY = 'rewind-market-draft-v2'
const PRICE_FIELDS: [keyof PriceAnswers, string, string][] = [
  ['tooCheap', "So cheap you'd doubt its quality", 'too-cheap'],
  ['bargain', 'A bargain: a great buy for the money', 'bargain'],
  ['expensive', "Getting expensive, but you'd still consider it", 'expensive'],
  ['tooExpensive', 'Too expensive to consider at all', 'too-expensive'],
]

type Kind = 'choice' | 'checks' | 'score' | 'hours' | 'price' | 'comment'
type ListKey = 'workarounds' | 'safeguards' | 'topFeatures'
interface Question {
  id: keyof Answers
  step: Step
  kind: Kind
  title: string
  hint?: string
  options?: [string, string][]
  low?: string
  high?: string
}
const same = (list: string[]): [string, string][] => list.map(s => [s, s])

/** One question per screen, in the order of the five validation steps. */
const QUESTIONS: Question[] = [
  { id: 'role', step: 1, kind: 'choice', title: 'Which describes you best?', options: ROLES },
  { id: 'os', step: 1, kind: 'choice', title: 'Which laptop do you use most?', options: OSES },
  { id: 'hours', step: 1, kind: 'hours', title: 'Hours a day on a laptop, roughly' },
  { id: 'frequency', step: 2, kind: 'choice', title: "How often can't you find something you saw on your screen earlier?", options: FREQUENCIES },
  { id: 'workarounds', step: 2, kind: 'checks', title: 'What do you do when that happens?', hint: 'Pick all that apply.', options: same(WORKAROUNDS) },
  { id: 'painScore', step: 2, kind: 'score', title: "How much does it cost you when you can't find it?", low: 'Barely matters', high: 'Wastes real time' },
  { id: 'trust', step: 3, kind: 'choice', title: 'Would you let an app keep a private, searchable memory of your screen if everything stayed on your laptop?', options: TRUSTS },
  { id: 'safeguards', step: 3, kind: 'checks', title: 'Which safeguards would matter most to you?', hint: 'Pick all that apply.', options: same(SAFEGUARDS) },
  { id: 'price', step: 4, kind: 'price', title: 'Imagine Rewind Pro as a one-year licence. At what price would it be…' },
  { id: 'model', step: 5, kind: 'choice', title: 'How would you rather pay for an app like this?', options: MODELS },
  { id: 'useIfFree', step: 5, kind: 'score', title: 'How likely are you to use Rewind if it were free?', low: 'Not at all', high: 'Definitely' },
  { id: 'payAtBargain', step: 5, kind: 'score', title: 'How likely are you to pay your bargain price for Pro?', low: 'Not at all', high: 'Definitely' },
  { id: 'topFeatures', step: 5, kind: 'checks', title: 'Which features matter most?', hint: 'Pick up to 3.', options: same(FEATURES) },
  { id: 'comment', step: 5, kind: 'comment', title: 'Anything else?' },
]
const LAST = QUESTIONS.length - 1

type PriceText = Record<keyof PriceAnswers, string>
interface Draft {
  index: number
  answers: Partial<Answers>
  hoursText: string
  priceText: PriceText
}
const emptyDraft: Draft = {
  index: 0,
  answers: { workarounds: [], safeguards: [], topFeatures: [], comment: '' },
  hoursText: '',
  priceText: { tooCheap: '', bargain: '', expensive: '', tooExpensive: '' },
}

/** A saved draft, merged field by field over an empty one so a partial or older draft can't break the page. */
function loadDraft(): Draft {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null')
    if (!saved || typeof saved !== 'object') return emptyDraft
    const obj = (v: unknown) => (v && typeof v === 'object' ? v : {})
    return {
      index: Number.isInteger(saved.index) ? Math.min(Math.max(saved.index, 0), LAST) : 0,
      answers: { ...emptyDraft.answers, ...obj(saved.answers) },
      hoursText: typeof saved.hoursText === 'string' ? saved.hoursText : '',
      priceText: { ...emptyDraft.priceText, ...obj(saved.priceText) },
    }
  } catch {
    return emptyDraft
  }
}

function saveDraft(d: Draft | null) {
  try {
    if (d) localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
    else localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* private mode or blocked storage: the survey still works, it just won't survive a reload */
  }
}

/** Answers with the typed-in numbers parsed, ready to validate. */
function withNumbers(d: Draft): Partial<Answers> {
  const hours = d.hoursText.trim() === '' ? undefined : Number(d.hoursText)
  const parsed = Object.fromEntries(PRICE_FIELDS.map(([k]) => [k, parseRupees(d.priceText[k])]))
  const price = Object.values(parsed).every(v => v !== null) ? (parsed as unknown as PriceAnswers) : undefined
  return { ...d.answers, hours, price }
}

const errorFor = (q: Question, d: Draft): string | undefined => validateStep(q.step, withNumbers(d))[q.id]
const pad = (n: number) => String(n).padStart(2, '0')

export function Survey() {
  const [draft, setDraft] = useState<Draft>(loadDraft)
  const [error, setError] = useState<string | null>(null)
  const [dir, setDir] = useState<'ffwd' | 'rew' | 'still'>('still')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const sending = useRef(false)
  const deck = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusNext = useRef<'error' | 'heading' | null>(null)
  const location = useLocation()
  const index = draft.index
  const q = QUESTIONS[index]

  // After a render, move focus where a keyboard or screen-reader user needs it next.
  useEffect(() => {
    if (focusNext.current === 'error') deck.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    else if (focusNext.current === 'heading') heading.current?.focus()
    focusNext.current = null
  })
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView?.()
  }, [location.hash])
  useEffect(() => saveDraft(status === 'sent' ? null : draft), [draft, status])
  useEffect(() => {
    if (dir === 'still') return
    const t = setTimeout(() => setDir('still'), 700)
    return () => clearTimeout(t)
  }, [dir, index])

  const set = (patch: Partial<Answers>) => setDraft(d => ({ ...d, answers: { ...d.answers, ...patch } }))
  const toggle = (key: ListKey, value: string) =>
    setDraft(d => {
      const list = d.answers[key] ?? []
      return { ...d, answers: { ...d.answers, [key]: list.includes(value) ? list.filter(v => v !== value) : [...list, value] } }
    })

  function go(to: number, direction: 'ffwd' | 'rew') {
    setError(null)
    setDir(direction)
    setDraft(d => ({ ...d, index: to }))
    focusNext.current = 'heading'
  }

  function goNext() {
    const e = errorFor(q, draft)
    if (e) {
      setError(e)
      focusNext.current = 'error'
      return
    }
    go(Math.min(index + 1, LAST), 'ffwd')
  }

  async function send() {
    if (sending.current) return
    const missing = QUESTIONS.findIndex(question => errorFor(question, draft))
    if (missing >= 0) {
      setDir(missing < index ? 'rew' : 'still')
      setDraft(d => ({ ...d, index: missing }))
      setError(errorFor(QUESTIONS[missing], draft) ?? null)
      focusNext.current = 'error'
      return
    }
    sending.current = true
    setStatus('sending')
    const result = await submitResponse(withNumbers(draft) as Answers)
    sending.current = false
    setStatus(result.ok ? 'sent' : 'failed')
  }

  /** Number keys pick the matching answer. */
  function choose(n: number) {
    if (q.kind === 'score' && n <= 5) set({ [q.id]: n } as Partial<Answers>)
    const option = q.options?.[n - 1]
    if (!option) return
    if (q.kind === 'choice') set({ [q.id]: option[0] } as Partial<Answers>)
    if (q.kind === 'checks') toggle(q.id as ListKey, option[0])
  }

  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e: KeyboardEvent) => {
    if (status === 'sent' || e.ctrlKey || e.metaKey || e.altKey) return
    const t = e.target as HTMLElement
    if (t.closest?.('#waitlist, nav, footer')) return
    const tag = t.tagName
    const typing = tag === 'TEXTAREA' || (tag === 'INPUT' && !['radio', 'checkbox'].includes((t as HTMLInputElement).type))
    if (e.key === 'Enter') {
      if (tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return
      e.preventDefault()
      if (index < LAST) goNext()
      else void send()
      return
    }
    if (typing) return
    const n = Number(e.key)
    if (Number.isInteger(n) && n >= 1) choose(n)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const count = q.kind === 'score' ? 5 : (q.options?.length ?? 0)
  const mode = dir === 'rew' ? '◀◀ REW' : dir === 'ffwd' ? '▶▶ FF' : '▶ PLAY'

  return (
    <div className="survey page">
      <header className="survey-head">
        <p className="eyebrow-time mono"><span className="rec-dot" aria-hidden="true" /> REC · market survey</p>
        <h1>Help us shape Rewind</h1>
        <p className="lede">
          Fourteen quick questions, about three minutes. We ask only for your opinions, never anything Rewind would
          save, and no name.
        </p>
      </header>

      {status === 'sent' ? (
        <div className="deck thanks" role="status">
          <p className="mono tc-big" aria-hidden="true">■ STOP · TAPE SAVED</p>
          <h2>Thank you</h2>
          <p>Your answers are in. They decide what Rewind Pro will cost and what it does first.</p>
          <p className="muted">Want to hear when Pro is ready? Join the waitlist below.</p>
        </div>
      ) : (
        <div className="deck" ref={deck}>
          <div className="hud mono" aria-hidden="true">
            <span className="hud-mode"><span className="rec-dot" /> {mode}</span>
            <Reels size={30} speed={dir === 'still' ? 6 : 1.2} />
            <span>TC 00:{pad(index)}:{pad((index * 7) % 60)}:{pad((index * 13) % 25)}</span>
          </div>

          <div key={index} className={`stage ${dir}`} data-q={pad(index + 1)}>
            <span className="fx-flash mono" aria-hidden="true">{dir === 'rew' ? '◀◀' : dir === 'ffwd' ? '▶▶' : ''}</span>
            <p className="q-count mono">Question {index + 1} of {QUESTIONS.length}</p>
            <QuestionView q={q} draft={draft} setDraft={setDraft} set={set} toggle={toggle} error={error} heading={heading} />
          </div>

          <div className="controls">
            {index > 0 && <button type="button" className="btn" onClick={() => go(index - 1, 'rew')}>Back</button>}
            {index < LAST ? (
              <button type="button" className="btn primary" onClick={goNext}>Next</button>
            ) : (
              <button type="button" className="btn primary" onClick={send} disabled={status === 'sending'}>
                {status === 'sending' ? 'Sending…' : 'Send answers'}
              </button>
            )}
            <span className="keyhint faint mono" aria-hidden="true">{count ? `press 1–${count} · ` : ''}enter ↵</span>
          </div>
          {status === 'failed' && (
            <p className="error" role="alert">Couldn't send your answers. Check your connection and try again.</p>
          )}

          <ol className="tape" aria-hidden="true">
            {QUESTIONS.map((question, i) => (
              <li key={question.id} className={i < index ? 'done' : i === index ? 'now' : ''} />
            ))}
          </ol>
        </div>
      )}

      <Waitlist />
    </div>
  )
}

interface ViewProps {
  q: Question
  draft: Draft
  setDraft: Dispatch<SetStateAction<Draft>>
  set: (patch: Partial<Answers>) => void
  toggle: (key: ListKey, value: string) => void
  error: string | null
  heading: RefObject<HTMLHeadingElement | null>
}

function QuestionView({ q, draft, setDraft, set, toggle, error, heading }: ViewProps) {
  const id = useId()
  const errorId = `${id}-error`
  const titleId = `${id}-title`
  const invalid = error ? true : undefined
  const described = error ? errorId : undefined
  const a = draft.answers
  const errorLine = error && <p className="error" id={errorId}>{error}</p>

  if (q.kind === 'hours' || q.kind === 'comment') {
    return (
      <div className="question">
        <h2 tabIndex={-1} ref={heading}>
          <label htmlFor={q.kind}>
            {q.title}
            {q.kind === 'comment' && <span className="faint"> (optional)</span>}
          </label>
        </h2>
        {q.kind === 'hours' ? (
          <input id="hours" className="big-input mono" type="number" inputMode="numeric" min={0} max={16}
            value={draft.hoursText} aria-invalid={invalid} aria-describedby={described}
            onChange={ev => setDraft(d => ({ ...d, hoursText: ev.target.value }))} />
        ) : (
          <textarea id="comment" rows={4} maxLength={1200} value={a.comment ?? ''} aria-invalid={invalid}
            aria-describedby={described} onChange={ev => set({ comment: ev.target.value })} />
        )}
        {errorLine}
      </div>
    )
  }

  return (
    <fieldset className="question" aria-labelledby={titleId} aria-describedby={described}>
      <h2 id={titleId} tabIndex={-1} ref={heading}>{q.title}</h2>
      {q.hint && <p className="hint">{q.hint}</p>}

      {(q.kind === 'choice' || q.kind === 'checks') && (
        <div className="options">
          {q.options!.map(([value, label], i) => {
            const checked =
              q.kind === 'choice' ? a[q.id] === value : ((a[q.id] as string[] | undefined) ?? []).includes(value)
            return (
              <label key={value} className="option" data-key={i + 1} style={{ ['--i' as string]: i }}>
                <input type={q.kind === 'choice' ? 'radio' : 'checkbox'} name={q.id} checked={checked} aria-invalid={invalid}
                  onChange={() => (q.kind === 'choice' ? set({ [q.id]: value } as Partial<Answers>) : toggle(q.id as ListKey, value))} />
                <span>{label}</span>
              </label>
            )
          })}
        </div>
      )}

      {q.kind === 'score' && (
        <>
          <div className="scores">
            {[1, 2, 3, 4, 5].map(v => (
              <label key={v} className="score" style={{ ['--i' as string]: v }}>
                <input type="radio" name={q.id} checked={a[q.id] === v} aria-invalid={invalid}
                  onChange={() => set({ [q.id]: v } as Partial<Answers>)} />
                <span>{v}</span>
              </label>
            ))}
          </div>
          <div className="score-ends faint"><span>{q.low}</span><span>{q.high}</span></div>
        </>
      )}

      {q.kind === 'price' && (
        <div className="prices">
          {PRICE_FIELDS.map(([key, label, slug], i) => (
            <div className="price-field" key={key} style={{ ['--i' as string]: i }}>
              <label htmlFor={`price-${slug}`}>{label}</label>
              <div className="rupee">
                <span aria-hidden="true">₹</span>
                <input id={`price-${slug}`} inputMode="numeric" autoComplete="off" value={draft.priceText[key]}
                  aria-invalid={invalid} aria-describedby={described}
                  onChange={ev => setDraft(d => ({ ...d, priceText: { ...d.priceText, [key]: ev.target.value } }))} />
              </div>
            </div>
          ))}
        </div>
      )}
      {errorLine}
    </fieldset>
  )
}

function Waitlist() {
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  async function join() {
    if (busy) return
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setMessage({ text: 'Enter a valid email address.', ok: false })
    if (!consent) return setMessage({ text: 'Tick the box so we can email you.', ok: false })
    setBusy(true)
    const r = await joinWaitlist(email, true)
    setBusy(false)
    if (r.ok) setMessage({ text: "You're on the list. We'll email you once, when Pro is ready.", ok: true })
    else if (r.error === 'duplicate') setMessage({ text: "You're already on the list.", ok: true })
    else setMessage({ text: "Couldn't add you. Check your connection and try again.", ok: false })
  }

  return (
    <section id="waitlist" className="card waitlist" aria-labelledby="waitlist-title">
      <h2 id="waitlist-title">Join the Rewind Pro waitlist</h2>
      <p className="muted">Pro is planned, not on sale. Leave your email and we'll write once, when it's ready.</p>
      <div className="field">
        <label htmlFor="wl-email">Your email</label>
        <input id="wl-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
      </div>
      <label className="consent">
        <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
        <span>Email me when Rewind Pro is ready. Nothing else.</span>
      </label>
      <div className="actions">
        <button type="button" className="btn" onClick={join} disabled={busy}>Join the waitlist</button>
      </div>
      {message && <p className={message.ok ? 'ok' : 'error'} role="status">{message.text}</p>}
    </section>
  )
}
