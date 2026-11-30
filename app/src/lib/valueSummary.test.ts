import { expect, it } from 'vitest'
import { valueSummary, wasClosed, type ValueBooking } from './valueSummary'

const hours = [2, 3, 4, 5, 6].map(weekday => ({ weekday, opens: '09:00:00', closes: '19:00:00' }))
const bk = (o: Partial<ValueBooking>): ValueBooking => ({
  created_at: '2026-12-01T10:00:00Z', starts_at: '2026-12-02T10:00:00Z', status: 'confirmada', source: 'online',
  client_name: 'Ana', client_phone: '912345678', price_cents: 1200, reminder_sent_at: null, ...o,
})

it('knows when the salon was closed (Lisbon time)', () => {
  expect(wasClosed('2026-12-01T10:00:00Z', hours, 'Europe/Lisbon')).toBe(false) // Tuesday 10:00
  expect(wasClosed('2026-12-01T21:30:00Z', hours, 'Europe/Lisbon')).toBe(true) // Tuesday 21:30
  expect(wasClosed('2026-11-30T10:00:00Z', hours, 'Europe/Lisbon')).toBe(true) // Monday, closed
})

it('counts real bookings only, and what the online ones are worth', () => {
  const s = valueSummary([
    bk({}),
    bk({ created_at: '2026-12-01T22:00:00Z', client_phone: '+351 913 000 111', price_cents: 1800, reminder_sent_at: '2026-12-01T18:00:00Z' }),
    bk({ source: 'telefone', price_cents: 1200 }),
    bk({ status: 'cancelada' }),
    bk({ client_name: 'Teste aviso' }),
    bk({ status: 'faltou', client_phone: '912345678' }),
  ], hours)
  expect(s).toEqual({ bookings: 4, online: 3, outOfHours: 1, onlineCents: 3000, reminders: 1, onlineClients: 2 })
})
