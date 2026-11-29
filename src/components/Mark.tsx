/** The Rewind mark: a rounded tile with a rewind glyph and a red record dot. */
export function Mark({ size = 28, rec = true }: { size?: number; rec?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden="true" className="mark">
      <rect x="2" y="2" width="48" height="48" rx="13" fill="var(--ink)" />
      <path d="M26 15v22L11 26zM39 15v22L24 26z" fill="var(--bg)" />
      {rec && <circle cx="45" cy="7" r="6" fill="var(--rec)" stroke="var(--bg)" strokeWidth="3" />}
    </svg>
  )
}
