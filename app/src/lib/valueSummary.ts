import type { OpeningHours } from './slots'

/**
 * "O que a CorteCerto fez pelo seu salão" (Assinatura, and later the monthly report): what the app
 * did in euros and bookings, from the salon's own data. Test bookings ("Teste...") and cancelled ones
 * don't count. Shown to the owner only (money).
 */
export interface ValueBooking {
  created_at: string; starts_at: string; status: string; source?: string | null
  client_name: string; client_phone: string; price_cents?: number | null; reminder_sent_at?: string | null
}

export interface ValueSummary {
  bookings: number
  /** Made by clients on the booking page. */
  online: number
  /** Online bookings made while the salon was closed: calls it would have missed. */
  outOfHours: number
  /** What the online bookings are worth, at the price when booked. */
  onlineCents: number
  /** Reminders sent with one tap. */
  reminders: number
  /** Different clients who booked online. */
  onlineClients: number
}

const isTest = (b: ValueBooking) => /^teste/i.test(b.client_name.trim())

/** Hour and weekday of a moment in the salon's time zone. */
function localParts(iso: string, tz: string): { weekday: number; hm: string } {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const p = Object.fromEntries(f.formatToParts(new Date(iso)).map(x => [x.type, x.value]))
  return { weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), hm: `${p.hour}:${p.minute}` }
}

/** True when the salon was closed at that moment (no opening span that day covers it). */
export function wasClosed(iso: string, hours: OpeningHours[], tz: string): boolean {
  const { weekday, hm } = localParts(iso, tz)
  return !hours.some(h => h.weekday === weekday && h.opens.slice(0, 5) <= hm && hm < h.closes.slice(0, 5))
}

export function valueSummary(list: ValueBooking[], hours: OpeningHours[], tz = 'Europe/Lisbon'): ValueSummary {
  const real = list.filter(b => b.status !== 'cancelada' && !isTest(b))
  const online = real.filter(b => (b.source ?? 'online') === 'online')
  return {
    bookings: real.length,
    online: online.length,
    outOfHours: hours.length ? online.filter(b => wasClosed(b.created_at, hours, tz)).length : 0,
    onlineCents: online.filter(b => b.status !== 'faltou').reduce((s, b) => s + (b.price_cents ?? 0), 0),
    reminders: real.filter(b => b.reminder_sent_at).length,
    onlineClients: new Set(online.map(b => b.client_phone.replace(/\D/g, '').slice(-9))).size,
  }
}
