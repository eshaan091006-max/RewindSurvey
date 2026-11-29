import { describe, expect, it } from 'vitest'
import { crossing, MIN_RESPONSES, vanWestendorp } from './pricing'

const rows = [
  [100, 200, 400, 800],
  [150, 250, 500, 900],
  [50, 150, 300, 600],
  [120, 300, 600, 1000],
].map(([tooCheap, bargain, expensive, tooExpensive]) => ({ tooCheap, bargain, expensive, tooExpensive }))

describe('crossing', () => {
  it('interpolates where two curves cross', () => {
    expect(crossing([100, 200], [1, 0], [0, 1])).toBe(150)
  })
  it('returns an exact grid point when the curves meet there', () => {
    expect(crossing([100, 200, 300], [1, 0.5, 0], [0, 0.5, 1])).toBe(200)
  })
  it('returns null when they never cross', () => {
    expect(crossing([100, 200], [1, 1], [0, 0])).toBeNull()
  })
})

describe('vanWestendorp', () => {
  it('builds falling "cheap" curves and rising "expensive" curves', () => {
    const { curves } = vanWestendorp(rows)
    expect(curves.prices[0]).toBe(50)
    expect(curves.tooCheap[0]).toBe(1)
    expect(curves.tooCheap.at(-1)).toBe(0)
    expect(curves.tooExpensive[0]).toBe(0)
    expect(curves.tooExpensive.at(-1)).toBe(1)
  })
  it('finds price points inside the answered range, in a sensible order', () => {
    const { points } = vanWestendorp(rows)
    expect(points.n).toBe(4)
    expect(points.opp!).toBeGreaterThanOrEqual(50)
    expect(points.opp!).toBeLessThanOrEqual(1000)
    expect(points.pmc!).toBeLessThanOrEqual(points.pme!)
    expect(points.ipp!).toBeGreaterThan(points.opp!)
  })
  it('flags fewer than 30 responses as not enough', () => {
    expect(MIN_RESPONSES).toBe(30)
    expect(vanWestendorp(rows).points.enough).toBe(false)
    expect(vanWestendorp(Array(30).fill(rows[0])).points.enough).toBe(true)
  })
  it('handles no responses', () => {
    const { points } = vanWestendorp([])
    expect(points).toEqual({ n: 0, opp: null, ipp: null, pmc: null, pme: null, enough: false })
  })
})
