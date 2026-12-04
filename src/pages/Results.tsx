import { useEffect, useState, type ReactNode } from 'react'
import { PriceChart, rupees } from '../components/PriceChart'
import { toCsv } from '../lib/csv'
import { fetchResponses, getSession, isAdmin, sendSignInLink, signOut, waitlistCount, type StoredResponse } from '../lib/data'
import { MIN_RESPONSES, vanWestendorp } from '../lib/pricing'
import { isCompleteAnswers, MODELS, ROLES } from '../lib/survey'
import './results.css'

type View = 'loading' | 'signed_out' | 'not_admin' | 'ready' | 'error'

export function Results() {
  const [view, setView] = useState<View>('loading')
  const [rows, setRows] = useState<StoredResponse[]>([])
  const [waitlist, setWaitlist] = useState(0)

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const session = await getSession()
        if (!session) return live && setView('signed_out')
        if (!(await isAdmin())) return live && setView('not_admin')
        const [r, w] = await Promise.all([fetchResponses(), waitlistCount()])
        if (live) {
          setRows(r)
          setWaitlist(w)
          setView('ready')
        }
      } catch {
        if (live) setView('error')
      }
    })()
    return () => {
      live = false
    }
  }, [attempt])

  if (view === 'loading') return <Gate><p className="muted">Loading the results…</p></Gate>
  if (view === 'error')
    return (
      <Gate>
        <p className="error" role="alert">Couldn't load the results. Check your connection.</p>
        <button className="btn" onClick={() => { setView('loading'); setAttempt(n => n + 1) }}>Try again</button>
      </Gate>
    )
  if (view === 'signed_out') return <SignIn />
  if (view === 'not_admin')
    return (
      <Gate>
        <p>This page is for the Rewind team.</p>
        <button className="btn" onClick={() => signOut().then(() => location.reload())}>Sign out</button>
      </Gate>
    )
  return <Dashboard rows={rows} waitlist={waitlist} />
}

/** The small centred card every non-dashboard state of this page uses. */
function Gate({ children, lede }: { children: ReactNode; lede?: string }) {
  return (
    <section className="page gate">
      <p className="eyebrow mono"><span className="rec-dot" aria-hidden="true" /> Team only</p>
      <h1>Survey results</h1>
      {lede && <p className="lede">{lede}</p>}
      <div className="card gate-card">{children}</div>
    </section>
  )
}

function SignIn() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  return (
    <Gate lede="We'll email you a one-time sign-in link.">
      <form
        className="signin"
        onSubmit={async e => {
          e.preventDefault()
          setState('sending')
          const r = await sendSignInLink(email)
          setState(r.ok ? 'sent' : 'failed')
        }}
      >
        <label htmlFor="admin-email">Email</label>
        <input id="admin-email" type="email" required autoComplete="email" placeholder="you@example.com" value={email}
          onChange={e => setEmail(e.target.value)} />
        <button className="btn primary" type="submit" disabled={state === 'sending'}>
          {state === 'sending' ? 'Sending…' : 'Send sign-in link'}
        </button>
        {state === 'sent' && <p className="ok" role="status">Check your inbox for the link, then come back here.</p>}
        {state === 'failed' && <p className="error" role="alert">Couldn't send the link. Try again in a minute.</p>}
      </form>
    </Gate>
  )
}

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–')

function Dashboard({ rows: stored, waitlist }: { rows: StoredResponse[]; waitlist: number }) {
  const rows = stored.filter(r => isCompleteAnswers(r.answers))
  const skipped = stored.length - rows.length
  const answers = rows.map(r => r.answers)
  const { curves, points } = vanWestendorp(answers.map(a => a.price))
  const keen = (a: (typeof answers)[number]) => a.useIfFree >= 4
  const payers = (a: (typeof answers)[number]) => a.payAtBargain >= 4
  const features = new Map<string, number>()
  answers.forEach(a => a.topFeatures.forEach(f => features.set(f, (features.get(f) ?? 0) + 1)))
  const comments = answers.map(a => a.comment).filter(Boolean).slice(-10).reverse()

  function download() {
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'rewind-market-survey.csv' })
    a.click()
    URL.revokeObjectURL(url)
  }

  const topFeature = [...features].sort((p, q) => q[1] - p[1])[0]
  const kpis: [string, string, string][] = [
    ['Suggested Pro price', points.enough && points.opp !== null ? rupees(points.opp) : '–',
      points.enough ? 'One-year licence' : `Appears at ${MIN_RESPONSES} responses (${Math.max(0, MIN_RESPONSES - rows.length)} to go)`],
    ['Would use it free', pct(answers.filter(keen).length, answers.length), '4 or 5 out of 5'],
    ['Would pay', pct(answers.filter(payers).length, answers.length), 'At their own bargain price'],
    ['Most wanted', topFeature ? topFeature[0] : '–', topFeature ? `${topFeature[1]} of ${answers.length} picked it` : 'No answers yet'],
  ]

  return (
    <section className="page results">
      <div className="results-head">
        <div>
          <p className="eyebrow mono"><span className="rec-dot" aria-hidden="true" /> Live from Supabase</p>
          <h1>Survey results</h1>
          <p className="stats mono"><span>{rows.length} responses</span><span aria-hidden="true">·</span><span>{waitlist} on the waitlist</span></p>
          {skipped > 0 && <p className="faint small">{skipped} malformed {skipped === 1 ? 'response' : 'responses'} skipped</p>}
        </div>
        <div className="actions">
          <button className="btn primary" onClick={download}>Download CSV</button>
          <button className="btn ghost" onClick={() => signOut().then(() => location.reload())}>Sign out</button>
        </div>
      </div>

      <div className="kpis">
        {kpis.map(([label, value, note]) => (
          <div className="kpi" key={label}>
            <span className="kpi-label">{label}</span>
            <strong className="kpi-value">{value}</strong>
            <span className="kpi-note">{note}</span>
          </div>
        ))}
      </div>

      <div className="card">
        <p className="card-eyebrow mono">Pricing</p>
        <h2>What should Pro cost?</h2>
        {!points.enough && <p className="note">Not enough responses yet: the price appears at {MIN_RESPONSES}.</p>}
        {points.enough && (
          <div className="points">
            {[
              ['Optimal price', points.opp, 'As many say "too cheap" as "too expensive". Use this for VITE_PRO_PRICE.'],
              ['Indifference price', points.ipp, 'As many call it a bargain as call it expensive.'],
              ['Lowest acceptable', points.pmc, 'Below this, people start doubting quality.'],
              ['Highest acceptable', points.pme, 'Above this, people start walking away.'],
            ].map(([label, v, help]) => (
              <div key={label as string} className="point">
                <span className="faint">{label as string}</span>
                <strong className="mono">{v === null ? '–' : rupees(v as number)}</strong>
                <small className="muted">{help as string}</small>
              </div>
            ))}
          </div>
        )}
        <PriceChart curves={curves} points={points} />
        <p className="faint small">Van Westendorp price sensitivity, one-year licence, rupees.</p>
      </div>

      <div className="grid-2">
        <div className="card">
          <p className="card-eyebrow mono">Demand</p>
          <h2>Who would use it, and pay</h2>
          <table>
            <thead><tr><th>Group</th><th>People</th><th>Would use it free</th><th>Would pay their bargain price</th></tr></thead>
            <tbody>
              <tr><td>Everyone</td><td>{answers.length}</td><td>{pct(answers.filter(keen).length, answers.length)}</td><td>{pct(answers.filter(payers).length, answers.length)}</td></tr>
              {ROLES.map(([role, label]) => {
                const g = answers.filter(a => a.role === role)
                return g.length ? (
                  <tr key={role}><td>{label}</td><td>{g.length}</td><td>{pct(g.filter(keen).length, g.length)}</td><td>{pct(g.filter(payers).length, g.length)}</td></tr>
                ) : null
              })}
            </tbody>
          </table>
          <p className="faint small">"Would" means 4 or 5 on a 1–5 scale.</p>
        </div>
        <div className="card">
          <p className="card-eyebrow mono">Product</p>
          <h2>Preferred way to pay</h2>
          <ul className="bars">
            {MODELS.map(([m, label]) => {
              const n = answers.filter(a => a.model === m).length
              return <li key={m}><span>{label}</span><span className="bar"><i style={{ width: pct(n, answers.length) }} /></span><span className="mono">{pct(n, answers.length)}</span></li>
            })}
          </ul>
          <h2>Most wanted features</h2>
          <ul className="bars">
            {[...features].sort((p, q) => q[1] - p[1]).map(([f, n]) => (
              <li key={f}><span>{f}</span><span className="bar"><i style={{ width: pct(n, answers.length) }} /></span><span className="mono">{n}</span></li>
            ))}
          </ul>
          {features.size === 0 && <p className="muted">No answers yet.</p>}
        </div>
      </div>

      <div className="card">
        <p className="card-eyebrow mono">In their words</p>
        <h2>Latest comments</h2>
        {comments.length > 0
          ? <ul className="comments">{comments.map((c, i) => <li key={i}>{c}</li>)}</ul>
          : <p className="muted">No comments yet. The last question is optional, so most people skip it.</p>}
      </div>
    </section>
  )
}
