import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Answers } from './survey'

const insert = vi.fn()
const from = vi.fn(() => ({ insert }))
const createClient = vi.fn(() => ({ from, auth: {} }))
vi.mock('@supabase/supabase-js', () => ({ createClient: (...args: unknown[]) => createClient(...(args as [])) }))

const configured = { downloadUrl: null, supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'key', proPrice: null }
const config = { ...configured }
vi.mock('../config', () => ({ config }))

const answers = { role: 'student' } as Answers

async function load() {
  vi.resetModules()
  return await import('./data')
}

beforeEach(() => {
  Object.assign(config, configured)
  insert.mockReset()
  from.mockClear()
  createClient.mockClear()
})

describe('submitResponse', () => {
  it('inserts the answers with the survey version', async () => {
    insert.mockResolvedValue({ error: null })
    const { submitResponse } = await load()
    expect(await submitResponse(answers)).toEqual({ ok: true })
    expect(from).toHaveBeenCalledWith('market_responses')
    expect(insert).toHaveBeenCalledWith({ answers, version: 1 })
  })
  it('reports a network failure as offline', async () => {
    insert.mockRejectedValue(new TypeError('Failed to fetch'))
    const { submitResponse } = await load()
    expect(await submitResponse(answers)).toEqual({ ok: false, error: 'offline' })
  })
  it('reports a database error as offline', async () => {
    insert.mockResolvedValue({ error: { code: '500', message: 'boom' } })
    const { submitResponse } = await load()
    expect(await submitResponse(answers)).toEqual({ ok: false, error: 'offline' })
  })
  it('does nothing without Supabase settings', async () => {
    config.supabaseUrl = null
    const { submitResponse } = await load()
    expect(await submitResponse(answers)).toEqual({ ok: false, error: 'not_configured' })
    expect(createClient).not.toHaveBeenCalled()
  })
})

describe('joinWaitlist', () => {
  it('stores a lower-cased, trimmed email with consent', async () => {
    insert.mockResolvedValue({ error: null })
    const { joinWaitlist } = await load()
    expect(await joinWaitlist('  Priya@Example.COM ', true)).toEqual({ ok: true })
    expect(from).toHaveBeenCalledWith('waitlist')
    expect(insert).toHaveBeenCalledWith({ email: 'priya@example.com', consent: true })
  })
  it('maps a unique-violation to duplicate', async () => {
    insert.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } })
    const { joinWaitlist } = await load()
    expect(await joinWaitlist('a@b.co', true)).toEqual({ ok: false, error: 'duplicate' })
  })
})

describe('reading results', () => {
  it('throws instead of reporting zero responses when the query fails', async () => {
    from.mockImplementationOnce((() => ({ select: () => ({ order: async () => ({ data: null, error: { message: 'boom' } }) }) })) as never)
    const { fetchResponses } = await load()
    await expect(fetchResponses()).rejects.toThrow()
  })

  it('throws instead of reporting an empty waitlist when the count fails', async () => {
    from.mockImplementationOnce((() => ({ select: async () => ({ count: null, error: { message: 'boom' } }) })) as never)
    const { waitlistCount } = await load()
    await expect(waitlistCount()).rejects.toThrow()
  })
})
