import type { Curves, PricePoints } from '../lib/pricing'

const W = 760, H = 340, L = 56, R = 20, T = 24, B = 48

export const rupees = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`

/** Round amounts for the price axis (1, 2 or 5 times a power of ten), at most seven of them. */
export function niceTicks(lo: number, hi: number): number[] {
  const range = hi - lo
  if (!(range > 0)) return [lo]
  for (let mag = 10 ** Math.floor(Math.log10(range) - 1); ; mag *= 10) {
    for (const m of [1, 2, 5]) {
      const step = m * mag
      const first = Math.ceil(lo / step) * step
      if (Math.floor((hi - first) / step) + 1 <= 7) {
        const out: number[] = []
        for (let v = first; v <= hi + 1e-9; v += step) out.push(v)
        return out
      }
    }
  }
}

/** Van Westendorp chart: four cumulative curves over price, the acceptable range shaded, the
 * optimal and indifference prices marked. Drawn by hand so it stays light and on-brand. */
export function PriceChart({ curves, points }: { curves: Curves; points: PricePoints }) {
  const { prices } = curves
  if (prices.length < 2) return null
  const lo = prices[0], hi = prices.at(-1)!
  const x = (p: number) => L + ((p - lo) / (hi - lo || 1)) * (W - L - R)
  const y = (s: number) => T + (1 - s) * (H - T - B)
  const path = (vals: number[]) => prices.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(vals[i]).toFixed(1)}`).join(' ')
  const series = [
    { name: 'Too cheap', vals: curves.tooCheap, colour: '#3987e5', dash: '6 4' },
    { name: 'A bargain', vals: curves.cheap, colour: '#199e70', dash: '6 4' },
    { name: 'Getting expensive', vals: curves.expensive, colour: '#c98500', dash: '' },
    { name: 'Too expensive', vals: curves.tooExpensive, colour: '#d95926', dash: '' },
  ]
  const ticks = niceTicks(lo, hi)
  // The optimal and indifference prices are often close: each label gets its own row, and one
  // near the right edge reads leftwards from its line so it stays inside the chart.
  const markers = [
    { v: points.opp, label: 'Optimal' },
    { v: points.ipp, label: 'Indifference' },
  ].filter((m): m is { v: number; label: string } => m.v !== null)

  return (
    <figure className="price-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Price sensitivity curves from the survey">
        {points.pmc !== null && points.pme !== null && (
          <rect x={x(points.pmc)} y={T} width={Math.max(0, x(points.pme) - x(points.pmc))} height={H - T - B} fill="rgba(95,174,139,0.12)" />
        )}
        {[0, 0.25, 0.5, 0.75, 1].map(s => (
          <g key={s}>
            <line x1={L} x2={W - R} y1={y(s)} y2={y(s)} stroke="#26282f" />
            <text x={L - 10} y={y(s) + 4} textAnchor="end" fontSize="12" fill="#62656f">{Math.round(s * 100)}%</text>
          </g>
        ))}
        {ticks.map(p => (
          <text key={p} x={x(p)} y={H - B + 22} textAnchor="middle" fontSize="12" fill="#62656f">{rupees(p)}</text>
        ))}
        {series.map(s => (
          <path key={s.name} d={path(s.vals)} fill="none" stroke={s.colour} strokeWidth="2.2" strokeDasharray={s.dash} />
        ))}
        {markers.map(m => (
          <line key={m.label} x1={x(m.v)} x2={x(m.v)} y1={T} y2={H - B} stroke="#eceae4" strokeDasharray="3 3" />
        ))}
        {markers.map((m, i) => {
          const left = x(m.v) > W - R - 150
          return (
            <text key={m.label} className="marker" x={x(m.v) + (left ? -6 : 6)} y={T + 14 + i * 18} textAnchor={left ? 'end' : 'start'}
              fontSize="12" fill="#eceae4" stroke="#111216" strokeWidth="4" paintOrder="stroke">
              {`${m.label} ${rupees(m.v)}`}
            </text>
          )
        })}
      </svg>
      <figcaption>
        {series.map(s => (
          <span key={s.name} className="legend">
            <svg width="26" height="8" aria-hidden="true">
              <line x1="0" x2="26" y1="4" y2="4" stroke={s.colour} strokeWidth="2.2" strokeDasharray={s.dash} />
            </svg>
            {s.name}
          </span>
        ))}
        <span className="legend"><span className="swatch" /> Acceptable range</span>
      </figcaption>
    </figure>
  )
}
