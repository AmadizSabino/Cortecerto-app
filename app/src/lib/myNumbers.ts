import type { Booking } from './supabase'
import { waNumber } from './whatsapp'
import { addDays, dateInTz } from './time'

/**
 * "Os meus números": one professional's own month, in visits and clients, never in euros
 * (Francisco, 2026-12-01: commission money is for the owner only).
 */
export interface MyNumbers {
  done: number          // completed visits this month
  booked: number        // pending and confirmed still to come this month
  noShows: number
  cancelled: number
  lastMonthDone: number // whole last month
  lastMonthSoFar: number // last month up to the same day, for a fair comparison
  clients: number       // different clients seen this month
  newClients: number    // first ever visit with this professional, this month
  regulars: number      // 3+ visits with them in the last 6 months
  rebookRate: number | null // of visits in the last 60 days, share whose client booked again; null with too few
  nextWeek: number      // booked in the next 7 days
  byService: { id: string; count: number }[]
  toContact: { name: string; phone: string; consent: boolean; weeks: number }[]
}

const LIVE = new Set(['pendente', 'confirmada', 'concluida'])

export function myNumbers(all: Booking[], proId: string, tz: string, now: Date): MyNumbers {
  const today = dateInTz(now, tz)
  const month = today.slice(0, 7)
  const [y, m] = month.split('-').map(Number)
  const lastMonth = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
  const sameDayLast = `${lastMonth}-${today.slice(8)}`
  const day = (b: Booking) => dateInTz(new Date(b.starts_at), tz)
  const mine = all.filter(b => b.professional_id === proId)
  const inMonth = mine.filter(b => day(b).startsWith(month))
  const done = inMonth.filter(b => b.status === 'concluida')

  // Each client's completed visits with this professional, oldest first.
  const visits = new Map<string, Booking[]>()
  for (const b of mine) {
    if (b.status !== 'concluida') continue
    const k = waNumber(b.client_phone)
    if (!k) continue
    const list = visits.get(k) ?? []
    list.push(b); visits.set(k, list)
  }
  for (const list of visits.values()) list.sort((a, b) => a.starts_at.localeCompare(b.starts_at))

  // A later booking in the salon (with anyone) counts as booked again.
  const lastBooked = new Map<string, string>()
  for (const b of all) {
    if (!LIVE.has(b.status)) continue
    const k = waNumber(b.client_phone)
    if (k && (lastBooked.get(k) ?? '') < b.starts_at) lastBooked.set(k, b.starts_at)
  }

  const sixMonths = addDays(today, -183)
  const regularKeys = [...visits].filter(([, l]) => l.filter(b => day(b) >= sixMonths).length >= 3)

  const recent = mine.filter(b => b.status === 'concluida' && day(b) >= addDays(today, -60) && day(b) < today)
  const rebooked = recent.filter(b => (lastBooked.get(waNumber(b.client_phone)) ?? '') > b.starts_at)

  const byService = new Map<string, number>()
  for (const b of done) byService.set(b.service_id, (byService.get(b.service_id) ?? 0) + 1)

  // Regulars who are late: no booking ahead and more than 1.5 times their usual gap since the last visit.
  const nowIso = now.toISOString()
  const toContact = regularKeys.flatMap(([k, l]) => {
    if ((lastBooked.get(k) ?? '') > nowIso) return []
    const last = l[l.length - 1]
    const gaps = l.slice(1).map((b, i) => new Date(b.starts_at).getTime() - new Date(l[i].starts_at).getTime())
    const usual = gaps.reduce((s, g) => s + g, 0) / gaps.length
    const since = now.getTime() - new Date(last.starts_at).getTime()
    if (since < Math.max(usual * 1.5, 21 * 86_400_000)) return []
    return [{ name: last.client_name, phone: last.client_phone, consent: last.consent_messages, weeks: Math.floor(since / (7 * 86_400_000)), late: since / usual }]
  }).sort((a, b) => b.late - a.late).slice(0, 8).map(c => ({ name: c.name, phone: c.phone, consent: c.consent, weeks: c.weeks }))

  const firstVisit = new Map([...visits].map(([k, l]) => [k, day(l[0])]))
  const monthClients = new Set(done.map(b => waNumber(b.client_phone)).filter(Boolean))
  const nextWeekEnd = addDays(today, 7)

  return {
    done: done.length,
    booked: inMonth.filter(b => (b.status === 'pendente' || b.status === 'confirmada') && b.starts_at >= nowIso).length,
    noShows: inMonth.filter(b => b.status === 'faltou').length,
    cancelled: inMonth.filter(b => b.status === 'cancelada').length,
    lastMonthDone: mine.filter(b => b.status === 'concluida' && day(b).startsWith(lastMonth)).length,
    lastMonthSoFar: mine.filter(b => b.status === 'concluida' && day(b).startsWith(lastMonth) && day(b) <= sameDayLast).length,
    clients: monthClients.size,
    newClients: [...monthClients].filter(k => (firstVisit.get(k) ?? '').startsWith(month)).length,
    regulars: regularKeys.length,
    rebookRate: recent.length >= 5 ? rebooked.length / recent.length : null,
    nextWeek: mine.filter(b => (b.status === 'pendente' || b.status === 'confirmada') && b.starts_at >= nowIso && day(b) < nextWeekEnd).length,
    byService: [...byService].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count).slice(0, 5),
    toContact,
  }
}

