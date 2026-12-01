import { useEffect, useState } from 'react'
import { track, type TrackPage } from './track'

/**
 * Installing the app on the phone.
 *
 * Chrome fires `beforeinstallprompt` once, early, often before the panel has
 * loaded the salon. The install card used to start listening only when it
 * appeared, so it missed the event and the "Instalar" button never showed or did
 * nothing. This module listens from the moment the app starts (imported first
 * in main.tsx) and keeps the event for whoever needs it.
 */
export interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let saved: InstallEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach(f => f())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); saved = e as InstallEvent; notify() })
  window.addEventListener('appinstalled', () => { saved = null; installed = true; notify() })
}

export const isStandalone = () => typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)

export type Platform = 'ios' | 'android' | 'desktop'
export function platform(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): Platform {
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && /mobile/i.test(ua))) return 'ios'
  if (/android/i.test(ua)) return 'android'
  return 'desktop'
}

function waitForPrompt(ms: number): Promise<void> {
  return new Promise(resolve => {
    const done = () => { clearTimeout(t); listeners.delete(done); resolve() }
    const t = setTimeout(done, ms)
    listeners.add(done)
  })
}

/** Install state for a component: whether the one-tap prompt is available, and a function to use it. */
export function useInstall() {
  const [, force] = useState(0)
  useEffect(() => {
    const f = () => force(n => n + 1)
    listeners.add(f)
    return () => { listeners.delete(f) }
  }, [])
  return {
    canPrompt: saved !== null,
    installed: installed || isStandalone(),
    platform: platform(),
    /** Opens the browser's install dialog. Returns false when the browser doesn't offer one (show InstallGuide). */
    async install(page: TrackPage = 'painel'): Promise<boolean> {
      // Chrome on Android offers its dialog only after the person has spent a little time on the site,
      // so on a first visit the event can arrive just after the tap: wait for it a moment (not on iPhone, which has none).
      if (!saved && platform() !== 'ios') await waitForPrompt(2500)
      const e = saved
      if (!e) return false
      saved = null // the event can be used only once
      notify()
      await e.prompt()
      const { outcome } = await e.userChoice
      // Only a real install counts in /admin > Site; a "Cancelar" is a 'cta' click, to see where people give up.
      if (outcome === 'accepted') { installed = true; notify(); track('instalar', { page }) }
      else track('cta', { page, detail: 'instalar-recusou' })
      return true
    },
  }
}

/**
 * The CorteCerto app in the stores, once published (after the move to cortecerto.pt).
 * Empty: not published yet, so /app shows the web install instead.
 */
export const STORES: Record<'ios' | 'android', string> = { ios: '', android: '' }

/** iPhone Safari itself (not Chrome or another app's browser), where the Share button is in the bottom bar. */
export const iphoneSafari = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) =>
  /iphone|ipod/i.test(ua) && /safari/i.test(ua) && !/crios|fxios|edgios|fbav|instagram|line\//i.test(ua)

/** Opened inside Instagram, Facebook or another app's browser, which cannot install anything. */
export const inAppBrowser = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) =>
  /fbav|fban|instagram|line\/|tiktok|musical_ly|; wv\)/i.test(ua)

/**
 * Which browser the person is in, for the step-by-step pictures (components/InstallGuide.tsx).
 * Testers could not install from the text-only steps: on iPhone Safari 26 the Share button moved
 * into the "···" menu, and "Partilhar" alone did not tell them where to look.
 */
export type GuideKind =
  | 'ios-safari'     // iPhone Safari up to 18: Share in the bottom bar
  | 'ios-safari-26'  // iPhone Safari 26: Share inside the ··· menu (bottom right)
  | 'ipad-safari'    // iPad Safari: Share at the top right
  | 'ios-chrome'     // Chrome on iPhone: Share in the address bar, top right
  | 'ios-other'      // Firefox, Edge… on iPhone: easier to open in Safari
  | 'inapp'          // Instagram, Facebook, TikTok browser: cannot install
  | 'android'        // Chrome on Android, when the one-tap prompt did not come
  | 'android-samsung'
  | 'desktop'        // Chrome or Edge on a computer, when the prompt did not come
  | 'mac-safari'     // Safari on a Mac (17+): File > Add to Dock
  | 'desktop-other'  // Firefox on a computer: cannot install

export function guideKind(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): GuideKind {
  if (inAppBrowser(ua)) return 'inapp'
  const p = platform(ua)
  const ipad = /ipad/i.test(ua) || (/macintosh/i.test(ua) && /mobile/i.test(ua))
  if (p === 'ios') {
    if (/crios/i.test(ua)) return 'ios-chrome'
    if (/fxios|edgios|opios/i.test(ua) || !/safari/i.test(ua)) return 'ios-other'
    if (ipad) return 'ipad-safari'
    const v = Number(/version\/(\d+)/i.exec(ua)?.[1] ?? 0)
    return v >= 26 ? 'ios-safari-26' : 'ios-safari'
  }
  if (p === 'android') return /samsungbrowser/i.test(ua) ? 'android-samsung' : 'android'
  if (/firefox/i.test(ua)) return 'desktop-other'
  if (/macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|chromium|edg\//i.test(ua)) return 'mac-safari'
  return 'desktop'
}
