import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('rewrites every path to index.html so deep links work', () => {
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'))
  expect(v.rewrites).toContainEqual({ source: '/(.*)', destination: '/index.html' })
})
