import { expect, it } from 'vitest'
import type { Booking } from './supabase'
import { myNumbers } from './myNumbers'

let n = 0
const bk = (starts: string, status: Booking['status'], phone: string, pro = 'rui', name = 'Cliente'): Booking => ({
  id: `b${n++}`, starts_at: starts, ends_at: starts, client_name: name, client_phone: phone, consent_messages: true,
  status, deposit: 'nenhum', service_id: 'corte', professional_id: pro,
})
const now = new Date('2026-12-15T12:00:00Z')
const tz = 'Europe/Lisbon'

it('counts the month in visits, against last month up to the same day', () => {
  const all = [
    bk('2026-12-02T10:00:00Z', 'concluida', '911111111'),
    bk('2026-12-05T10:00:00Z', 'concluida', '922222222'),
    bk('2026-12-06T10:00:00Z', 'faltou', '933333333'),
    bk('2026-12-20T10:00:00Z', 'confirmada', '911111111'),
    bk('2026-12-07T10:00:00Z', 'concluida', '944444444', 'ana'), // someone else's
    bk('2026-11-10T10:00:00Z', 'concluida', '922222222'),
    bk('2026-11-25T10:00:00Z', 'concluida', '955555555'),
  ]
  const r = myNumbers(all, 'rui', tz, now)
  expect(r).toMatchObject({ done: 2, booked: 1, noShows: 1, lastMonthDone: 2, lastMonthSoFar: 1, clients: 2, newClients: 1, nextWeek: 1 })
  expect(r.byService).toEqual([{ id: 'corte', count: 2 }])
})

it('lists regulars who are late, with no booking ahead', () => {
  const regular = ['2026-07-01', '2026-08-01', '2026-09-01'].map(d => bk(`${d}T10:00:00Z`, 'concluida', '911000000', 'rui', 'Zé'))
  const onTime = ['2026-10-01', '2026-11-01', '2026-12-01'].map(d => bk(`${d}T10:00:00Z`, 'concluida', '922000000', 'rui', 'Rita'))
  const r = myNumbers([...regular, ...onTime], 'rui', tz, now)
  expect(r.regulars).toBe(2)
  // Zé comes every month and has not been back since September; Rita was here two weeks ago.
  expect(r.toContact).toEqual([{ name: 'Zé', phone: '911000000', consent: true, weeks: 15 }])
  // Once Zé has a booking ahead, he is no longer on the list.
  expect(myNumbers([...regular, ...onTime, bk('2026-12-20T10:00:00Z', 'pendente', '911000000', 'ana')], 'rui', tz, now).toContact).toEqual([])
})

it('works out how many clients booked again', () => {
  const all = [0, 1, 2, 3, 4].map(i => bk(`2026-11-${10 + i}T10:00:00Z`, 'concluida', `91000000${i}`))
  all.push(bk('2027-01-10T10:00:00Z', 'confirmada', '910000000'), bk('2027-01-11T10:00:00Z', 'pendente', '910000001', 'ana'))
  expect(myNumbers(all, 'rui', tz, now).rebookRate).toBeCloseTo(0.4)
  expect(myNumbers(all.slice(0, 3), 'rui', tz, now).rebookRate).toBeNull()
})

