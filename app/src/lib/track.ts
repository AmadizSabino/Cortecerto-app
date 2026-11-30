/**
 * Anonymous visits and clicks for /admin > Site (Worker /api/t, migration 0027).
 * No cookies and no personal data. The campaign of the visit (?src=, e.g. from the poster's QR
 * code or an Instagram link) is kept for this tab only, so a sign-up a few pages later still
 * counts for it.
 */

export type TrackEvent = 'visita' | 'conta_criada' | 'salao_criado' | 'marcacao_inicio' | 'marcacao_feita' | 'whatsapp' | 'instalar'
  | 'cta' | 'calculadora' | 'registo_aberto' | 'passo' | 'setor'
export type TrackPage = 'site' | 'registo' | 'salao' | 'painel' | 'outra'

import { INDUSTRY_IDS, savedSector } from './industries'

const KEY = 'cc-src'
const once = new Set<string>()

/** The campaign name from a link's ?src=, cleaned. */
export function srcFrom(search: string): string | null {
  const v = new URLSearchParams(search).get('src') ?? new URLSearchParams(search).get('utm_source')
  const s = (v ?? '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40)
  return s || null
}

function campaign(): string | null {
  const now = srcFrom(location.search)
  try {
    if (now) sessionStorage.setItem(KEY, now)
    return now ?? sessionStorage.getItem(KEY)
  } catch { return now }
}

/** Which part of the app a path belongs to. */
export function pageOf(path: string): TrackPage {
  if (path === '/' || path.startsWith('/precos') || path.startsWith('/legal') || (INDUSTRY_IDS as readonly string[]).includes(path.split('/')[1] ?? '')) return 'site'
  if (path.startsWith('/registar') || path.startsWith('/experimentar')) return 'registo'
  if (path.startsWith('/s/') || path.startsWith('/f/')) return 'salao'
  if (path.startsWith('/painel')) return 'painel'
  return 'outra'
}

/** Sends one event. `key` makes it count once per page load (e.g. one visit per page). */
function signedIn(): boolean {
  try { return Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token')) } catch { return false }
}

/** `detail` says which one: the button's place for 'cta' (hero, calculadora…), the wizard step for 'passo'. */
export function track(name: TrackEvent, opts: { page?: TrackPage; salon?: string | null; key?: string; detail?: string } = {}) {
  if (!import.meta.env.PROD) return
  // Salon staff looking at their own booking page are not visitors.
  if ((opts.page ?? pageOf(location.pathname)) === 'salao' && signedIn()) return
  if (opts.key) { if (once.has(opts.key)) return; once.add(opts.key) }
  const page = opts.page ?? pageOf(location.pathname)
  const body = JSON.stringify({
    n: name, p: page, path: location.pathname,
    src: campaign(), ref: document.referrer || null, salon: opts.salon ?? null, d: opts.detail ?? null,
    // The kind of business the visitor chose on the site (migration 0038), for the funnel per sector.
    s: page === 'salao' ? null : savedSector(),
  })
  try {
    if (navigator.sendBeacon?.('/api/t', new Blob([body], { type: 'text/plain' }))) return
  } catch { /* fall back to fetch */ }
  fetch('/api/t', { method: 'POST', body, keepalive: true }).catch(() => {})
}
