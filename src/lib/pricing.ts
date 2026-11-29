/** Van Westendorp price sensitivity: where four cumulative answer curves cross. */
import type { PriceAnswers } from './survey'

export const MIN_RESPONSES = 30

export interface Curves {
  prices: number[]
  tooCheap: number[]
  cheap: number[]
  expensive: number[]
  tooExpensive: number[]
}

export interface PricePoints {
  n: number
  /** Optimal price point: as many say "too cheap" as "too expensive". */
  opp: number | null
  /** Indifference price point: as many say "a bargain" as "expensive". */
  ipp: number | null
  /** Point of marginal cheapness: the low end of the acceptable range. */
  pmc: number | null
  /** Point of marginal expensiveness: the high end of the acceptable range. */
  pme: number | null
  enough: boolean
}

/** The first x where a − b reaches zero or changes sign, interpolated linearly between grid points. */
export function crossing(xs: number[], a: number[], b: number[]): number | null {
  for (let i = 0; i < xs.length; i++) {
    const d = a[i] - b[i]
    if (d === 0) return xs[i]
    if (i > 0) {
      const prev = a[i - 1] - b[i - 1]
      if (prev !== 0 && Math.sign(prev) !== Math.sign(d)) {
        return xs[i - 1] + ((xs[i] - xs[i - 1]) * prev) / (prev - d)
      }
    }
  }
  return null
}

export function vanWestendorp(rows: PriceAnswers[]): { curves: Curves; points: PricePoints } {
  const n = rows.length
  const prices = [...new Set(rows.flatMap(r => [r.tooCheap, r.bargain, r.expensive, r.tooExpensive]))].sort((x, y) => x - y)
  const share = (test: (r: PriceAnswers) => boolean) => rows.filter(test).length / n
  const curves: Curves = {
    prices,
    tooCheap: prices.map(p => share(r => r.tooCheap >= p)),
    cheap: prices.map(p => share(r => r.bargain >= p)),
    expensive: prices.map(p => share(r => r.expensive <= p)),
    tooExpensive: prices.map(p => share(r => r.tooExpensive <= p)),
  }
  const notCheap = curves.cheap.map(v => 1 - v)
  const notExpensive = curves.expensive.map(v => 1 - v)
  const points: PricePoints = n
    ? {
        n,
        opp: crossing(prices, curves.tooCheap, curves.tooExpensive),
        ipp: crossing(prices, curves.cheap, curves.expensive),
        pmc: crossing(prices, curves.tooCheap, notCheap),
        pme: crossing(prices, curves.tooExpensive, notExpensive),
        enough: n >= MIN_RESPONSES,
      }
    : { n: 0, opp: null, ipp: null, pmc: null, pme: null, enough: false }
  return { curves, points }
}
