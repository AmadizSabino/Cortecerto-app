/**
 * "Veja o seu salão em 1 minuto" (worker/setup.ts): a draft salon read by AI from a photo, text or link,
 * shown as a preview without an account and, after sign-up, poured into the salon wizard.
 * The draft lives only in this browser (localStorage) until the salon is created.
 */
import type { SalonType } from './onboarding'
import { deviceId } from './ai'

export interface DraftService { name: string; duration_min: number; price_cents: number | null }
export interface DraftHours { weekday: number; opens: string; closes: string }
export interface SetupDraft {
  name: string; type: SalonType; city: string; address: string; phone: string; about: string
  services: DraftService[]; hours: DraftHours[]; team: string[]; unclear: string
  /** The page style picked on the preview. */
  theme?: string
}

export type DraftAnswer = { status: 'feito'; draft: SetupDraft } | { status: 'limite' | 'indisponivel' | 'erro'; message: string }

export async function requestDraft(input: { image?: string; text?: string; link?: string; sector?: SalonType | null }): Promise<DraftAnswer> {
  try {
    const res = await fetch('/api/setup-draft', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, device: deviceId() }),
    })
    const data = await res.json().catch(() => null) as DraftAnswer | null
    if (data && typeof data === 'object' && 'status' in data) return data
    return { status: 'erro', message: 'Não foi possível ler agora. Tente de novo.' }
  } catch {
    return { status: 'erro', message: 'Sem ligação. Tente de novo.' }
  }
}

const KEY = 'cc-rascunho'
/** Kept for 7 days: long enough to sign up later the same week, short enough not to linger. */
const TTL = 7 * 86_400_000

export function saveDraft(d: SetupDraft) {
  try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), d })) } catch { /* private mode */ }
}
export function loadDraft(now = Date.now()): SetupDraft | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { at?: number; d?: SetupDraft } | null
    if (!raw?.d || !raw.at || now - raw.at > TTL || !Array.isArray(raw.d.services)) return null
    return raw.d
  } catch { return null }
}
export function clearDraft() { try { localStorage.removeItem(KEY) } catch { /* private mode */ } }

/** "12,50" for the wizard's price box; empty when the price could not be read (the salon fills it). */
export const priceText = (c: number | null) => c == null ? '' : (c / 100).toFixed(2).replace('.', ',')

/** The wizard's opening hours (one span per day) from the draft; null when the draft had none. */
export function draftDays(hours: DraftHours[]): { open: boolean; opens: string; closes: string }[] | null {
  if (!hours.length) return null
  return Array.from({ length: 7 }, (_, d) => {
    const spans = hours.filter(h => h.weekday === d)
    if (!spans.length) return { open: false, opens: '09:00', closes: '19:00' }
    // The wizard has one span a day: from the first opening to the last closing (lunch breaks go in Horários later).
    return { open: true, opens: spans.map(s => s.opens).sort()[0], closes: spans.map(s => s.closes).sort().reverse()[0] }
  })
}

/** Digits of a Portuguese mobile for WhatsApp, or empty. */
export function draftWhatsapp(phone: string): string {
  const d = phone.replace(/\D/g, '').replace(/^00351|^351/, '')
  return /^9\d{8}$/.test(d) ? d : ''
}
