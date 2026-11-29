/** Survey responses as CSV, for a spreadsheet or `python -m evaluation`. */
import type { Answers } from './survey'

export const CSV_COLUMNS = [
  'created_at', 'role', 'os', 'hours', 'frequency', 'workarounds', 'painScore', 'trust', 'safeguards',
  'tooCheap', 'bargain', 'expensive', 'tooExpensive', 'model', 'useIfFree', 'payAtBargain', 'topFeatures', 'comment',
] as const

function cell(value: unknown): string {
  let s = Array.isArray(value) ? value.join(';') : String(value ?? '')
  // Anyone can type a survey comment; a cell starting with = + - @ would run as a formula in Excel.
  if (/^[=+\-@]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(rows: { created_at: string; answers: Answers }[]): string {
  const lines = rows.map(({ created_at, answers: a }) =>
    [
      created_at, a.role, a.os, a.hours, a.frequency, a.workarounds, a.painScore, a.trust, a.safeguards,
      a.price.tooCheap, a.price.bargain, a.price.expensive, a.price.tooExpensive,
      a.model, a.useIfFree, a.payAtBargain, a.topFeatures, a.comment,
    ].map(cell).join(','),
  )
  return [CSV_COLUMNS.join(','), ...lines].join('\n')
}
