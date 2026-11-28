import { supabase } from './supabase'
import { BUCKET as PUBLIC_BUCKET, removeMedia, shrink } from './brand'

export const hasCamera = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/**
 * Real photos of the work (migration 0040), not the AI simulation: the professional takes the "antes"
 * before starting and the "depois" at the end. They stay private on the client's card (bucket
 * "work-photos"); a manager can show a pair on the salon page once the client agreed.
 */
export const WORK_BUCKET = 'work-photos'

export interface WorkPhoto {
  id: string; salon_id: string; booking_id: string | null; phone_key: string | null; client_name: string | null
  style: string | null; before_path: string | null; after_path: string | null
  shared_photo: string | null; consent_at: string | null; created_at: string
}
export type Side = 'antes' | 'depois'
export const COLS = 'id,salon_id,booking_id,phone_key,client_name,style,before_path,after_path,shared_photo,consent_at,created_at'

/** A camera shot (data URL) or a chosen file, as a file to shrink and send. */
export async function toFile(photo: File | string): Promise<File> {
  if (typeof photo !== 'string') return photo
  const blob = await (await fetch(photo)).blob()
  return new File([blob], 'foto.jpg', { type: blob.type || 'image/jpeg' })
}

const rand = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Sends one photo to the salon's private folder and returns its path. */
export async function uploadWork(salonId: string, photo: File | string, side: Side): Promise<string> {
  const blob = await shrink(await toFile(photo), 'galeria')
  const path = `${salonId}/${side}-${rand()}.jpg`
  const { error } = await supabase.storage.from(WORK_BUCKET).upload(path, blob, { contentType: 'image/jpeg' })
  if (error) throw error
  return path
}

/** Short-lived addresses to show private photos to the team. */
export async function signedUrls(paths: (string | null)[]): Promise<Record<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => Boolean(p)))]
  if (!list.length) return {}
  const { data } = await supabase.storage.from(WORK_BUCKET).createSignedUrls(list, 3600)
  return Object.fromEntries((data ?? []).flatMap(d => d.signedUrl && d.path ? [[d.path, d.signedUrl] as const] : []))
}

/** Puts the pair on the salon page: copies both photos to the public gallery as one item. */
export async function showOnPage(w: WorkPhoto, caption: string, position: number): Promise<WorkPhoto> {
  if (!w.before_path || !w.after_path) throw new Error('par')
  const copy = async (path: string, side: Side) => {
    const { data, error } = await supabase.storage.from(WORK_BUCKET).download(path)
    if (error || !data) throw error ?? new Error('download')
    const to = `${w.salon_id}/real-${side}-${rand()}.jpg`
    const up = await supabase.storage.from(PUBLIC_BUCKET).upload(to, data, { contentType: 'image/jpeg', cacheControl: '31536000' })
    if (up.error) throw up.error
    return to
  }
  const before = await copy(w.before_path, 'antes')
  const after = await copy(w.after_path, 'depois').catch(e => { removeMedia([before]); throw e })
  const { data: sp, error } = await supabase.from('salon_photos')
    .insert({ salon_id: w.salon_id, path: after, before_path: before, caption: caption.trim().slice(0, 120) || null, position }).select('id').single()
  if (error || !sp) { removeMedia([before, after]); throw error ?? new Error('galeria') }
  const consent_at = new Date().toISOString()
  await supabase.from('work_photos').update({ shared_photo: sp.id, consent_at }).eq('id', w.id)
  return { ...w, shared_photo: sp.id, consent_at }
}

/** Takes the pair off the salon page (the private photos stay on the client's card). */
export async function hideFromPage(w: WorkPhoto): Promise<WorkPhoto> {
  if (w.shared_photo) {
    const { data } = await supabase.from('salon_photos').select('path,before_path').eq('id', w.shared_photo).maybeSingle()
    const { error } = await supabase.from('salon_photos').delete().eq('id', w.shared_photo)
    if (error) throw error
    if (data) removeMedia([data.path, data.before_path])
  }
  await supabase.from('work_photos').update({ shared_photo: null }).eq('id', w.id)
  return { ...w, shared_photo: null }
}

/** Deletes the photos for good: off the page, out of the card, files removed. */
export async function deleteWork(w: WorkPhoto) {
  if (w.shared_photo) await hideFromPage(w)
  const { error } = await supabase.from('work_photos').delete().eq('id', w.id)
  if (error) throw error
  const files = [w.before_path, w.after_path].filter((p): p is string => Boolean(p))
  if (files.length) await supabase.storage.from(WORK_BUCKET).remove(files)
}

/** Before forgetting a client: removes their photo files (the database rows go with forget_client). */
export async function removeClientFiles(salonId: string, phoneKey: string) {
  const { data } = await supabase.from('work_photos').select(COLS).eq('salon_id', salonId).eq('phone_key', phoneKey)
  for (const w of (data ?? []) as WorkPhoto[]) {
    try { await deleteWork(w) } catch { /* best effort: forget_client removes the rows anyway */ }
  }
}
