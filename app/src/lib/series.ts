import { freeSlots, type Interval, type OpeningHours } from './slots'
import { addDays, dateInTz, formatTime } from './time'

/** Weeks between visits a client or salon can choose for a repeat booking. */
export const SERIES_WEEKS = [2, 3, 4, 5, 6, 8]
/** Most visits the salon itself can add at once (migration 0046). */
export const SALON_REPEAT_MAX = 12
/** Days after the planned day we look for a free time when that day is full or closed. */
const SHIFT_DAYS = 3

export type VisitNote = 'igual' | 'outra-hora' | 'outro-dia' | 'sem-vaga'
export interface PlannedVisit { date: string; start?: Date; note: VisitNote }

const minutesOf = (d: Date, tz: string) => {
  const [h, m] = formatTime(d, tz).split(':').map(Number)
  return h * 60 + m
}

/** The planned days: every `weeks` weeks after the first visit, `count` times. */
export function seriesDays(firstDate: string, weeks: number, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(firstDate, weeks * 7 * (i + 1)))
}

/**
 * Plans the later visits of a series: the same time as the first visit when it is free,
 * else the nearest free time that day, else the next days (up to 3). `busy` is the
 * professional's busy time over the whole period.
 */
export function planSeries(opts: {
  first: Date; weeks: number; count: number; tz: string; hours: OpeningHours[]
  durationMin: number; afterMin?: number; busy: Interval[]; now: Date
}): PlannedVisit[] {
  const { first, weeks, count, tz, hours, durationMin, afterMin = 0, now } = opts
  const want = minutesOf(first, tz)
  const busy = [...opts.busy]
  return seriesDays(dateInTz(first, tz), weeks, count).map(day => {
    for (let shift = 0; shift <= SHIFT_DAYS; shift++) {
      const date = addDays(day, shift)
      const slots = freeSlots({ date, tz, hours, durationMin, busy, now, afterMin })
      if (!slots.length) continue
      const best = slots.reduce((a, b) => Math.abs(minutesOf(b, tz) - want) < Math.abs(minutesOf(a, tz) - want) ? b : a)
      // Hold it, so a later visit of this series never lands on the same time.
      busy.push({ start: best, end: new Date(best.getTime() + (durationMin + afterMin) * 60000) })
      const note: VisitNote = shift > 0 ? 'outro-dia' : minutesOf(best, tz) === want ? 'igual' : 'outra-hora'
      return { date, start: best, note }
    }
    return { date: day, note: 'sem-vaga' as const }
  })
}

/** Messages for the errors create_booking_series reports per date. */
export const SERIES_ERRORS: Record<string, string> = {
  horario_ocupado: 'entretanto ficou ocupado',
  horario_curto: 'entretanto ficou ocupado',
  sala_ocupada: 'a sala já está ocupada',
  intervalo_curto: 'demasiado perto da primeira visita',
  horario_longe: 'é daqui a mais de um ano',
  horario_passado: 'já passou',
}

/** Messages for errors that stop the whole series. */
export const SERIES_FATAL: Record<string, string> = {
  repeticoes_a_mais: 'Já tem o máximo de visitas seguidas que o salão aceita.',
  repetir_desligado: 'O salão não aceita marcações repetidas online. Fale com o salão.',
  repetir_nao_disponivel: 'Esta marcação não se pode repetir. Marque a próxima visita à parte.',
  marcacao_fechada: 'Esta marcação já não está ativa.',
}
