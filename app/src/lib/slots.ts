import { weekdayOf, zonedToUtc } from './time'

export interface OpeningHours { weekday: number; opens: string; closes: string }
export interface Interval { start: Date; end: Date }

/**
 * Free start times for one professional on one day.
 * Slots step every `stepMin` minutes and must fit the whole service before closing,
 * must not overlap a busy interval, and must start after `now`.
 */
export function freeSlots(opts: {
  date: string
  tz: string
  hours: OpeningHours[]
  durationMin: number
  busy: Interval[]
  now: Date
  stepMin?: number
  /** Minutes kept free after the service (its gap, migration 0039): must not overlap, may pass closing time. */
  afterMin?: number
  /** Any other condition on the time, e.g. a free room for services that need one. */
  ok?: (start: number, end: number) => boolean
}): Date[] {
  const { date, tz, hours, durationMin, busy, now, stepMin = 15, afterMin = 0, ok } = opts
  const wd = weekdayOf(date)
  const out: Date[] = []
  for (const h of hours.filter(h => h.weekday === wd).sort((a, b) => a.opens.localeCompare(b.opens))) {
    const open = zonedToUtc(date, h.opens.slice(0, 5), tz).getTime()
    const close = zonedToUtc(date, h.closes.slice(0, 5), tz).getTime()
    for (let t = open; t + durationMin * 60000 <= close; t += stepMin * 60000) {
      const end = t + (durationMin + afterMin) * 60000
      if (t <= now.getTime()) continue
      if (busy.some(b => t < b.end.getTime() && end > b.start.getTime())) continue
      if (ok && !ok(t, end)) continue
      out.push(new Date(t))
    }
  }
  return out
}

/**
 * Rooms and machines (migration 0039): is one of the rooms a service needs free between two times?
 * `needs` empty: the service needs none, always true.
 */
export function roomFree(needs: string[], busyRooms: { resource_id: string; start: Date; end: Date }[], start: number, end: number): boolean {
  if (!needs.length) return true
  return needs.some(r => !busyRooms.some(b => b.resource_id === r && start < b.end.getTime() && end > b.start.getTime()))
}
