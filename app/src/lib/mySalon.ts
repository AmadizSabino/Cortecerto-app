import { supabase, type Salon } from './supabase'
import { toRole, type Role } from './access'

export type { Role } from './access'
export interface MySalon { salon: Salon | null; role: Role; professionalId: string | null; all: SalonChoice[] }
/** One salon the person can open: one they own or work in (migration 0040). */
export interface SalonChoice { id: string; name: string; slug: string; role: Role }

/** The last salon opened on this device (localStorage): where a new window or the installed app opens. */
const KEY = 'cc-salao'
/** Set when someone has just signed in: Hoje asks which salon first, if they have more than one. */
const PICK = 'cc-escolher-salao'

/**
 * The salon chosen in this window. It is kept per window (sessionStorage), so the owner can have
 * one salon open in each window or tab at the same time; a new window starts on the last one used.
 * A ?salao= link (from a notification, or "Abrir noutra janela") wins.
 */
export function chosenSalonId(): string | null {
  try {
    const fromLink = new URLSearchParams(location.search).get('salao')
    if (fromLink && /^[0-9a-f-]{36}$/i.test(fromLink)) { chooseSalon(fromLink); return fromLink }
    return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY)
  } catch { return null }
}

export function chooseSalon(id: string) {
  try { sessionStorage.setItem(KEY, id); localStorage.setItem(KEY, id) } catch { /* private mode: stays on the first salon */ }
}

/** The last salon used on this device, to mark it in the list. */
export function lastSalonId(): string | null {
  try { return localStorage.getItem(KEY) } catch { return null }
}

/** After signing in: ask which salon (only matters with two or more). */
export function askSalonOnEntry() { try { sessionStorage.setItem(PICK, '1') } catch { /* nothing to remember */ } }
export function mustPickSalon(): boolean { try { return sessionStorage.getItem(PICK) === '1' } catch { return false } }
export function salonPicked() { try { sessionStorage.removeItem(PICK) } catch { /* nothing to forget */ } }

/** A link that opens the panel of one salon in a new window, next to the one already open. */
export const salonWindowLink = (id: string) => `/painel?salao=${id}`

/**
 * The salon the signed-in person is working on. Since migration 0040 an owner can have several
 * salons (and someone can also work in another salon's team): the one chosen on this device,
 * else the first. Before 0040: the one salon, as before (owners directly; team members through
 * migration 0013, which also accepts a pending invite on their first sign-in).
 */
export async function loadMySalon(userId: string): Promise<MySalon> {
  const mine = await supabase.rpc('my_salons')
  if (!mine.error) {
    let rows = (mine.data ?? []) as { salon_id: string; role: string; professional_id: string | null; name: string; slug: string }[]
    if (!rows.length) {
      await supabase.rpc('accept_invites')
      const again = await supabase.rpc('my_salons')
      rows = (again.data ?? []) as typeof rows
    }
    const all = rows.map(r => ({ id: r.salon_id, name: r.name, slug: r.slug, role: toRole(r.role) }))
    const chosen = chosenSalonId()
    const row = rows.find(r => r.salon_id === chosen) ?? rows[0]
    if (!row) return { salon: null, role: 'dono', professionalId: null, all }
    // A choice from another account on this device: forget it, so notifications and AI use this salon.
    if (chosen && chosen !== row.salon_id) chooseSalon(row.salon_id)
    const { data: s } = await supabase.from('salons').select('*').eq('id', row.salon_id).maybeSingle()
    return { salon: s, role: toRole(row.role), professionalId: row.professional_id, all }
  }
  // Before migration 0040.
  const { data: own } = await supabase.from('salons').select('*').eq('owner_id', userId).limit(1).maybeSingle()
  if (own) return { salon: own, role: 'dono', professionalId: null, all: [{ id: own.id, name: own.name, slug: own.slug, role: 'dono' }] }
  await supabase.rpc('accept_invites') // fails quietly before the migration
  const { data, error } = await supabase.rpc('my_salon')
  const row = !error ? (data ?? [])[0] as { salon_id: string; role: string; professional_id: string | null } | undefined : undefined
  if (!row) return { salon: null, role: 'dono', professionalId: null, all: [] }
  const { data: s } = await supabase.from('salons').select('*').eq('id', row.salon_id).maybeSingle()
  return { salon: s, role: toRole(row.role), professionalId: row.professional_id, all: s ? [{ id: s.id, name: s.name, slug: s.slug, role: toRole(row.role) }] : [] }
}
