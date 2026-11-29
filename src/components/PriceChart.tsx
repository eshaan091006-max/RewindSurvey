import type { Curves, PricePoints } from '../lib/pricing'

const W = 760, H = 340, L = 56, R = 20, T = 24, B = 48

export const rupees = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`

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
    { name: 'Too cheap', vals: curves.tooCheap, colour: '#ff8a7e', dash: '6 4' },
    { name: 'A bargain', vals: curves.cheap, colour: '#ffb547', dash: '6 4' },
    { name: 'Getting expensive', vals: curves.expensive, colour: '#ffb547', dash: '' },
    { name: 'Too expensive', vals: curves.tooExpensive, colour: '#ff8a7e', dash: '' },
  ]
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)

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
        {[
          { v: points.opp, label: 'Optimal' },
          { v: points.ipp, label: 'Indifference' },
        ].map(m =>
          m.v === null ? null : (
            <g key={m.label}>
              <line x1={x(m.v)} x2={x(m.v)} y1={T} y2={H - B} stroke="#eceae4" strokeDasharray="3 3" />
              <text x={x(m.v) + 6} y={T + 14} fontSize="12" fill="#eceae4">{`${m.label} ${rupees(m.v)}`}</text>
            </g>
          ),
        )}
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
