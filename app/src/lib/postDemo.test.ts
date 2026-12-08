import { expect, it } from 'vitest'
import { demoPost } from './postDemo'

const base = { type: 'barbearia', salon: 'Barbearia do Rui', service: 'Corte', weekday: 2, period: 1 as const, offer: { kind: 'percentagem' as const, percent: 20 }, phrase: 0, today: '2026-12-08', link: 'cortecerto.pt/s/exemplo' }

it('writes the post the app would write for a quiet afternoon', () => {
  const p = demoPost(base)
  expect(p.badge).toBe('-20%')
  expect(p.headline).toBe('Corte -20%')
  expect(p.when).toBe('Terças, 14h–18h')
  expect(p.caption).toContain('-20% em corte')
  expect(p.caption).toContain('cortecerto.pt/s/exemplo')
  expect(p.caption).not.toMatch(/\{(oferta|quando|salao|link)\}/)
  expect(p.tags).toContain('#barbearia')
})

it('cycles through the phrases and takes amounts off in euros', () => {
  const a = demoPost(base), b = demoPost({ ...base, phrase: 1 }), back = demoPost({ ...base, phrase: a.phrases })
  expect(b.caption).not.toBe(a.caption)
  expect(back.caption).toBe(a.caption)
  expect(demoPost({ ...base, offer: { kind: 'montante', amount_cents: 500 } }).badge).toBe('-5 €')
})
