import { beforeEach, describe, expect, it } from 'vitest'
import { pageSetup, setupDone, setupSnoozed, snoozeSetup } from './pageSetup'
import { placeFirst } from './brand'

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } } as Storage }

describe('pageSetup', () => {
  beforeEach(() => { globalThis.localStorage = mem() })
  it('says what the salon page has', () => {
    const s = pageSetup({ cover_path: 'a.jpg', about: '  ' }, [{ kind: 'trabalho' }, { kind: 'espaco' }], [{ photo_path: null }])
    expect(s).toEqual({ cover: true, place: true, team: false, about: false })
    expect(setupDone(s)).toBe(2)
  })
  it('"Agora não" hides the card for 14 days', () => {
    const now = Date.UTC(2026, 10, 29)
    expect(setupSnoozed('s1', now)).toBe(false)
    snoozeSetup('s1', now)
    expect(setupSnoozed('s1', now + 13 * 86400000)).toBe(true)
    expect(setupSnoozed('s1', now + 15 * 86400000)).toBe(false)
    expect(setupSnoozed('s2', now)).toBe(false)
  })
  it('shows the place before the work, keeping the order', () => {
    const list = [{ id: 1, kind: 'trabalho' as const }, { id: 2, kind: 'espaco' as const }, { id: 3 }, { id: 4, kind: 'espaco' as const }]
    expect(placeFirst(list).map(p => p.id)).toEqual([2, 4, 1, 3])
  })
})
