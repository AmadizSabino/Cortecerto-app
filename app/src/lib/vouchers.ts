import { euros } from './supabase'

/**
 * Gift vouchers ("Vales-presente", migration 0042). A client buys one on the salon's page (an
 * amount or a service) to offer someone; the salon also sells them at the counter. The money goes
 * straight to the salon (in the salon or by MB WAY to its number) and the salon confirms it. The
 * holder shows the code at the visit and the salon takes what was spent off the balance.
 */

export type VoucherPay = 'salao' | 'mbway'
export type VoucherStatus = 'pedido' | 'ativo' | 'usado' | 'cancelado'

export interface VoucherSettings {
  salon_id: string
  active: boolean
  amounts: number[]
  services: boolean
  months: number
  pay: VoucherPay
  note: string | null
}

export interface Voucher {
  id: string; salon_id: string; code: string
  kind: 'valor' | 'servico'; service_id: string | null; service_name: string | null
  amount_cents: number; balance_cents: number
  buyer_name: string; buyer_phone: string; to_name: string | null; message: string | null
  pay: VoucherPay; source: 'online' | 'balcao' | 'oferta'; status: VoucherStatus
  /** Migration 0049: the title of a salon's gift ("Parabéns!") and where an online request came from. */
  title?: string | null; src?: string | null
  expires_on: string; paid_at: string | null; created_at: string
}

/** What the holder of the code sees (voucher_view). */
export interface VoucherView {
  code: string; kind: 'valor' | 'servico'; service_name: string | null
  amount_cents: number; balance_cents: number; to_name: string | null; buyer_name: string
  message: string | null; status: VoucherStatus | 'expirado'; expires_on: string
  title?: string | null; source?: string // migration 0049
}

export const DEFAULT_SETTINGS: Omit<VoucherSettings, 'salon_id'> = { active: false, amounts: [2500, 5000, 7500], services: true, months: 12, pay: 'mbway', note: null }

/** "7K3PQ2MZ" -> "7K3P-Q2MZ", easier to read out. */
export const showCode = (code: string) => code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code

/** What someone typed at the counter: letters and digits only, upper case. */
export const cleanCode = (typed: string) => typed.toUpperCase().replace(/[^0-9A-Z]/g, '')

/** The link the holder opens: the salon's page with the voucher on top. */
export const voucherLink = (origin: string, slug: string, code: string) => `${origin}/s/${slug}?vale=${code}`

/** "50,00 €" or "Corte" */
export const voucherWhat = (v: Pick<Voucher, 'kind' | 'service_name' | 'amount_cents'>) =>
  v.kind === 'servico' && v.service_name ? v.service_name : euros(v.amount_cents)

export const dateText = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })

/** Expired: an active voucher past its date (Lisbon). */
export function expired(v: Pick<Voucher, 'expires_on'>, now = new Date()): boolean {
  return v.expires_on < now.toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' })
}

/** The WhatsApp message to the buyer once paid, with the link to forward to the person. */
export function paidMessage(v: Pick<Voucher, 'buyer_name' | 'to_name' | 'kind' | 'service_name' | 'amount_cents' | 'expires_on' | 'code'>, salonName: string, link: string): string {
  const first = v.buyer_name.trim().split(/\s+/)[0]
  return [
    `Olá ${first}! Recebemos o pagamento do vale-presente${v.to_name ? ` para ${v.to_name}` : ''}: ${voucherWhat(v)} no ${salonName}.`,
    `Código: ${showCode(v.code)} · válido até ${dateText(v.expires_on)}.`,
    `Pode enviar este link a quem vai oferecer: ${link}`,
    'Obrigado!',
  ].join('\n')
}

/** Text for the buyer to send the voucher to the person (WhatsApp share). */
export function giftMessage(v: Pick<VoucherView, 'to_name' | 'kind' | 'service_name' | 'amount_cents'>, salonName: string, link: string): string {
  return `${v.to_name ? `${v.to_name}, tenho` : 'Tenho'} um presente para si: um vale de ${voucherWhat(v)} no ${salonName} 🎁\n${link}`
}

const ERRORS: Record<string, string> = {
  vales_desligados: 'Este salão já não está a vender vales pela página.',
  vale_invalido: 'Escolha um dos valores ou serviços da lista.',
  dados_cliente: 'Indique o seu nome e um telemóvel válido.',
  pedidos_a_mais: 'Já tem 3 vales à espera de pagamento. Fale com o salão.',
  vale_nao_ativo: 'Este vale ainda não está pago, ou já foi usado.',
  vale_expirado: 'Este vale já passou a validade.',
  valor_invalido: 'O valor tem de ser entre 0,01 € e o saldo do vale.',
  sem_permissao: 'Sem permissão para isto.',
  salao_bloqueado: 'A conta está só de leitura. Veja a Assinatura.',
}

export const voucherError = (message: string) =>
  Object.entries(ERRORS).find(([k]) => message.includes(k))?.[1] ?? 'Não foi possível. Tente de novo.'

/** Where each voucher stands, for the salon's list and its filters. */
export type VoucherState = 'pedido' | 'ativo' | 'usado' | 'expirado' | 'cancelado'
export const STATE_LABEL: Record<VoucherState, string> = {
  pedido: 'À espera de pagamento', ativo: 'Ativo', usado: 'Usado', expirado: 'Expirado', cancelado: 'Cancelado',
}
export function voucherState(v: Pick<Voucher, 'status' | 'expires_on'>, now = new Date()): VoucherState {
  return v.status === 'ativo' && expired(v, now) ? 'expirado' : v.status
}

/** The salon's list: by state ('' = all) and by code, buyer or recipient name. */
export function filterVouchers<T extends Voucher>(list: T[], state: VoucherState | '', search: string, now = new Date()): T[] {
  const q = search.trim().toLowerCase()
  const code = cleanCode(search)
  return list.filter(v => (!state || voucherState(v, now) === state) && (!q
    || (code.length >= 3 && v.code.includes(code))
    || v.buyer_name.toLowerCase().includes(q) || (v.to_name ?? '').toLowerCase().includes(q)))
}

/** Where a voucher came from, in a few words. */
export function sourceText(v: Pick<Voucher, 'source' | 'pay' | 'src'>): string {
  if (v.source === 'oferta') return 'oferta do salão'
  if (v.source === 'balcao') return 'balcão'
  const via = v.src === 'redes' ? ', pelas redes sociais' : v.src === 'cartaz' ? ', pelo poster' : ''
  return `${v.pay === 'mbway' ? 'online, MB WAY' : 'online, paga no salão'}${via}`
}

/** The caption for the "vales" social media post. */
export function vouchersCaption(salonName: string, amounts: number[], services: boolean, link: string): string {
  const values = amounts.map(a => euros(a).replace(/,00(?=\s?€)/, ''))
  const list = values.length > 1 ? `${values.slice(0, -1).join(', ')} ou ${values[values.length - 1]}` : values[0] ?? ''
  return [
    `Procura um presente? Ofereça um vale do ${salonName}. 🎁`,
    `${list ? `Vales de ${list}` : 'Vales-presente'}${services ? ', ou um serviço à escolha' : ''}. Pede no link, paga ao salão e recebe o código para oferecer.`,
    `👉 ${link}`,
  ].join('\n')
}

/** The WhatsApp message with a salon's gift, for the person who gets it. */
export function offerMessage(v: Pick<Voucher, 'to_name' | 'title' | 'message' | 'kind' | 'service_name' | 'amount_cents' | 'expires_on' | 'code'>, salonName: string, link: string): string {
  const first = (v.to_name ?? '').trim().split(/\s+/)[0]
  return [
    `${first ? `Olá ${first}! ` : ''}${v.title ? `${v.title} ` : ''}O ${salonName} tem um presente para si: um vale de ${voucherWhat(v)}. 🎁`,
    ...(v.message ? [v.message] : []),
    `Código: ${showCode(v.code)} · válido até ${dateText(v.expires_on)}.`,
    `Veja o vale e marque aqui: ${link}`,
  ].join('\n')
}
