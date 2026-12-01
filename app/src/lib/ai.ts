import { chosenSalonId } from './mySalon'
import { supabase } from './supabase'

/**
 * The AI features, as the pages call them. Each one goes to the Worker
 * (/api/ai/<id>, worker/ai.ts), which decides the model and checks access.
 * Until the AI is switched on the answer is "indisponivel" and the pages say
 * "Em breve", so every entry point can already be in place.
 */
export type AiFeature =
  | 'try-on' | 'before-after' | 'cut-suggestions' | 'reference-notes'
  | 'owner-assistant' | 'whatsapp-assistant' | 'review-reply' | 'weekly-report' | 'price-suggestions' | 'promo-caption' | 'social-plan' | 'style-draft'

/**
 * What is left of a limited feature (worker/ai.ts): `today` for this client (try-on: 4 per person
 * in 24 hours), `month` for the salon (try-on 50, before-after 200 per calendar month).
 */
export interface AiLeft { today?: number; dailyMax?: number; month?: number; monthlyMax?: number }

export interface AiResult { status: 'feito' | 'indisponivel' | 'limite' | 'erro' | 'quota'; text?: string; image?: string; message?: string; left?: AiLeft | null }

export const AI_FEATURES: { id: AiFeature; title: string; where: string; what: string; kind: 'text' | 'image' }[] = [
  { id: 'try-on', title: 'Antes e depois para o cliente', where: 'Página de marcação', what: 'O cliente tira uma selfie e vê o corte, a cor ou as unhas antes de marcar.', kind: 'image' },
  { id: 'before-after', title: 'Antes e depois no salão', where: 'Hoje, em cada marcação', what: 'A partir da foto "antes", mostra ao cliente o resultado esperado do serviço.', kind: 'image' },
  { id: 'cut-suggestions', title: 'Sugestões de corte', where: 'Página de marcação', what: 'Sugere estilos do seu catálogo ao cliente, com base no que procura.', kind: 'text' },
  { id: 'reference-notes', title: 'Notas a partir de uma foto', where: 'Clientes > ficha do cliente', what: 'O cliente mostra uma foto de referência e a IA escreve as notas técnicas para o profissional.', kind: 'text' },
  { id: 'owner-assistant', title: 'Assistente do salão', where: 'Mais > Assistente IA', what: 'Pergunte pelo seu dia, semana ou clientes, em português.', kind: 'text' },
  { id: 'weekly-report', title: 'Relatório semanal', where: 'Mais > Assistente IA', what: 'Resumo da semana com três números e uma ação concreta.', kind: 'text' },
  { id: 'review-reply', title: 'Respostas a avaliações Google', where: 'Mais > Assistente IA', what: 'Cole uma avaliação e receba uma resposta no tom do salão, para aprovar.', kind: 'text' },
  { id: 'promo-caption', title: 'Legendas para promoções', where: 'Mais > Promoções', what: 'Escreve a legenda do post de cada promoção, no tom do salão.', kind: 'text' },
  { id: 'social-plan', title: 'Ideias de posts da semana', where: 'Mais > Social Media Manager', what: 'Três ideias de posts com base nas horas calmas da agenda e nas datas que aí vêm.', kind: 'text' },
  { id: 'style-draft', title: 'Texto dos estilos da casa', where: 'Mais > Estilos', what: 'Escreve um rascunho da descrição e do passo a passo de um estilo vosso, para rever.', kind: 'text' },
  { id: 'price-suggestions', title: 'Sugestões de preço', where: 'Mais > Assistente IA', what: 'Intervalos indicativos para os seus serviços. O preço é sempre decisão sua.', kind: 'text' },
  { id: 'whatsapp-assistant', title: 'Assistente de WhatsApp', where: 'WhatsApp do salão', what: 'Responde aos clientes 24 horas e marca, muda e cancela na agenda real.', kind: 'text' },
]

/** Calls one AI feature. Salon features send the person's session; client features send the salon id. */
export async function runAi(feature: AiFeature, input: Record<string, unknown>, salonId?: string, quota = false): Promise<AiResult> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  try {
    const res = await fetch(`/api/ai/${feature}`, {
      method: 'POST',
      // X-Salon: the salon chosen in the panel, for owners with several (migration 0040).
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(token && chosenSalonId() ? { 'X-Salon': chosenSalonId()! } : {}) },
      body: JSON.stringify({ salon: salonId, input, ...(token ? {} : { device: deviceId() }), ...(quota ? { quota: true } : {}) }),
    })
    const body = await res.json().catch(() => null) as AiResult | null
    // An older Worker without /api/ai answers 404 without JSON: the feature is simply not there yet.
    if (!body) return { status: 'indisponivel', message: 'A IA ainda não está ligada. Em breve.' }
    return body
  } catch {
    return { status: 'erro', message: 'Sem ligação. Tente de novo.' }
  }
}

/** Only how many uses are left, without generating anything (null when the feature has no limit or the AI is off). */
export async function aiLeft(feature: AiFeature, salonId?: string): Promise<AiLeft | null> {
  const r = await runAi(feature, {}, salonId, true)
  return r.status === 'quota' ? r.left ?? null : null
}

/** How many more a person can make now: the smaller of today's and the salon's month. */
export function canMake(l: AiLeft): number {
  return Math.min(l.today ?? Infinity, l.month ?? Infinity)
}

const fotos = (n: number) => `${n} foto${n === 1 ? '' : 's'}`

/** The line under the button, in plain words. `who`: the client on the booking page, or the salon. */
export function leftText(l: AiLeft, who: 'client' | 'salon'): string {
  if (who === 'client') {
    if (l.month === 0) return 'As experiências com IA deste salão acabaram este mês. No salão mostram-lhe como fica.'
    if (l.today === 0) return `Já usou as ${fotos(l.dailyMax ?? 4)} de hoje. Amanhã pode experimentar de novo.`
    const n = canMake(l)
    return Number.isFinite(n) ? `Pode gerar mais ${fotos(n)} hoje${l.dailyMax ? ` (até ${l.dailyMax} por dia)` : ''}.` : ''
  }
  if (l.month === undefined) return ''
  if (l.month === 0) return `Já usou as ${fotos(l.monthlyMax ?? 0)} deste mês. No dia 1 o contador recomeça.`
  return `Restam ${fotos(l.month)} este mês, de ${l.monthlyMax}. No dia 1 o contador recomeça.`
}

/**
 * A random id this browser keeps, so the Worker can count a client's AI uses per day without
 * knowing who they are (worker/ai.ts, daily limit). Without storage it changes each time.
 */
export function deviceId(): string {
  const make = () => crypto.randomUUID()
  try {
    const saved = localStorage.getItem('cc-device')
    if (saved && /^[\w-]{8,64}$/.test(saved)) return saved
    const id = make()
    localStorage.setItem('cc-device', id)
    return id
  } catch { return make() }
}

/** Shrinks a photo in the browser before sending it (JPEG, longest side `max` px). */
export function photoToDataUrl(file: File, max = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('foto')) }
    img.src = url
  })
}
