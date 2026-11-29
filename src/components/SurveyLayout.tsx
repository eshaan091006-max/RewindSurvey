import { Outlet } from 'react-router-dom'
import { config } from '../config'
import { Mark } from './Mark'

const main = config.mainUrl ?? '/'

export function SurveyLayout() {
  return (
    <div className="shell">
      <header className="topbar">
        <a href={main} className="brand" aria-label="Rewind home">
          <Mark size={26} />
          <span>Rewind</span>
          <span className="brand-tag mono">survey</span>
        </a>
        <a className="topbar-link" href={main}>About Rewind ↗</a>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="footer">
        <p>Built by Eshaan Sinha &amp; Abhinav Kumar, St. Xavier's College, Mumbai. Answers are anonymous.</p>
        <p>
          <a href={`${config.mainUrl ?? ''}/privacy`}>Privacy policy</a>
        </p>
      </footer>
    </div>
  )
}
