import { expect, it } from 'vitest'
import { toCsv } from './csv'
import type { Answers } from './survey'

const sample: Answers = {
  role: 'student', os: 'windows', hours: 6, frequency: 'weekly', workarounds: ['Screenshots', 'Give up'],
  painScore: 3, trust: 'with_controls', safeguards: ['Nothing leaves my laptop'],
  price: { tooCheap: 99, bargain: 299, expensive: 699, tooExpensive: 1499 }, model: 'yearly',
  useIfFree: 4, payAtBargain: 3, topFeatures: ['Works offline'], comment: '',
}

it('writes a header and one row per response, lists joined with semicolons', () => {
  const lines = toCsv([{ created_at: '2026-12-01T10:00:00Z', answers: sample }]).split('\n')
  expect(lines[0]).toBe(
    'created_at,role,os,hours,frequency,workarounds,painScore,trust,safeguards,tooCheap,bargain,expensive,tooExpensive,model,useIfFree,payAtBargain,topFeatures,comment',
  )
  expect(lines[1]).toBe(
    '2026-12-01T10:00:00Z,student,windows,6,weekly,Screenshots;Give up,3,with_controls,Nothing leaves my laptop,99,299,699,1499,yearly,4,3,Works offline,',
  )
})

it('quotes fields holding commas, quotes or newlines', () => {
  const row = toCsv([{ created_at: '2026-12-01', answers: { ...sample, comment: 'said "hi", ok\nbye' } }]).split('\n').slice(1).join('\n')
  expect(row).toContain('"said ""hi"", ok\nbye"')
})

it('neutralises cells that a spreadsheet would run as a formula', () => {
  const row = toCsv([{ created_at: '2026-12-01', answers: { ...sample, comment: '=HYPERLINK("x")' } }]).split('\n')[1]
  expect(row).toContain("'=HYPERLINK")
})
