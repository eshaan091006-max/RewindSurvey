/** Two spinning tape reels: the brand's motion motif. Stops under prefers-reduced-motion. */
export function Reels({ size = 64, speed = 6 }: { size?: number; speed?: number }) {
  const reel = (cx: number) => (
    <g className="reel" style={{ transformOrigin: `${cx}px 20px`, animationDuration: `${speed}s` }}>
      <circle cx={cx} cy="20" r="16" fill="var(--bg)" stroke="var(--muted)" strokeWidth="2" />
      {[0, 120, 240].map(a => (
        <line key={a} x1={cx} y1="20" x2={cx + 12 * Math.cos((a * Math.PI) / 180)} y2={20 + 12 * Math.sin((a * Math.PI) / 180)}
          stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" />
      ))}
      <circle cx={cx} cy="20" r="3" fill="var(--rec)" />
    </g>
  )
  return (
    <svg className="reels" width={size * 2} height={size * 0.62} viewBox="0 0 92 40" aria-hidden="true">
      <line x1="18" y1="34" x2="74" y2="34" stroke="var(--faint)" strokeWidth="1.5" />
      {reel(18)}
      {reel(74)}
    </svg>
  )
}
