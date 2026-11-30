/**
 * "O seu mês com a CorteCerto": in the first days of each month, the owner sees on Hoje what the
 * app did last month, in euros and bookings (valueSummary over the visits of that month).
 */

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** The month before `today` (a "YYYY-MM-DD" date in the salon's time zone), or null after day 7. */
export function reportMonth(today: string): { key: string; label: string; from: string; to: string } | null {
  const [y, m, d] = today.split('-').map(Number)
  if (d > 7) return null
  const py = m === 1 ? y - 1 : y
  const pm = m === 1 ? 12 : m - 1
  const pad = (n: number) => String(n).padStart(2, '0')
  return { key: `${py}-${pad(pm)}`, label: MONTHS[pm - 1], from: `${py}-${pad(pm)}-01`, to: `${y}-${pad(m)}-01` }
}

/** The client's message asking for a Google review after a visit (sent by the salon, one tap). */
export function reviewMessage(clientName: string, salonName: string, url: string): string {
  const first = clientName.trim().split(/\s+/)[0]
  return `Olá${first ? ' ' + first : ''}! Obrigado pela visita ao ${salonName}. Se gostou, uma avaliação no Google ajuda-nos muito (é só um minuto): ${url}`
}
