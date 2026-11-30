import { describe, expect, it } from 'vitest'
import { stopSignature, tipEmail, tipFor, type TipClaim } from '../../../worker/tips'

const base: TipClaim = { owner_email: 'dono@x.pt', salon_name: 'Barba e Beer', slug: 'barba-e-beer', kind: 'dia0', trial_ends_at: '2026-12-30T10:00:00Z',
  bookings: 6, online: 4, clients: 30, services: 3, push: true, price_cents: 1990 }

describe('trial tips (worker/tips.ts)', () => {
  it('has a tip for every day, each with a button into the panel', () => {
    for (const kind of ['dia0', 'dia1', 'dia3', 'dia7', 'dia14', 'dia21', 'dia27']) {
      const t = tipFor({ ...base, kind }, 'https://cortecerto.pt')
      expect(t.subject.length).toBeGreaterThan(5)
      expect(t.button[1]).toMatch(/^https:\/\/cortecerto\.pt\//)
    }
  })
  it('puts the salon numbers and the price in the last tips', () => {
    const t = tipFor({ ...base, kind: 'dia27' }, 'https://cortecerto.pt')
    expect(t.lines.join(' ')).toContain('6 marcações, 4 feitas online')
    expect(t.lines.join(' ')).toContain('24,48 €')
  })
  it('changes day 3 when online bookings already came', () => {
    expect(tipFor({ ...base, kind: 'dia3', online: 0 }, '').subject).toBe('Onde os clientes novos o vão encontrar')
    expect(tipFor({ ...base, kind: 'dia3', online: 1 }, '').subject).toBe('Já tem 1 marcação online')
  })
  it('escapes the salon name and carries the stop link', () => {
    const e = tipEmail({ ...base, salon_name: '<b>Zé</b>' }, 'https://cortecerto.pt', 'https://cortecerto.pt/api/dicas-off?s=x&t=y')
    expect(e.html).not.toContain('<b>Zé</b>')
    expect(e.html).toContain('dicas-off')
    expect(e.text).toContain('dicas-off')
  })
  it('signs the stop link per salon', async () => {
    const a = await stopSignature('k', 's1'), b = await stopSignature('k', 's2')
    expect(a).toMatch(/^[0-9a-f]{24}$/)
    expect(a).not.toBe(b)
  })
})
