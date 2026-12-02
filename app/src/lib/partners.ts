import { slugify } from './onboarding'

/**
 * Partners (migration 0053): people who are not salons, with a personal code. A salon that signs
 * up with it earns the partner a share of what it pays (by default 20% of the first 12 months,
 * without VAT). CorteCerto pays the partner by hand, against a receipt (recibo verde).
 */

export interface Partner {
  id: string; name: string; code: string; email: string | null; phone: string | null; nif: string | null; iban: string | null
  percent: number; months: number; active: boolean; note: string | null; created_at: string
  salons: number; paying: number; earned_cents: number; paid_out_cents: number; owed_cents: number; last_payout_on: string | null
}

export interface PartnerSalon {
  partner_id: string; salon_id: string; salon_name: string; subscription: string; paid_until: string | null
  joined_at: string; source: 'codigo' | 'admin'; percent: number; months: number
  first_paid_on: string | null; counts_until: string | null; paid_net_cents: number; commission_cents: number
}

export interface Payout { id: string; partner_id: string; amount_cents: number; paid_on: string; method: PayoutMethod; receipt: string | null; note: string | null }
export type PayoutMethod = 'transferencia' | 'mbway' | 'numerario' | 'outro'
export const PAYOUT_METHOD: [PayoutMethod, string][] = [['transferencia', 'Transferência'], ['mbway', 'MB Way'], ['numerario', 'Numerário'], ['outro', 'Outro']]

export const DEFAULT_TERMS = { percent: 20, months: 12 }

/** A code from a name: "Ana Quiroprática" -> "ana-quiropratica" (3 to 30 characters). */
export const suggestCode = (name: string) => slugify(name).slice(0, 30).replace(/-+$/, '')
export const validCode = (code: string) => /^[a-z0-9-]{3,30}$/.test(code)

/** The partner's link. ?src= keeps each partner apart in /admin › Site. */
export const partnerLink = (origin: string, code: string) => `${origin}/?ref=${encodeURIComponent(code)}&src=${encodeURIComponent(`p-${code}`.slice(0, 40))}`

/** Phone as typed -> digits only, 9 to 15 of them; '' when empty, null when it doesn't look like a phone. */
export function cleanPhone(text: string): string | null {
  const d = text.replace(/\D/g, '')
  if (!d) return ''
  return d.length >= 9 && d.length <= 15 ? d : null
}

/** IBAN as typed -> no spaces, upper case; '' when empty, null when it doesn't look like an IBAN (any country). */
export function cleanPartnerIban(text: string): string | null {
  const t = text.replace(/\s/g, '').toUpperCase()
  if (!t) return ''
  return /^[A-Z]{2}[0-9A-Z]{13,32}$/.test(t) ? t : null
}

/** Is this salon paying now? */
export const isPaying = (s: Pick<PartnerSalon, 'subscription' | 'paid_until'>, now = new Date()) =>
  s.subscription === 'ativa' && !!s.paid_until && new Date(s.paid_until) > now

const eur = (cents: number) => (cents / 100).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' })

/** The message the admin sends the partner with the link and how it works. */
export function partnerWelcome(p: Pick<Partner, 'name' | 'code' | 'percent' | 'months'>, link: string): string {
  return `Olá ${p.name.split(' ')[0]}! O seu código de parceiro CorteCerto é ${p.code}. ` +
    `Quem criar conta pelo seu link (ou escrever o código no registo) tem 30 dias grátis, e a si cabem ${p.percent}% do que esse negócio pagar nos primeiros ${p.months} meses, sem IVA. ` +
    `Pagamos contra recibo. O seu link: ${link}`
}

/** A short statement for the partner: who joined, who pays, what is owed. */
export function partnerStatement(p: Pick<Partner, 'name' | 'earned_cents' | 'paid_out_cents' | 'owed_cents'>, salons: PartnerSalon[], now = new Date()): string {
  const paying = salons.filter(s => isPaying(s, now)).length
  const lines = [
    `Olá ${p.name.split(' ')[0]}! Resumo da sua parceria CorteCerto:`,
    `${salons.length} ${salons.length === 1 ? 'negócio aderiu' : 'negócios aderiram'} com o seu código, ${paying} a pagar.`,
    `Ganho até hoje: ${eur(p.earned_cents)}. Já pago: ${eur(p.paid_out_cents)}.`,
    p.owed_cents > 0 ? `Por pagar: ${eur(p.owed_cents)}. Envie-nos o recibo deste valor e fazemos a transferência.` : 'Está tudo pago. Obrigado!',
  ]
  return lines.join('\n')
}
