/** The market viability survey: questions, answer shape and per-step validation. */

export const SURVEY_VERSION = 1

export type Role = 'student' | 'developer' | 'office' | 'other'
export type Os = 'windows' | 'macos' | 'linux' | 'chromeos'
export type Frequency = 'never' | 'monthly' | 'weekly' | 'few_weekly' | 'daily'
export type Trust = 'yes' | 'with_controls' | 'no'
export type Model = 'freemium' | 'one_time' | 'yearly'
export type Score = 1 | 2 | 3 | 4 | 5

/** Van Westendorp answers in rupees, for a one-year licence. */
export interface PriceAnswers {
  tooCheap: number
  bargain: number
  expensive: number
  tooExpensive: number
}

export interface Answers {
  role: Role
  os: Os
  hours: number
  frequency: Frequency
  workarounds: string[]
  painScore: Score
  trust: Trust
  safeguards: string[]
  price: PriceAnswers
  model: Model
  useIfFree: Score
  payAtBargain: Score
  topFeatures: string[]
  comment: string
}

export type Step = 1 | 2 | 3 | 4 | 5
export const STEPS: Step[] = [1, 2, 3, 4, 5]

export const ROLES: [Role, string][] = [
  ['student', 'Student'],
  ['developer', 'Developer or IT'],
  ['office', 'Office or business work'],
  ['other', 'Something else'],
]
export const OSES: [Os, string][] = [
  ['windows', 'Windows'],
  ['macos', 'macOS'],
  ['linux', 'Linux'],
  ['chromeos', 'ChromeOS'],
]
export const FREQUENCIES: [Frequency, string][] = [
  ['never', 'Never'],
  ['monthly', 'About once a month'],
  ['weekly', 'About once a week'],
  ['few_weekly', 'A few times a week'],
  ['daily', 'Every day'],
]
export const TRUSTS: [Trust, string][] = [
  ['yes', 'Yes'],
  ['with_controls', 'Only if I can pause it and choose what it skips'],
  ['no', 'No'],
]
export const MODELS: [Model, string][] = [
  ['freemium', 'Free, with paid extras'],
  ['one_time', 'Pay once'],
  ['yearly', 'Pay yearly'],
]
export const WORKAROUNDS = [
  'Browser history',
  'Screenshots',
  'Notes or bookmarks',
  'Search the web again',
  'Ask someone',
  'Give up',
]
export const SAFEGUARDS = [
  'Passwords, OTPs and card numbers hidden before saving',
  'Nothing leaves my laptop',
  'Pause and exclude apps',
  'History deletes itself after a set time',
  'Open source code',
]
export const FEATURES = [
  'Search by describing what I saw',
  'Privacy blackout',
  'Scrubbable timeline',
  'Works offline',
  'Light on battery and CPU',
  'Search in my own words and times ("yesterday afternoon")',
]

export const MAX_RUPEES = 100000
export const MAX_COMMENT = 1000

/** Rupees typed by a person ("499", "1,499", "₹1,00,000") as a number, or null if it isn't one
 * we can use: blank, not a number, zero or less, or above ₹1,00,000. */
export function parseRupees(text: string): number | null {
  const cleaned = text.replace(/[₹,\s]/g, '')
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null
  const value = Number(cleaned)
  return value > 0 && value <= MAX_RUPEES ? value : null
}

type Errors = Record<string, string>
const PICK = 'Pick the option closest to you.'
const PICK_SCORE = 'Pick a number from 1 to 5.'
const isScore = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5

/** Problems with one step's answers, by field. Empty when the step is complete. */
export function validateStep(step: Step, a: Partial<Answers>): Errors {
  const e: Errors = {}
  if (step === 1) {
    if (!a.role) e.role = PICK
    if (!a.os) e.os = PICK
    if (typeof a.hours !== 'number' || Number.isNaN(a.hours)) e.hours = 'Roughly how many hours?'
    else if (a.hours < 0 || a.hours > 16) e.hours = 'Between 0 and 16 hours.'
  } else if (step === 2) {
    if (!a.frequency) e.frequency = PICK
    if (!a.workarounds?.length) e.workarounds = 'Pick at least one.'
    if (!isScore(a.painScore)) e.painScore = PICK_SCORE
  } else if (step === 3) {
    if (!a.trust) e.trust = PICK
    if (!a.safeguards?.length) e.safeguards = 'Pick at least one.'
  } else if (step === 4) {
    const p = a.price
    const values = p ? [p.tooCheap, p.bargain, p.expensive, p.tooExpensive] : []
    if (values.length !== 4 || values.some(v => typeof v !== 'number' || !(v > 0) || v > MAX_RUPEES)) {
      e.price = 'Enter all four amounts in rupees.'
    } else if (values.some((v, i) => i > 0 && v < values[i - 1])) {
      e.price = 'Each amount should be at least the one before it: too cheap ≤ bargain ≤ expensive ≤ too expensive.'
    }
  } else {
    if (!a.model) e.model = PICK
    if (!isScore(a.useIfFree)) e.useIfFree = PICK_SCORE
    if (!isScore(a.payAtBargain)) e.payAtBargain = PICK_SCORE
    if (!a.topFeatures?.length) e.topFeatures = 'Pick at least one.'
    else if (a.topFeatures.length > 3) e.topFeatures = 'Pick up to 3.'
    if ((a.comment ?? '').length > MAX_COMMENT) e.comment = 'Keep it under 1,000 characters.'
  }
  return e
}

const strings = (v: unknown) => Array.isArray(v) && v.every(s => typeof s === 'string')
const oneOf = (options: [string, string][], v: unknown) => options.some(([key]) => key === v)

/** True only for a complete, well-formed set of answers. Rows are written straight to the database
 * by anyone holding the public key, so stored answers are checked again before they are analysed. */
export function isCompleteAnswers(a: unknown): a is Answers {
  if (!a || typeof a !== 'object') return false
  const x = a as Partial<Answers>
  if (![x.workarounds, x.safeguards, x.topFeatures].every(strings) || typeof x.comment !== 'string') return false
  if (!oneOf(ROLES, x.role) || !oneOf(OSES, x.os) || !oneOf(FREQUENCIES, x.frequency)) return false
  if (!oneOf(TRUSTS, x.trust) || !oneOf(MODELS, x.model)) return false
  return STEPS.every(step => Object.keys(validateStep(step, x)).length === 0)
}
