import { chosenSalonId } from './mySalon'
import { supabase } from './supabase'

/**
 * Phone notifications for the salon (Web Push, worker/push.ts and migration 0029).
 * Free: they go through the phone's own push service. On iPhone they need iOS 16.4 or later
 * and the app added to the home screen; on Android and computers they work in the browser too.
 */

export type PushState = 'ligado' | 'desligado' | 'bloqueado' | 'instalar' | 'sem-suporte'

const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** iPhone and iPad only allow notifications to apps added to the home screen. */
export function needsInstall(ua = navigator.userAgent, standalone = window.matchMedia?.('(display-mode: standalone)').matches): boolean {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  return ios && !standalone && !(navigator as Navigator & { standalone?: boolean }).standalone
}

export async function pushState(): Promise<PushState> {
  if (needsInstall() && !supported()) return 'instalar'
  if (!supported()) return needsInstall() ? 'instalar' : 'sem-suporte'
  if (Notification.permission === 'denied') return 'bloqueado'
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (!sub || Notification.permission !== 'granted') return 'desligado'
  // With several salons (migration 0040) this device may be on for another salon only.
  const salon = chosenSalonId()
  if (salon) {
    const { data, error } = await supabase.from('push_subscriptions').select('salon_id').eq('endpoint', sub.endpoint)
    if (!error && data && data.length && !data.some(r => r.salon_id === salon)) return 'desligado'
  }
  return 'ligado'
}

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const t = b64.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(t + '='.repeat((4 - t.length % 4) % 4))
  const out = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** Asks permission, subscribes this device and saves it for the salon. Returns the new state, or an error text. */
export async function turnOn(): Promise<PushState | string> {
  if (!supported()) return needsInstall() ? 'instalar' : 'sem-suporte'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'bloqueado' : 'desligado'
  try {
    const res = await fetch('/api/push/key')
    if (!res.ok) return 'Os avisos ainda não estão disponíveis. Tente mais tarde.'
    const { key } = await res.json() as { key: string }
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) })
    const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
    const args = { p_endpoint: json.endpoint, p_p256dh: json.keys.p256dh, p_auth: json.keys.auth }
    // For the salon chosen in the panel (migration 0040); before 0040 the function has no p_salon.
    const salon = chosenSalonId()
    let { error } = await supabase.rpc('save_push_subscription', salon ? { ...args, p_salon: salon } : args)
    if (error && salon) ({ error } = await supabase.rpc('save_push_subscription', args))
    if (error) { await sub.unsubscribe(); return 'Não foi possível guardar. Tente de novo.' }
    return 'ligado'
  } catch {
    return 'Não foi possível ligar os avisos neste aparelho.'
  }
}

export async function turnOff(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    await supabase.rpc('delete_push_subscription', { p_endpoint: sub.endpoint })
    await sub.unsubscribe()
  }
  return 'desligado'
}

/** After a booking made in the panel: tells the rest of the salon. Best effort. */
export async function announceBooking(bookingId: string): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return
  fetch('/api/push/booking', {
    method: 'POST', keepalive: true,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ id: bookingId }),
  }).catch(() => {})
}

/** Sends a test notification to this person's devices. Returns a line to show, with the push service's answer when it fails. */
export async function sendTest(): Promise<{ ok: boolean; text: string }> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { ok: false, text: 'Entre na conta primeiro.' }
  try {
    const res = await fetch('/api/push/test', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) return { ok: false, text: 'Os avisos ainda não estão disponíveis. Tente mais tarde.' }
    const { results } = await res.json() as { results: { host: string; ok: boolean; status: number; reason: string }[] }
    if (!results.length) return { ok: false, text: 'Não há nenhum aparelho com avisos ligados nesta conta. Desligue e volte a ligar.' }
    const bad = results.filter(r => !r.ok)
    if (!bad.length) return { ok: true, text: `Enviado para ${results.length === 1 ? 'o seu aparelho' : `${results.length} aparelhos`}. Deve aparecer em segundos.` }
    return { ok: false, text: `Não foi entregue: ${bad.map(r => `${r.host.replace(/^.*\.(apple|googleapis|mozilla|windows)\..*$/, '$1')} ${r.status}${r.reason ? ` ${r.reason}` : ''}`).join('; ')}` }
  } catch {
    return { ok: false, text: 'Sem ligação. Tente de novo.' }
  }
}
