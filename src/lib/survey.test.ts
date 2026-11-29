import { describe, expect, it } from 'vitest'
import { FEATURES, parseRupees, SAFEGUARDS, SURVEY_VERSION, validateStep, WORKAROUNDS } from './survey'

describe('parseRupees', () => {
  it('reads plain, comma-grouped and rupee-prefixed amounts', () => {
    expect(parseRupees('499')).toBe(499)
    expect(parseRupees('₹1,499')).toBe(1499)
    expect(parseRupees(' 1,00,000 ')).toBe(100000)
  })
  it('rejects blanks, letters, zero, negatives and amounts over ₹1,00,000', () => {
    for (const bad of ['', '   ', 'abc', '12a', '0', '-50', '1000000', '100001']) expect(parseRupees(bad)).toBeNull()
  })
})

describe('validateStep', () => {
  it('needs a role on step 1', () => {
    expect(validateStep(1, {}).role).toBe('Pick the option closest to you.')
  })
  it('accepts a complete step 1', () => {
    expect(validateStep(1, { role: 'student', os: 'windows', hours: 6 })).toEqual({})
  })
  it('rejects impossible hours', () => {
    expect(validateStep(1, { role: 'student', os: 'windows', hours: 20 }).hours).toBe('Between 0 and 16 hours.')
  })
  it('needs at least one workaround on step 2', () => {
    expect(validateStep(2, { frequency: 'weekly', workarounds: [], painScore: 3 }).workarounds).toBe('Pick at least one.')
  })
  it('accepts rising prices on step 4', () => {
    expect(validateStep(4, { price: { tooCheap: 99, bargain: 299, expensive: 699, tooExpensive: 1499 } })).toEqual({})
  })
  it('accepts equal neighbouring prices', () => {
    expect(validateStep(4, { price: { tooCheap: 99, bargain: 99, expensive: 699, tooExpensive: 699 } })).toEqual({})
  })
  it('rejects prices out of order', () => {
    expect(validateStep(4, { price: { tooCheap: 299, bargain: 99, expensive: 699, tooExpensive: 1499 } }).price).toBe(
      'Each amount should be at least the one before it: too cheap ≤ bargain ≤ expensive ≤ too expensive.',
    )
  })
  it('asks for all four prices', () => {
    expect(validateStep(4, {}).price).toBe('Enter all four amounts in rupees.')
  })
  it('caps feature picks at three on step 5', () => {
    expect(validateStep(5, { model: 'yearly', useIfFree: 4, payAtBargain: 3, topFeatures: ['a', 'b', 'c', 'd'] }).topFeatures).toBe('Pick up to 3.')
  })
  it('caps the comment at 1,000 characters', () => {
    expect(validateStep(5, { model: 'yearly', useIfFree: 4, payAtBargain: 3, topFeatures: ['a'], comment: 'x'.repeat(1001) }).comment).toBe(
      'Keep it under 1,000 characters.',
    )
  })
})

it('ships the option lists and version the survey depends on', () => {
  expect(SURVEY_VERSION).toBe(1)
  expect(WORKAROUNDS).toHaveLength(6)
  expect(SAFEGUARDS).toContain('Nothing leaves my laptop')
  expect(FEATURES).toContain('Search by describing what I saw')
})
