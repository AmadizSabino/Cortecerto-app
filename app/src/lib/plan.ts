/**
 * The plan shown on the landing page and the salon's subscription page.
 * Price agreed with Francisco on 2026-11-21: 19,90 € a month plus IVA.
 * Change it here only; every page reads it.
 */
export const PLAN = {
  name: 'CorteCerto',
  priceCents: 1990, // before IVA
  /** Each extra salon on the same account (Francisco, 2026-11-28). Same value in migration 0040's salon_price_cents(). */
  extraPriceCents: 990,
  vatRate: 0.23,
  trialDays: 30,
  /** Optional yearly plan: pay this many months, get 12 (Francisco approved 2026-11-30). Offered only at the end of the trial, to salons using the app. */
  annualMonths: 10,
  /**
   * Guarantee (Francisco approved 2026-11-30): if the first paid month brings fewer than this many online
   * bookings by clients, the second month is free. Manual: the salon asks, the admin checks and adds 30 days.
   */
  guaranteeOnline: 10,
  provisional: false,
}

/** A salon whose booking page the landing page shows as an example ("Ver um exemplo"). */
export const EXAMPLE_SLUG = 'demo-barbearia'

/**
 * Demo booking pages (UX audit CC-01): a visitor can try a whole booking. Opened with ?demo=1, so nothing
 * is saved and nobody is notified (BookingPage). Keyed by sector id; 'inicio' is the home page and the
 * fallback for sectors without their own demo salon. Change a slug here once a sector has a proper demo salon.
 */
export const DEMO_SALONS: Record<string, string> = {
  // Demo salons (is_demo, paid until 2100, owned by the admin): they never lock, unlike the pilots that were used before.
  inicio: 'demo-barbearia',
  barbearias: 'demo-barbearia',
  cabeleireiros: 'demo-cabeleireiro',
  unhas: 'demo-unhas',
  estetica: 'demo-estetica',
  depilacao: 'demo-depilacao',
  massagens: 'demo-massagens',
  spa: 'demo-spa',
  sobrancelhas: 'demo-sobrancelhas',
  quiropraxia: 'demo-quiropraxia',
  osteopatia: 'demo-osteopatia',
  fisioterapia: 'demo-fisioterapia',
  'varios-servicos': 'demo-varios',
}
export const demoLink = (sector?: string) => `/s/${DEMO_SALONS[sector ?? 'inicio'] ?? DEMO_SALONS.inicio}?demo=1&src=site-demo`
