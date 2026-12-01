import { expect, it } from 'vitest'
import { planSeries, seriesDays } from './series'

const tz = 'Europe/Lisbon' // UTC+0 in winter
const tueToSat = [2, 3, 4, 5, 6].map(weekday => ({ weekday, opens: '09:00', closes: '19:00' }))
const at = (date: string, h: number, m = 0) => new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`)
const now = at('2026-12-01', 8)

it('plans every N weeks after the first visit', () => {
  expect(seriesDays('2026-12-05', 4, 3)).toEqual(['2027-01-02', '2027-01-30', '2027-02-27'])
})

it('keeps the same time when it is free', () => {
  const plan = planSeries({ first: at('2026-12-05', 10), weeks: 4, count: 2, tz, hours: tueToSat, durationMin: 30, busy: [], now })
  expect(plan.map(p => [p.date, p.start?.toISOString(), p.note])).toEqual([
    ['2027-01-02', at('2027-01-02', 10).toISOString(), 'igual'],
    ['2027-01-30', at('2027-01-30', 10).toISOString(), 'igual'],
  ])
})

it('moves to the nearest free time that day, then to the next open day', () => {
  const busy = [
    { start: at('2027-01-02', 10), end: at('2027-01-02', 10, 30) },
    { start: at('2027-01-30', 9), end: at('2027-01-30', 19) }, // full day
  ]
  const plan = planSeries({ first: at('2026-12-05', 10), weeks: 4, count: 2, tz, hours: tueToSat, durationMin: 30, busy, now })
  expect(plan[0].note).toBe('outra-hora')
  expect([at('2027-01-02', 9, 30).getTime(), at('2027-01-02', 10, 30).getTime()]).toContain(plan[0].start!.getTime())
  // Saturday full, Sunday and Monday closed: Tuesday at 10:00.
  expect(plan[1]).toMatchObject({ date: '2027-02-02', note: 'outro-dia' })
  expect(plan[1].start?.toISOString()).toBe(at('2027-02-02', 10).toISOString())
})

it('reports a visit with no free time at all', () => {
  const plan = planSeries({ first: at('2026-12-05', 10), weeks: 2, count: 1, tz, hours: [], durationMin: 30, busy: [], now })
  expect(plan).toEqual([{ date: '2026-12-19', note: 'sem-vaga' }])
})
