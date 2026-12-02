import { hoursFor, type SalonHours } from './schedule'
import type { OpeningHours } from './slots'
import { quietPeriods, quietText, type Quiet } from './socialPlan'
import { upcoming, type Occasion } from './promos'
import { addDays, zonedToUtc } from './time'
import { salonAt } from './salonAt'

/**
 * "O seu dia": the email each salon owner gets every morning (worker/morning.ts, migration 0051).
 * Built by rules from the salon's own data, no AI: today's agenda, quiet hours worth a promotion,
 * a date coming up, and one idea for a post. Returns null on days with nothing worth saying.
 */

export interface MorningData {
  owner_email: string; name: string; slug: string; type: string; timezone: string; today: string
  hours: OpeningHours[]; pro_hours: (OpeningHours & { professional_id: string })[]
  pros: { id: string; name: string }[]
  bookings: { starts_at: string; ends_at: string; client_name: string; service: string; professional_id: string; price_cents: number | null; source: string }[]
  busy: { professional_id: string; starts_at: string; ends_at: string }[]
  birthdays: (string | null)[]
  promos: { title: string; weekdays: number[] | null; time_from: string | null; time_to: string | null; ends_on: string | null }[]
}

/** lines, then list, then after (lines below the list). */
export interface BriefSection { key: 'agenda' | 'calmas' | 'data' | 'post'; title: string; lines: string[]; list?: string[]; after?: string[]; button?: [string, string] }
export interface Brief { subject: string; intro: string; sections: BriefSection[] }

const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const hm = (d: Date, tz: string) => new Intl.DateTimeFormat('pt-PT', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)
/** "9h", "9h30". */
const short = (t: string) => { const [h, m] = t.split(':'); return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}` }
const weekdayOf = (d: string) => new Date(d + 'T12:00:00Z').getUTCDay()
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const euros = (c: number) => `${(c / 100).toFixed(2).replace('.', ',').replace(',00', '')} €`
const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const daysBetween = (a: string, b: string) => Math.round((new Date(b + 'T12:00:00Z').getTime() - new Date(a + 'T12:00:00Z').getTime()) / 86400000)

export function salonHours(d: MorningData): SalonHours {
  const byPro: SalonHours['byPro'] = {}
  for (const h of d.pro_hours) (byPro[h.professional_id] ??= []).push({ weekday: h.weekday, opens: h.opens, closes: h.closes })
  return { salon: d.hours, byPro }
}

/** Free windows of an hour or more left today, per professional, after `now`. */
export function freeGaps(d: MorningData, now: Date, minMin = 60): { pro: string; from: string; to: string }[] {
  const hours = salonHours(d), wd = weekdayOf(d.today), out: { pro: string; from: string; to: string; at: number }[] = []
  for (const p of d.pros) {
    const busy = d.busy.filter(b => b.professional_id === p.id).map(b => [new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()] as const).sort((a, b) => a[0] - b[0])
    for (const r of hoursFor(hours, p.id).filter(h => h.weekday === wd)) {
      let cur = Math.max(zonedToUtc(d.today, r.opens.slice(0, 5), d.timezone).getTime(), now.getTime())
      const end = zonedToUtc(d.today, r.closes.slice(0, 5), d.timezone).getTime()
      const push = (a: number, b: number) => { if (b - a >= minMin * 60000) out.push({ pro: p.name, from: hm(new Date(a), d.timezone), to: hm(new Date(b), d.timezone), at: a }) }
      for (const [s, e] of busy) {
        if (e <= cur || s >= end) continue
        if (s > cur) push(cur, Math.min(s, end))
        cur = Math.max(cur, e)
      }
      if (cur < end) push(cur, end)
    }
  }
  return out.sort((a, b) => a.at - b.at).map(({ pro, from, to }) => ({ pro, from, to }))
}

/** Open today: someone in the team has hours on today's weekday. */
export function openToday(d: MorningData): boolean {
  const hours = salonHours(d), wd = weekdayOf(d.today)
  return d.pros.some(p => hoursFor(hours, p.id).some(h => h.weekday === wd))
}

/** A quiet period already covered by an active promotion on that weekday and those hours. */
function covered(q: Quiet, promos: MorningData['promos']): boolean {
  return promos.some(p => (!p.weekdays || p.weekdays.includes(q.weekday)) && (!p.ends_on || p.ends_on >= q.date)
    && (!p.time_from || !p.time_to || (toMin(p.time_from) < toMin(q.to) && toMin(p.time_to) > toMin(q.from))))
}

const IDEAS: Record<string, [string, string][]> = {
  barbearia: [
    ['Antes e depois', 'Duas fotos do mesmo cliente, de frente e de lado, com a mesma luz. Peça autorização.'],
    ['15 segundos de degradé', 'Um vídeo curto a acabar um degradé, com música do momento.'],
    ['A cadeira livre', 'Uma foto da cadeira com "Ainda há vagas hoje" e o link de marcação.'],
    ['Dica de barba', 'Como manter a barba entre visitas, em 3 passos.'],
    ['Conheça a equipa', 'Uma foto de quem trabalha consigo e o que mais gosta de fazer.'],
    ['O corte da semana', 'O corte mais pedido desta semana, com o nome do estilo.'],
    ['Pergunta nos stories', 'Uma sondagem: "Degradé baixo ou alto?". Dá conversa e lembra que existe.'],
  ],
  cabeleireiro: [
    ['Transformação', 'Antes e depois de uma cor ou de um corte, com a mesma luz.'],
    ['Dica de cuidado', 'Uma dica simples (proteção do calor, lavagem) em 2 frases ou num vídeo curto.'],
    ['Cor da estação', 'A cor que mais está a sair, numa foto de perto.'],
    ['Conheça a equipa', 'Uma foto de quem trabalha consigo e a especialidade de cada um.'],
    ['O produto favorito', 'O produto que usa mais e para que tipo de cabelo serve.'],
    ['Vagas de hoje', 'Um story com as horas livres de hoje e o link de marcação.'],
    ['Pergunta nos stories', 'Uma sondagem: "Franja: sim ou não?". Dá conversa e lembra que existe.'],
  ],
  unhas: [
    ['Nail art da semana', 'Foto de perto, com luz natural, das unhas mais bonitas da semana.'],
    ['Cores da estação', 'Três cores do expositor que estão a sair mais.'],
    ['Antes e depois', 'Mãos antes e depois da manicure, com a mesma luz.'],
    ['Dica de cuidado', 'Como fazer o gel durar mais, em 3 pontos.'],
    ['Vagas de hoje', 'Um story com as horas livres de hoje e o link de marcação.'],
    ['Vídeo do processo', '15 segundos de uma nail art a nascer, acelerado.'],
    ['Pergunta nos stories', 'Uma sondagem: "Nude ou vermelho?". Dá conversa e lembra que existe.'],
  ],
  pele: [
    ['Dica de cuidados', 'O que fazer antes e depois do tratamento, em 3 pontos.'],
    ['Mito ou verdade?', 'Um mito comum, desfeito em duas frases.'],
    ['O espaço', 'Uma foto calma da sala ou da cabine, pronta para receber.'],
    ['Conheça a equipa', 'Uma foto de quem trabalha consigo e a especialidade de cada um.'],
    ['Vagas de hoje', 'Um story com as horas livres de hoje e o link de marcação.'],
    ['O tratamento da semana', 'O tratamento mais pedido, para quem é e quanto tempo demora.'],
    ['Pergunta nos stories', 'Uma pergunta simples aos clientes, para dar conversa e lembrar que existe.'],
  ],
}
const family = (t: string) => IDEAS[t] ? t : ({ sobrancelhas: 'unhas', maquilhagem: 'cabeleireiro' } as Record<string, string>)[t] ?? (['depilacao', 'estetica', 'massagem', 'spa', 'quiropraxia', 'osteopatia', 'fisioterapia'].includes(t) ? 'pele' : 'barbearia')

/** One idea a day, turning over the list. */
export function postIdea(type: string, today: string): [string, string] {
  const list = IDEAS[family(type)]
  return list[Math.floor(new Date(today + 'T12:00:00Z').getTime() / 86400000) % list.length]
}

/** The next date worth a campaign, from tomorrow up to 10 days away. */
export function nextOccasion(today: string, type: string): Occasion | null {
  return upcoming(addDays(today, 1), type, 9)[0] ?? null
}

/** `always`: the admin's sample, sent even on a quiet day (never on a closed one). */
export function buildBrief(d: MorningData, appUrl: string, now: Date, always = false): Brief | null {
  if (!openToday(d)) return null
  const sections: BriefSection[] = []
  const at = salonAt({ name: d.name, type: d.type })
  const tz = d.timezone, n = d.bookings.length, multi = d.pros.length > 1
  const proName = (id: string) => d.pros.find(p => p.id === id)?.name ?? ''

  // 1. Today
  const agenda: BriefSection = { key: 'agenda', title: 'Hoje', lines: [], button: ['Abrir a agenda de hoje', `${appUrl}/painel`] }
  if (n > 0) {
    const first = hm(new Date(d.bookings[0].starts_at), tz), last = hm(new Date(d.bookings[n - 1].starts_at), tz)
    const total = d.bookings.reduce((s, b) => s + (b.price_cents ?? 0), 0)
    const online = d.bookings.filter(b => b.source === 'online').length
    agenda.lines.push(`${plural(n, 'marcação', 'marcações')}${n > 1 ? `, da primeira às ${short(first)} à última às ${short(last)}` : ` às ${short(first)}`}${online ? ` (${online} feita${online === 1 ? '' : 's'} online)` : ''}.${total > 0 ? ` Previsto: ${euros(total)}.` : ''}`)
    agenda.list = d.bookings.slice(0, 12).map(b => `${hm(new Date(b.starts_at), tz)} · ${b.client_name} · ${b.service}${multi ? ` · ${proName(b.professional_id)}` : ''}`)
    if (n > 12) agenda.list.push(`e mais ${n - 12}`)
  } else {
    agenda.lines.push('Ainda não há marcações para hoje.')
  }
  const gaps = freeGaps(d, now).slice(0, 4)
  agenda.after = []
  if (gaps.length) agenda.after.push(`Horas livres: ${gaps.map(g => `${short(g.from)}–${short(g.to)}${multi ? ` (${g.pro})` : ''}`).join(', ')}. Um story com estas horas e o link de marcação pode enchê-las.`)
  const birthdays = [...new Set(d.birthdays.filter((b): b is string => Boolean(b && b.trim())))]
  if (birthdays.length) agenda.after.push(`${birthdays.length === 1 ? 'Faz' : 'Fazem'} anos hoje: ${birthdays.slice(0, 5).join(', ')}${birthdays.length > 5 ? ` e mais ${birthdays.length - 5}` : ''}. Uma mensagem de parabéns, ou um vale de oferta, fica na memória.`)
  sections.push(agenda)

  // 2. Quiet hours this week
  const quiet = quietPeriods({
    today: d.today, pros: d.pros.map(p => p.id), hours: salonHours(d), tz, now, threshold: 0.3, max: 3,
    busy: d.busy.map(b => ({ professional_id: b.professional_id, start: new Date(b.starts_at), end: new Date(b.ends_at) })),
  }).filter(q => !covered(q, d.promos)).slice(0, 2)
  if (quiet.length) {
    const q = quiet[0]
    sections.push({
      key: 'calmas', title: 'Horas calmas esta semana',
      lines: ['Estas horas estão quase vazias. Uma promoção só nessas horas enche a agenda sem baixar o preço do resto da semana:'],
      list: quiet.map(x => `${quietText(x)}: ${Math.round(x.occupancy * 100)}% ocupado`),
      button: ['Criar a promoção', `${appUrl}/promocoes?horas=${q.date},${q.from},${q.to}`],
    })
  }

  // 3. A date coming up
  const occ = nextOccasion(d.today, d.type)
  if (occ) {
    const days = daysBetween(d.today, occ.date)
    sections.push({
      key: 'data', title: `${occ.name} daqui a ${plural(days, 'dia', 'dias')}`,
      lines: [occ.holiday ? `É feriado. ${occ.idea}: diga se está aberto e mostre as vagas.` : `Ideia de campanha: ${occ.idea}. ${days >= 7 ? 'Publique já, para os clientes marcarem a tempo.' : 'Ainda vai a tempo: publique hoje.'}`],
      button: ['Preparar a campanha', `${appUrl}/promocoes?data=${occ.date}`],
    })
  }

  // Nothing booked, no quiet hours worth a promotion and no date: a post idea alone is not worth an email.
  if (!always && n === 0 && !quiet.length && !occ && !birthdays.length) return null

  // 4. A post for today
  const [title, how] = postIdea(d.type, d.today)
  sections.push({ key: 'post', title: `Post de hoje: ${title}`, lines: [how], button: ['Abrir o Social Media Manager', `${appUrl}/promocoes`] })

  const subject = n > 0 ? `Hoje ${at}: ${plural(n, 'marcação', 'marcações')}` : quiet.length ? `Hoje ${at}: há horas para encher` : `Hoje ${at}`
  const wd = DAYS[weekdayOf(d.today)]
  return { subject, intro: `Bom dia! Eis o seu dia ${at} (${wd}), num minuto.`, sections }
}

/** "2026-12-03,14:00,17:00" from the email's "Criar a promoção" link, back into the quiet period. */
export function quietFromLink(v: string | null): Pick<Quiet, 'date' | 'weekday' | 'period' | 'from' | 'to'> | null {
  const m = /^(\d{4}-\d{2}-\d{2}),(\d{2}:\d{2}),(\d{2}:\d{2})$/.exec(v ?? '')
  if (!m || m[3] <= m[2]) return null
  const from = toMin(m[2])
  return { date: m[1], weekday: weekdayOf(m[1]), from: m[2], to: m[3], period: from < 13 * 60 ? 'manhã' : from < 17 * 60 ? 'tarde' : 'fim do dia' }
}
