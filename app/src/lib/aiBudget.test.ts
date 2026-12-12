import { afterEach, describe, expect, it, vi } from 'vitest'
import { ALL_STOP, budgetAllows, monthCost, overBudget, PUBLIC_STOP, resetBudgetCache } from '../../../worker/budget'

const env = { SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'service' }

describe('budgetAllows: the hard stop on AI spending (decision CC-D2)', () => {
  it('lets everything through below the budget', () => {
    expect(budgetAllows({ cost_eur: 9.99, budget_eur: 10 }, 'public')).toBe(true)
    expect(budgetAllows({ cost_eur: 9.99, budget_eur: 10 }, 'salon')).toBe(true)
  })
  it('stops public features at 100% of the budget, and only them', () => {
    expect(PUBLIC_STOP).toBe(1)
    expect(budgetAllows({ cost_eur: 10, budget_eur: 10 }, 'public')).toBe(false)
    expect(budgetAllows({ cost_eur: 10, budget_eur: 10 }, 'salon')).toBe(true)
    expect(budgetAllows({ cost_eur: 14.99, budget_eur: 10 }, 'salon')).toBe(true)
  })
  it('stops every feature at 150% of the budget', () => {
    expect(ALL_STOP).toBe(1.5)
    expect(budgetAllows({ cost_eur: 15, budget_eur: 10 }, 'salon')).toBe(false)
    expect(budgetAllows({ cost_eur: 40, budget_eur: 10 }, 'public')).toBe(false)
  })
  it('treats a budget of 0 or less as no budget', () => {
    expect(budgetAllows({ cost_eur: 100, budget_eur: 0 }, 'public')).toBe(true)
    expect(budgetAllows({ cost_eur: 100, budget_eur: -1 }, 'salon')).toBe(true)
  })
  it('when the cost cannot be read: public stops, salons go on', () => {
    expect(budgetAllows(null, 'public')).toBe(false)
    expect(budgetAllows(null, 'salon')).toBe(true)
  })
  it('without metering (no service key) nothing stops', () => {
    expect(budgetAllows(undefined, 'public')).toBe(true)
  })
})

describe('monthCost and overBudget (reading ai_month_cost)', () => {
  afterEach(() => { vi.unstubAllGlobals(); resetBudgetCache() })

  it('reads the row from the database and stops a public request over budget, without calling a provider', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url)
      return new Response(JSON.stringify([{ cost_eur: 12.5, budget_eur: 10, requests: 300, unpriced: 0 }]), { status: 200 })
    })
    expect(await overBudget(env, 'public')).toBe(true)
    expect(await overBudget(env, 'salon')).toBe(false)
    expect(calls).toEqual(['https://db.example/rest/v1/rpc/ai_month_cost']) // one read, then the minute's cache
    expect(calls.some(u => /anthropic|googleapis/.test(u))).toBe(false)
  })

  it('fails closed for public features when the database answers an error', async () => {
    vi.stubGlobal('fetch', async () => new Response('oops', { status: 500 }))
    expect(await monthCost(env)).toBeNull()
    expect(await overBudget(env, 'public')).toBe(true)
    expect(await overBudget(env, 'salon')).toBe(false)
  })

  it('fails closed for public features when the network fails', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('fetch failed') })
    expect(await overBudget(env, 'public')).toBe(true)
  })

  it('reads again after a minute', async () => {
    let n = 0
    vi.stubGlobal('fetch', async () => { n++; return new Response(JSON.stringify([{ cost_eur: 1, budget_eur: 10 }]), { status: 200 }) })
    await monthCost(env, 1_000_000)
    await monthCost(env, 1_030_000)
    await monthCost(env, 1_061_000)
    expect(n).toBe(2)
  })

  it('does not read anything without the service key', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    expect(await monthCost({ SUPABASE_URL: 'https://db.example' })).toBeUndefined()
    expect(f).not.toHaveBeenCalled()
  })
})
