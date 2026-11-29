import { Link, Route, Routes } from 'react-router-dom'
import { SurveyLayout } from './components/SurveyLayout'
import { Results } from './pages/Results'
import { Survey } from './pages/Survey'

function NotFound() {
  return (
    <section className="page narrow">
      <h1>Nothing on the tape here</h1>
      <p>That page doesn't exist. <Link to="/">Go to the survey</Link>.</p>
    </section>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<SurveyLayout />}>
        <Route index element={<Survey />} />
        <Route path="results" element={<Results />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
