import { mediaUrl } from './brand'
import { supabase } from './supabase'
import type { StyleCard } from './styleCatalog'

/** A salon's own style, as stored (migration 0048). Photos are paths in the salon-media bucket. */
export interface OwnStyle {
  id: string; salon_id: string; name: string; about: string; suits: string; upkeep: string
  minutes: number | null; tools: string; steps: string[]; video: string | null; service_id: string | null
  photos: string[]; photo_consent_at: string | null; active: boolean; position: number
}

/** Own styles are told apart from the app's cards by this prefix (bookings.style keeps it). */
export const OWN_PREFIX = 'casa-'
export const MAX_OWN_STYLES = 60
export const MAX_STYLE_PHOTOS = 3

/** The style as a card, so the strip, grid and sheet show it like the app's ones. */
export function ownCard(s: OwnStyle): StyleCard {
  return {
    id: OWN_PREFIX + s.id, name: s.name, types: [], about: s.about, suits: s.suits, upkeep: s.upkeep,
    minutes: s.minutes ?? 0, tools: s.tools, steps: s.steps, video: s.video ?? undefined,
    own: true, photos: s.photos.map(p => mediaUrl(p)!).filter(Boolean), serviceId: s.service_id,
  }
}

/** The salon's own styles, in its order. Before migration 0048 there are none. */
export async function loadOwnStyles(salonId: string, onlyActive = false): Promise<OwnStyle[]> {
  let q = supabase.from('salon_styles').select('*').eq('salon_id', salonId)
  if (onlyActive) q = q.eq('active', true)
  const { data, error } = await q.order('position').order('created_at')
  return error ? [] : (data ?? []) as OwnStyle[]
}

/** An id from a YouTube link or the id itself; null when it isn't one. */
export function youtubeId(text: string): string | null {
  const t = text.trim()
  if (!t) return null
  const m = t.match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{6,20})/)
  if (m) return m[1]
  return /^[A-Za-z0-9_-]{6,20}$/.test(t) ? t : null
}

export interface StyleDraft { about: string; suits: string; upkeep: string; minutes: number | null; tools: string; steps: string[] }

/**
 * Reads the AI's draft (worker/ai.ts 'style-draft'): one "Label: text" line per field and
 * the steps as lines starting with "-" or a number after "Passos:".
 */
export function parseDraft(text: string): StyleDraft {
  const out: StyleDraft = { about: '', suits: '', upkeep: '', minutes: null, tools: '', steps: [] }
  let inSteps = false
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/\*\*/g, '')
    if (!line) continue
    const m = line.match(/^(Sobre|Para quem|Dura|Tempo|Material|Passos)\s*:\s*(.*)$/i)
    if (m) {
      const key = m[1].toLowerCase(); const v = m[2].trim()
      inSteps = key === 'passos'
      if (key === 'sobre') out.about = v
      else if (key === 'para quem') out.suits = v
      else if (key === 'dura') out.upkeep = v
      else if (key === 'tempo') { const n = Number(v.match(/\d+/)?.[0]); out.minutes = n >= 5 && n <= 600 ? n : null }
      else if (key === 'material') out.tools = v
      else if (inSteps && v) out.steps.push(v)
      continue
    }
    if (inSteps) {
      const step = line.replace(/^(?:[-•*]|\d+[.)])\s*/, '').trim()
      if (step && out.steps.length < 15) out.steps.push(step)
    }
  }
  return out
}
