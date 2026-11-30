/** The first-day checklist on Hoje ("As 5 vitórias do primeiro dia") until the salon gets its first real online booking. */

export interface SetupInput {
  services: number
  professionals: number
  openDays: number
  whatsapp: string | null
  depositCents: number
  mbway: string | null
  hasBookings: boolean
  marks: SetupMarks
  /** Phone alerts on for this salon on this device (lib/push.ts). */
  push?: boolean
  /** A test booking made ("Teste..." from /no-ar), or any booking. */
  testBooking?: boolean
  /** Clients on the salon's list (salon_clients), e.g. imported. */
  clients?: number
  /** A real client booked online (not a test). */
  realOnline?: boolean
}

/** Steps the app cannot check by itself; the owner ticks them, kept in the browser. */
export interface SetupMarks { poster?: boolean; bio?: boolean; google?: boolean; hidden?: boolean }

export interface SetupStep {
  id: string
  label: string
  done: boolean
  /** Why it matters, in one short line. */
  why?: string
  /** Where to go to do it: an app route, or a manual tick. */
  to?: string
  manual?: keyof SetupMarks
  /** 'base': setup the wizard usually already did (shown only while missing); 'vitoria': the first day's wins. */
  kind: 'base' | 'vitoria' | 'meta'
}

/**
 * "As 5 vitórias do primeiro dia": what turns a new salon into one that gets bookings, in order.
 * The basics from the wizard only show while something is missing. The last line is the goal:
 * a real client booking online.
 */
export function setupSteps(i: SetupInput): SetupStep[] {
  const depositOk = i.depositCents === 0 || (i.mbway ?? '').replace(/\D/g, '').length >= 9
  const base: SetupStep[] = [
    { id: 'servicos', label: 'Serviços e preços', done: i.services > 0, to: '/definicoes#servicos', kind: 'base' },
    { id: 'equipa', label: 'Equipa e horário', done: i.professionals > 0 && i.openDays > 0, to: '/definicoes', kind: 'base' },
    { id: 'whatsapp', label: 'WhatsApp do salão', done: (i.whatsapp ?? '').replace(/\D/g, '').length >= 9, to: '/definicoes', kind: 'base' },
    { id: 'sinal', label: 'Número MB Way para o sinal', done: depositOk, to: '/definicoes', kind: 'base' },
  ]
  return [
    ...(base.some(b => !b.done) ? base : []),
    { id: 'avisos', label: 'Ligar os avisos no telemóvel', why: 'Sabe na hora quando alguém marca.', done: Boolean(i.push), to: '/no-ar', kind: 'vitoria' },
    { id: 'teste', label: 'Fazer uma marcação de teste', why: 'Veja o que o cliente vê e o aviso a chegar.', done: Boolean(i.testBooking || i.hasBookings), to: '/no-ar', kind: 'vitoria' },
    { id: 'clientes', label: 'Trazer os seus clientes', why: 'Importe a lista do programa antigo, do Excel ou dos contactos.', done: (i.clients ?? 0) > 0, to: '/importar', kind: 'vitoria' },
    { id: 'bio', label: 'Pôr o link no Instagram e no Google', why: 'É onde os clientes novos o procuram.', done: Boolean(i.marks.bio), to: '/mais#divulgar', manual: 'bio', kind: 'vitoria' },
    { id: 'poster', label: 'Imprimir o poster com QR para o balcão', why: 'Quem está na cadeira marca já a próxima visita.', done: Boolean(i.marks.poster), to: '/poster', manual: 'poster', kind: 'vitoria' },
    { id: 'marcacao', label: 'Primeira marcação online de um cliente', done: Boolean(i.realOnline), kind: 'meta' },
  ]
}

const KEY = 'cortecerto-setup:'
export function loadMarks(salonId: string): SetupMarks {
  try { return JSON.parse(localStorage.getItem(KEY + salonId) ?? '{}') as SetupMarks } catch { return {} }
}
export function saveMarks(salonId: string, marks: SetupMarks) {
  try { localStorage.setItem(KEY + salonId, JSON.stringify(marks)) } catch { /* private mode */ }
}
