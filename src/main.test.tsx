import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

vi.mock('./config', () => ({ config: { supabaseUrl: null, supabaseAnonKey: null, mainUrl: 'https://rewind.example' } }))

import { AppRoutes } from './App'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

describe('survey site', () => {
  it('opens straight on the survey', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Help us shape Rewind')
    expect(screen.getByRole('region', { name: /waitlist/i })).toBeInTheDocument()
  })

  it.each(['/', '/results'])('renders %s with links back to the product site', path => {
    renderAt(path)
    expect(screen.getByRole('link', { name: /rewind home/i })).toHaveAttribute('href', 'https://rewind.example')
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', 'https://rewind.example/privacy')
    expect(screen.getByText('Answers are anonymous.')).toBeInTheDocument()
    expect(screen.queryByText(/built by/i)).toBeNull()
  })

  it('shows a 404 with a link back to the survey', () => {
    renderAt('/nope')
    expect(within(screen.getByRole('main')).getByRole('link', { name: /survey/i })).toHaveAttribute('href', '/')
  })
})
