import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toCsv } from '../lib/csv'
import type { Answers } from '../lib/survey'

const data = {
  getSession: vi.fn(),
  isAdmin: vi.fn(),
  fetchResponses: vi.fn(),
  waitlistCount: vi.fn(),
  sendSignInLink: vi.fn(),
  signOut: vi.fn(),
}
vi.mock('../lib/data', () => ({
  getSession: () => data.getSession(),
  isAdmin: () => data.isAdmin(),
  fetchResponses: () => data.fetchResponses(),
  waitlistCount: () => data.waitlistCount(),
  sendSignInLink: (e: string) => data.sendSignInLink(e),
  signOut: () => data.signOut(),
}))

import { Results } from './Results'

const base: Answers = {
  role: 'student', os: 'windows', hours: 6, frequency: 'weekly', workarounds: ['Screenshots'], painScore: 3,
  trust: 'yes', safeguards: ['Nothing leaves my laptop'], price: { tooCheap: 99, bargain: 299, expensive: 699, tooExpensive: 1499 },
  model: 'yearly', useIfFree: 4, payAtBargain: 3, topFeatures: ['Works offline'], comment: '',
}
const responses = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    created_at: `2026-12-${String((i % 28) + 1).padStart(2, '0')}T10:00:00Z`,
    answers: { ...base, price: { tooCheap: 50 + i * 5, bargain: 200 + i * 10, expensive: 500 + i * 10, tooExpensive: 900 + i * 20 } },
  }))

const renderResults = () =>
  render(
    <MemoryRouter>
      <Results />
    </MemoryRouter>,
  )

beforeEach(() => {
  Object.values(data).forEach(f => f.mockReset())
  data.waitlistCount.mockResolvedValue(5)
})

describe('Results', () => {
  it('asks a signed-out visitor for an email to send a sign-in link', async () => {
    data.getSession.mockResolvedValue(null)
    data.sendSignInLink.mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    renderResults()
    await user.type(await screen.findByLabelText('Email'), 'owner@example.com')
    await user.click(screen.getByRole('button', { name: 'Send sign-in link' }))
    expect(data.sendSignInLink).toHaveBeenCalledWith('owner@example.com')
    expect(await screen.findByText(/check your inbox/i)).toBeInTheDocument()
  })

  it('shows no data to a signed-in account that is not an admin', async () => {
    data.getSession.mockResolvedValue({ email: 'someone@example.com', userId: 'u1' })
    data.isAdmin.mockResolvedValue(false)
    renderResults()
    expect(await screen.findByText('This page is for the Rewind team.')).toBeInTheDocument()
    expect(data.fetchResponses).not.toHaveBeenCalled()
  })

  it('warns when there are too few responses to set a price', async () => {
    data.getSession.mockResolvedValue({ email: 'owner@example.com', userId: 'u1' })
    data.isAdmin.mockResolvedValue(true)
    data.fetchResponses.mockResolvedValue(responses(12))
    renderResults()
    expect(await screen.findByText('12 responses')).toBeInTheDocument()
    expect(screen.getByText('Not enough responses yet: the price appears at 30.')).toBeInTheDocument()
    expect(screen.getByText('5 on the waitlist')).toBeInTheDocument()
  })

  it('shows the four price points in rupees from 30 responses', async () => {
    data.getSession.mockResolvedValue({ email: 'owner@example.com', userId: 'u1' })
    data.isAdmin.mockResolvedValue(true)
    data.fetchResponses.mockResolvedValue(responses(30))
    renderResults()
    expect(await screen.findByText('30 responses')).toBeInTheDocument()
    for (const name of ['Optimal price', 'Indifference price', 'Lowest acceptable', 'Highest acceptable']) {
      expect(screen.getByText(name).closest('div')?.textContent).toMatch(/₹\s?[\d,]+/)
    }
  })

  it('downloads every response as CSV', async () => {
    data.getSession.mockResolvedValue({ email: 'owner@example.com', userId: 'u1' })
    data.isAdmin.mockResolvedValue(true)
    const rows = responses(3)
    data.fetchResponses.mockResolvedValue(rows)
    let blob: Blob | undefined
    URL.createObjectURL = vi.fn((b: Blob) => ((blob = b), 'blob:x'))
    URL.revokeObjectURL = vi.fn()
    const user = userEvent.setup()
    renderResults()
    await user.click(await screen.findByRole('button', { name: 'Download CSV' }))
    expect(await blob!.text()).toBe(toCsv(rows))
  })

  it('skips malformed rows instead of breaking the dashboard', async () => {
    data.getSession.mockResolvedValue({ email: 'owner@example.com', userId: 'u1' })
    data.isAdmin.mockResolvedValue(true)
    const bad = [
      { created_at: '2026-12-01T10:00:00Z', answers: {} },
      { created_at: '2026-12-01T10:00:00Z', answers: { ...base, topFeatures: 'Works offline' } },
      { created_at: '2026-12-01T10:00:00Z', answers: { ...base, price: { tooCheap: 900, bargain: 10, expensive: 20, tooExpensive: 30 } } },
    ]
    data.fetchResponses.mockResolvedValue([...responses(4), ...bad])
    renderResults()
    expect(await screen.findByText('4 responses')).toBeInTheDocument()
    expect(screen.getByText(/3 malformed responses skipped/)).toBeInTheDocument()
  })

  it('shows an error, not endless loading, when the results cannot be loaded', async () => {
    data.getSession.mockResolvedValue({ email: 'owner@example.com', userId: 'u1' })
    data.isAdmin.mockResolvedValue(true)
    data.fetchResponses.mockRejectedValue(new Error('network'))
    renderResults()
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the results")
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
