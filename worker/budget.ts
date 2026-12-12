/**
 * Hard stop for AI spending (decision CC-D2, 12 Dec 2026; ASC AI policy §7.3).
 *
 * The monthly AI budget is set in /admin (platform_settings 'ia', orcamento_eur) and the month's cost
 * comes from ai_month_cost() (migration 0027), the same figures as the alert email in ops.ts.
 *  - Public features (try-on, cut suggestions, the salon draft on the site) stop at 100% of the budget.
 *  - Every AI feature, the salons' own included, stops at 150%.
 * The alert email stays as it is. A budget of 0 (or less) means no budget: nothing stops.
 *
 * When the cost cannot be read (the database does not answer), public features stop (fail closed)
 * and the salons' features go on, so a paying salon is not cut off by a database hiccup.
 * Without the service key (local development) nothing is metered, so nothing stops.
 */

export interface BudgetEnv { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY?: string }
export interface MonthCost { cost_eur: number; budget_eur: number }
export type Audience = 'public' | 'salon'

export const PUBLIC_STOP = 1
export const ALL_STOP = 1.5

/** undefined: not metered here (no service key); null: could not be read; otherwise the month's figures. */
export type CostReading = MonthCost | null | undefined

/** Whether a request may call the AI provider. Pure, so the rule is tested without a database. */
export function budgetAllows(reading: CostReading, who: Audience): boolean {
  if (reading === undefined) return true
  if (reading === null) return who === 'salon'
  if (!(reading.budget_eur > 0)) return true
  const share = reading.cost_eur / reading.budget_eur
  return share < (who === 'public' ? PUBLIC_STOP : ALL_STOP)
}

export const BUDGET_MESSAGE: Record<Audience, string> = {
  public: 'As experiências com inteligência artificial estão em pausa até ao início do próximo mês. No salão mostram-lhe como fica.',
  salon: 'As funções de inteligência artificial estão em pausa até ao início do próximo mês. A equipa da CorteCerto já foi avisada.',
}

// One reading per isolate for a minute: the cost changes slowly, and every AI request asks.
const CACHE_MS = 60_000
let cached: { at: number; value: CostReading } | null = null
export function resetBudgetCache() { cached = null }

export async function monthCost(env: BudgetEnv, now = Date.now()): Promise<CostReading> {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return undefined
  if (cached && now - cached.at < CACHE_MS) return cached.value
  let value: CostReading = null
  try {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/ai_month_cost`, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
      body: '{}',
    })
    if (res.ok) {
      const out = await res.json() as unknown
      const row = (Array.isArray(out) ? out[0] : out) as { cost_eur?: unknown; budget_eur?: unknown } | undefined
      const cost = Number(row?.cost_eur), budget = Number(row?.budget_eur)
      if (row && Number.isFinite(cost) && Number.isFinite(budget)) value = { cost_eur: cost, budget_eur: budget }
    }
  } catch { /* stays null: read failed */ }
  cached = { at: now, value }
  return value
}

/** True when this request must not call the provider. */
export async function overBudget(env: BudgetEnv, who: Audience): Promise<boolean> {
  return !budgetAllows(await monthCost(env), who)
}
