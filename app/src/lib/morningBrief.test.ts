import { describe, expect, it } from 'vitest'
import { buildBrief, freeGaps, nextOccasion, postIdea, quietFromLink, type MorningData } from './morningBrief'
import { morningEmail } from '../../../worker/morning'

// Thursday 3 December 2026, in Lisbon (UTC+0 in winter). Open Tue–Sat 9:00–19:00.
const week = [2, 3, 4, 5, 6].map(weekday => ({ weekday, opens: '09:00:00', closes: '19:00:00' }))
const at = (t: string, day = '2026-12-03') => `${day}T${t}:00Z`
const base: MorningData = {
  owner_email: 'dono@x.pt', name: 'Barba e Beer', slug: 'barba-e-beer', type: 'barbearia', timezone: 'Europe/Lisbon', today: '2026-12-03',
  hours: week, pro_hours: [], pros: [{ id: 'p1', name: 'Zé' }],
  bookings: [
    { starts_at: at('09:30'), ends_at: at('10:00'), client_name: 'Rui', service: 'Corte', professional_id: 'p1', price_cents: 1500, source: 'online' },
    { starts_at: at('15:00'), ends_at: at('16:00'), client_name: 'Ana', service: 'Corte + barba', professional_id: 'p1', price_cents: 2200, source: 'salao' },
  ],
  busy: [], birthdays: ['Marta', null], promos: [],
}
base.busy = base.bookings.map(b => ({ professional_id: b.professional_id, starts_at: b.starts_at, ends_at: b.ends_at }))
const now = new Date('2026-12-03T08:00:00Z')

describe('morning email (morningBrief.ts)', () => {
  it('sums up today: count, times, total, gaps and birthdays', () => {
    const b = buildBrief(base, 'https://cortecerto.pt', now)!
    expect(b.subject).toBe('Hoje na barbearia Barba e Beer: 2 marcações')
    const today = b.sections[0]
    expect(today.lines[0]).toBe('2 marcações, da primeira às 9h30 à última às 15h (1 feita online). Previsto: 37 €.')
    expect(today.list).toEqual(['09:30 · Rui · Corte', '15:00 · Ana · Corte + barba'])
    expect(today.after![0]).toContain('Horas livres: 10h–15h, 16h–19h')
    expect(today.after![1]).toContain('Faz anos hoje: Marta')
  })

  it('finds free gaps of an hour or more after now', () => {
    expect(freeGaps(base, new Date('2026-12-03T16:30:00Z'))).toEqual([{ pro: 'Zé', from: '16:30', to: '19:00' }])
  })

  it('suggests a promotion for quiet hours, with a link that opens the form filled in', () => {
    const b = buildBrief(base, 'https://cortecerto.pt', now)!
    const q = b.sections.find(s => s.key === 'calmas')!
    expect(q.list!.length).toBeGreaterThan(0)
    const link = new URL(q.button![1])
    expect(link.pathname).toBe('/promocoes')
    expect(quietFromLink(link.searchParams.get('horas'))).toMatchObject({ weekday: expect.any(Number) })
  })

  it('leaves out quiet hours already covered by a promotion', () => {
    const b = buildBrief({ ...base, promos: [{ title: 'Tudo -10%', weekdays: null, time_from: null, time_to: null, ends_on: null }] }, 'https://cortecerto.pt', now)!
    expect(b.sections.find(s => s.key === 'calmas')).toBeUndefined()
  })

  it('brings the next date with a campaign idea', () => {
    expect(nextOccasion('2026-12-03', 'barbearia')).toMatchObject({ name: 'Época de Natal', date: '2026-12-05' })
    const b = buildBrief(base, 'https://cortecerto.pt', now)!
    expect(b.sections.find(s => s.key === 'data')!.title).toBe('Época de Natal daqui a 2 dias')
  })

  it('has a post idea every day, changing day to day', () => {
    expect(postIdea('barbearia', '2026-12-03')).not.toEqual(postIdea('barbearia', '2026-12-04'))
    expect(postIdea('spa', '2026-12-03')[0].length).toBeGreaterThan(3)
    expect(buildBrief(base, '', now)!.sections.slice(-1)[0].key).toBe('post')
  })

  it('sends nothing on a closed day', () => {
    expect(buildBrief({ ...base, today: '2026-12-07', bookings: [], busy: [] }, '', new Date('2026-12-07T08:00:00Z'))).toBeNull()
  })

  it('reads the link back, and refuses a bad one', () => {
    expect(quietFromLink('2026-12-03,14:00,17:00')).toEqual({ date: '2026-12-03', weekday: 4, from: '14:00', to: '17:00', period: 'tarde' })
    expect(quietFromLink('2026-12-03,17:00,14:00')).toBeNull()
    expect(quietFromLink('x')).toBeNull()
  })

  it('escapes names in the email and carries the stop link', () => {
    const b = buildBrief({ ...base, bookings: [{ ...base.bookings[0], client_name: '<b>Zé</b>' }] }, 'https://cortecerto.pt', now)!
    const e = morningEmail(b, 'Barba & Beer', 'https://cortecerto.pt/api/manha-off?s=x&t=y')
    expect(e.html).not.toContain('<b>Zé</b>')
    expect(e.html).toContain('Barba &amp; Beer')
    expect(e.html).toContain('manha-off')
    expect(e.text).toContain('manha-off')
  })
})
