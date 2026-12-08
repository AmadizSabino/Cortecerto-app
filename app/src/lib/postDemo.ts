import { fillPhrase, hashtags, offerText, phrasesFor, whenText } from './promos'

/**
 * The landing page's "O seu post da semana": the same phrases, offer and day wording the app uses for
 * a promotion (lib/promos.ts), for an example salon the visitor picks. Pure, so it is tested.
 */
export type DemoOffer = { kind: 'percentagem'; percent: number } | { kind: 'montante'; amount_cents: number }
export const DEMO_PERIODS = [{ label: 'Manhã', from: '10:00', to: '13:00' }, { label: 'Tarde', from: '14:00', to: '18:00' }] as const

export interface DemoPost { badge: string; headline: string; when: string; caption: string; tags: string; phrases: number }

export function demoPost(o: {
  type: string; salon: string; service: string; weekday: number; period: 0 | 1; offer: DemoOffer; phrase: number; today: string; link: string
}): DemoPost {
  const p = DEMO_PERIODS[o.period]
  const offer = { kind: o.offer.kind, percent: o.offer.kind === 'percentagem' ? o.offer.percent : null, amount_cents: o.offer.kind === 'montante' ? o.offer.amount_cents : null, gift: null }
  const badge = offerText(offer)
  const when = whenText({ weekdays: [o.weekday], time_from: p.from, time_to: p.to, starts_on: o.today, ends_on: null }, o.today)
  const list = phrasesFor(o.type)
  const phrase = list[((o.phrase % list.length) + list.length) % list.length]
  const caption = fillPhrase(phrase.text, { oferta: `${badge} em ${o.service.toLowerCase()}`, quando: when.toLowerCase(), salao: o.salon, link: o.link })
  return { badge, headline: `${o.service} ${badge}`, when, caption, tags: hashtags(o.type), phrases: list.length }
}
