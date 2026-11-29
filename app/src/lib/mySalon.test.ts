import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: {} }))
const { askSalonOnEntry, chooseSalon, chosenSalonId, lastSalonId, mustPickSalon, salonPicked } = await import('./mySalon')

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } } as Storage }
const A = '11111111-1111-1111-1111-111111111111'
const B = '22222222-2222-2222-2222-222222222222'

describe('the salon of each window', () => {
  beforeEach(() => {
    globalThis.localStorage = mem(); globalThis.sessionStorage = mem()
    globalThis.location = { search: '' } as Location
  })
  it('a new window opens on the last salon used on the device', () => {
    chooseSalon(A)
    globalThis.sessionStorage = mem() // another window
    expect(chosenSalonId()).toBe(A)
  })
  it('two windows can stay on two salons', () => {
    chooseSalon(A)
    const first = globalThis.sessionStorage
    globalThis.sessionStorage = mem(); chooseSalon(B) // second window picks B
    expect(chosenSalonId()).toBe(B)
    globalThis.sessionStorage = first
    expect(chosenSalonId()).toBe(A)
    expect(lastSalonId()).toBe(B)
  })
  it('a ?salao= link wins', () => {
    chooseSalon(A)
    globalThis.location = { search: `?salao=${B}` } as Location
    expect(chosenSalonId()).toBe(B)
  })
  it('asks once after signing in', () => {
    expect(mustPickSalon()).toBe(false)
    askSalonOnEntry(); expect(mustPickSalon()).toBe(true)
    salonPicked(); expect(mustPickSalon()).toBe(false)
  })
})
