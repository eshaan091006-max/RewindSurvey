import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const submitResponse = vi.fn()
const joinWaitlist = vi.fn()
vi.mock('../lib/data', () => ({ submitResponse: (...a: unknown[]) => submitResponse(...a), joinWaitlist: (...a: unknown[]) => joinWaitlist(...a) }))

import { Survey } from './Survey'

const renderSurvey = () =>
  render(
    <MemoryRouter>
      <Survey />
    </MemoryRouter>,
  )

const next = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Next' }))
const group = (name: RegExp) => screen.getByRole('group', { name })
type User = ReturnType<typeof userEvent.setup>

async function pick(user: User, label: string) {
  await user.click(screen.getByLabelText(label))
  await next(user)
}

async function score(user: User, question: RegExp, value: string) {
  await user.click(within(group(question)).getByLabelText(value))
  await next(user)
}

async function fillToPrice(user: User) {
  await pick(user, 'Student')
  await pick(user, 'Windows')
  await user.type(screen.getByLabelText(/hours a day/i), '6')
  await next(user)
  await pick(user, 'About once a week')
  await pick(user, 'Screenshots')
  await score(user, /how much does it cost you/i, '3')
  await pick(user, 'Only if I can pause it and choose what it skips')
  await pick(user, 'Nothing leaves my laptop')
}

async function fillPrices(user: User, values: string[]) {
  const labels = [/so cheap/i, /a bargain/i, /getting expensive/i, /too expensive/i]
  for (const [i, label] of labels.entries()) {
    await user.clear(screen.getByLabelText(label))
    await user.type(screen.getByLabelText(label), values[i])
  }
}

async function fillToEnd(user: User) {
  await fillToPrice(user)
  await fillPrices(user, ['99', '299', '699', '1499'])
  await next(user)
  await pick(user, 'Pay yearly')
  await score(user, /if it were free/i, '4')
  await score(user, /your bargain price/i, '3')
  await pick(user, 'Works offline')
}

beforeEach(() => {
  submitResponse.mockReset()
  joinWaitlist.mockReset()
  localStorage.clear()
})

describe('Survey', () => {
  it('stays on the first question and explains what is missing', async () => {
    const user = userEvent.setup()
    renderSurvey()
    await next(user)
    expect(screen.getByText('Pick the option closest to you.')).toBeInTheDocument()
    expect(screen.getByText(/Question 1 of 14/)).toBeInTheDocument()
  })

  it('blocks the price step when amounts are out of order', async () => {
    const user = userEvent.setup()
    renderSurvey()
    await fillToPrice(user)
    await fillPrices(user, ['299', '99', '699', '1499'])
    await next(user)
    expect(screen.getByText(/too cheap ≤ bargain ≤ expensive ≤ too expensive/)).toBeInTheDocument()
    expect(screen.getByText(/Question 9 of 14/)).toBeInTheDocument()
  })

  it('rejects amounts that are not rupees', async () => {
    const user = userEvent.setup()
    renderSurvey()
    await fillToPrice(user)
    await fillPrices(user, ['abc', '299', '699', '1499'])
    await next(user)
    expect(screen.getByText('Enter all four amounts in rupees.')).toBeInTheDocument()
  })

  it('sends the answers once even after two quick clicks', async () => {
    const user = userEvent.setup()
    let resolve: (v: unknown) => void = () => {}
    submitResponse.mockReturnValue(new Promise(r => (resolve = r)))
    renderSurvey()
    await fillToEnd(user)
    const send = screen.getByRole('button', { name: 'Send answers' })
    await user.click(send)
    await user.click(send)
    resolve({ ok: true })
    expect(await screen.findByText(/thank you/i)).toBeInTheDocument()
    expect(submitResponse).toHaveBeenCalledTimes(1)
    expect(submitResponse.mock.calls[0][0]).toMatchObject({
      role: 'student', hours: 6, price: { tooCheap: 99, bargain: 299, expensive: 699, tooExpensive: 1499 },
    })
  })

  it('keeps the answers and lets you retry when sending fails', async () => {
    const user = userEvent.setup()
    submitResponse.mockResolvedValue({ ok: false, error: 'offline' })
    renderSurvey()
    await fillToEnd(user)
    await user.click(screen.getByRole('button', { name: 'Send answers' }))
    expect(await screen.findByText("Couldn't send your answers. Check your connection and try again.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send answers' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByLabelText('Works offline')).toBeChecked()
  })

  it('validates and submits the waitlist', async () => {
    const user = userEvent.setup()
    renderSurvey()
    const box = screen.getByRole('region', { name: /waitlist/i })
    await user.type(within(box).getByLabelText('Your email'), 'priya@example.com')
    await user.click(within(box).getByRole('button', { name: 'Join the waitlist' }))
    expect(within(box).getByText('Tick the box so we can email you.')).toBeInTheDocument()
    expect(joinWaitlist).not.toHaveBeenCalled()

    joinWaitlist.mockResolvedValue({ ok: false, error: 'duplicate' })
    await user.click(within(box).getByRole('checkbox'))
    await user.click(within(box).getByRole('button', { name: 'Join the waitlist' }))
    // Same reply as a new sign-up, so the form can't be used to check who is on the list.
    expect(await within(box).findByText("You're on the list. We'll email you once, when Pro is ready.")).toBeInTheDocument()
    expect(joinWaitlist).toHaveBeenCalledWith('priya@example.com', true)
  })

  it('rejects an invalid waitlist email', async () => {
    const user = userEvent.setup()
    renderSurvey()
    const box = screen.getByRole('region', { name: /waitlist/i })
    await user.type(within(box).getByLabelText('Your email'), 'not-an-email')
    await user.click(within(box).getByRole('checkbox'))
    await user.click(within(box).getByRole('button', { name: 'Join the waitlist' }))
    expect(within(box).getByText('Enter a valid email address.')).toBeInTheDocument()
  })

  it('remembers a draft across a reload', async () => {
    const user = userEvent.setup()
    const first = renderSurvey()
    await user.click(screen.getByLabelText('Student'))
    first.unmount()
    renderSurvey()
    expect(screen.getByLabelText('Student')).toBeChecked()
  })

  it('still works when browser storage throws', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    renderSurvey()
    await user.click(screen.getByLabelText('Student'))
    expect(screen.getByLabelText('Student')).toBeChecked()
    spy.mockRestore()
  })
})

describe('Survey accessibility', () => {
  it('moves focus to the first unanswered question and ties the error to it', async () => {
    const user = userEvent.setup()
    renderSurvey()
    await next(user)
    const first = screen.getByLabelText('Student')
    expect(first).toHaveFocus()
    expect(first).toHaveAttribute('aria-invalid', 'true')
    expect(group(/which describes you best/i)).toHaveAccessibleDescription('Pick the option closest to you.')
  })

  it('ties a price error to the price inputs', async () => {
    const user = userEvent.setup()
    renderSurvey()
    await fillToPrice(user)
    await fillPrices(user, ['500', '100', '700', '900'])
    await next(user)
    expect(screen.getByLabelText(/so cheap/i)).toHaveFocus()
    expect(screen.getByLabelText(/a bargain/i)).toHaveAccessibleDescription(/at least the one before it/)
  })

  it('moves focus to the new question after Next', async () => {
    const user = userEvent.setup()
    renderSurvey()
    await pick(user, 'Student')
    expect(screen.getByRole('heading', { name: 'Which laptop do you use most?' })).toHaveFocus()
  })
})

describe('Survey keyboard', () => {
  it('picks an answer with its number key and moves on with Enter', async () => {
    const user = userEvent.setup()
    renderSurvey()
    await user.keyboard('2')
    expect(screen.getByLabelText('Developer or IT')).toBeChecked()
    await user.keyboard('{Enter}')
    expect(screen.getByText(/Question 2 of 14/)).toBeInTheDocument()
  })

  it('toggles checkboxes with number keys', async () => {
    const user = userEvent.setup()
    renderSurvey()
    await pick(user, 'Student')
    await pick(user, 'Windows')
    await user.type(screen.getByLabelText(/hours a day/i), '6{Enter}')
    await pick(user, 'About once a week')
    await user.keyboard('1')
    await user.keyboard('3')
    expect(screen.getAllByRole('checkbox').filter(c => (c as HTMLInputElement).checked)).toHaveLength(2)
  })

  it('goes back to the first unanswered question if something is missing at the end', async () => {
    const user = userEvent.setup()
    localStorage.setItem('rewind-market-draft-v2', JSON.stringify({ index: 13, answers: { role: 'student' } }))
    renderSurvey()
    await user.click(screen.getByRole('button', { name: 'Send answers' }))
    expect(screen.getByText(/Question 2 of 14/)).toBeInTheDocument()
    expect(submitResponse).not.toHaveBeenCalled()
  })
})
