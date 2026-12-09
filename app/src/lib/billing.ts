/** Trial and subscription status (migration 0015). */

export interface BillingFields {
  subscription?: 'experimental' | 'ativa' | 'em_atraso' | 'cancelada'
  trial_ends_at?: string
  paid_until?: string | null
}

export type BillingState =
  | { kind: 'sem_dados' }                       // before migration 0015
  | { kind: 'experimental'; daysLeft: number }  // in the free trial
  | { kind: 'ativa'; until: string | null }
  | { kind: 'terminou' }                        // trial over, nothing paid
  | { kind: 'em_atraso' }
  | { kind: 'cancelada' }

const DAY = 86_400_000

export function billingState(s: BillingFields, now = new Date()): BillingState {
  if (!s.subscription || !s.trial_ends_at) return { kind: 'sem_dados' }
  if (s.subscription === 'ativa') {
    // Paid up to a date that has passed and no renewal yet: treat as overdue.
    if (s.paid_until && new Date(s.paid_until).getTime() < now.getTime()) return { kind: 'em_atraso' }
    return { kind: 'ativa', until: s.paid_until ?? null }
  }
  if (s.subscription === 'em_atraso') return { kind: 'em_atraso' }
  if (s.subscription === 'cancelada') return { kind: 'cancelada' }
  const left = Math.ceil((new Date(s.trial_ends_at).getTime() - now.getTime()) / DAY)
  return left > 0 ? { kind: 'experimental', daysLeft: left } : { kind: 'terminou' }
}

/** The panel shows a notice in the last week of the trial and whenever payment is needed. */
export function needsNotice(b: BillingState): boolean {
  return (b.kind === 'experimental' && b.daysLeft <= 7) || b.kind === 'terminou' || b.kind === 'em_atraso' || b.kind === 'cancelada'
}

/** Days after a paid period ends before the account becomes read-only (migration 0023). The trial has none (0054). */
export const GRACE_DAYS = 14
/** Days read-only before the account is paused (migration 0054). */
export const READ_ONLY_DAYS = 30

export type LockState = { locked: true } | { locked: false; daysToLock: number | null }

/** Mirrors salon_lock_at() in the database: when the account becomes read-only, or null. */
export function lockAt(s: BillingFields): number | null {
  if (!s.subscription || !s.trial_ends_at) return null
  if (s.subscription === 'experimental') return new Date(s.trial_ends_at).getTime()
  if (s.subscription === 'cancelada') return new Date(s.paid_until ?? s.trial_ends_at).getTime()
  if (s.subscription === 'ativa') return s.paid_until ? new Date(s.paid_until).getTime() + GRACE_DAYS * DAY : null
  return new Date(s.paid_until ?? s.trial_ends_at).getTime() + GRACE_DAYS * DAY
}

/**
 * Mirrors salon_locked(): read-only as soon as the trial ends, 14 days after a paid period ends,
 * or when a cancelled salon's paid period ends. daysToLock counts down the 14 days.
 */
export function lockState(s: BillingFields, now = new Date()): LockState {
  const at = lockAt(s)
  if (at === null) return { locked: false, daysToLock: null }
  if (now.getTime() > at) return { locked: true }
  const due = s.subscription === 'experimental' ? at : at - GRACE_DAYS * DAY
  return { locked: false, daysToLock: s.subscription !== 'experimental' && s.subscription !== 'cancelada' && now.getTime() > due ? Math.ceil((at - now.getTime()) / DAY) : null }
}

/** Mirrors salon_paused(): 30 days after becoming read-only, only the subscription page opens. */
export function pauseState(s: BillingFields, now = new Date()): { paused: boolean; pausesOn: Date | null; daysToPause: number | null } {
  const at = lockAt(s)
  if (at === null) return { paused: false, pausesOn: null, daysToPause: null }
  const pause = at + READ_ONLY_DAYS * DAY
  return { paused: now.getTime() > pause, pausesOn: new Date(pause), daysToPause: now.getTime() > at && now.getTime() <= pause ? Math.ceil((pause - now.getTime()) / DAY) : null }
}

/** What the panel says when the database refuses a change because the account is read-only. */
export const LOCKED_MESSAGE = 'A conta está só de leitura até a assinatura ser paga. Veja em Mais › Assinatura.'
export const isLockedError = (e: { message?: string } | null | undefined) => !!e?.message?.includes('salao_bloqueado')
