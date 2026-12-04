import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('rewrites every path to index.html so deep links work', () => {
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'))
  expect(v.rewrites).toContainEqual({ source: '/(.*)', destination: '/index.html' })
})

it('sends security headers: no framing, no sniffing, and only our own scripts', () => {
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const headers = Object.fromEntries(v.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]))
  expect(v.headers[0].source).toBe('/(.*)')
  expect(headers['X-Frame-Options']).toBe('DENY')
  expect(headers['X-Content-Type-Options']).toBe('nosniff')
  expect(headers['Content-Security-Policy']).toContain("script-src 'self'")
  expect(headers['Content-Security-Policy']).toContain('https://*.supabase.co')
  expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'")
  expect(headers['Content-Security-Policy']).not.toContain('googleapis')
})
