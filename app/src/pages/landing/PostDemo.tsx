import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { demoPost, DEMO_PERIODS, type DemoOffer } from '../../lib/postDemo'
import { track } from '../../lib/track'
import { useReducedMotion, useTyped } from './motion'

/** Per kind of business: an example salon, its type (for the app's phrases and hashtags), services and photo. */
const KINDS: { label: string; salon: string; type: string; services: string[]; img: string; accent: string }[] = [
  { label: 'Barbearia', salon: 'Barbearia do Rui', type: 'barbearia', services: ['Corte', 'Corte + barba', 'Barba'], img: 'barbearias', accent: '#86672c' },
  { label: 'Cabeleireiro', salon: 'Cabeleireiro Ana', type: 'cabeleireiro', services: ['Corte e brushing', 'Madeixas', 'Coloração'], img: 'cabeleireiros', accent: '#8a4b6b' },
  { label: 'Unhas', salon: 'Unhas da Sofia', type: 'unhas', services: ['Verniz gel', 'Manicure', 'Pedicure'], img: 'unhas', accent: '#b0475c' },
  { label: 'Estética', salon: 'Estética Bela', type: 'estetica', services: ['Limpeza de pele', 'Tratamento de rosto', 'Peeling'], img: 'estetica', accent: '#3f6b5a' },
  { label: 'Depilação', salon: 'Depil Studio', type: 'depilacao', services: ['Pernas completas', 'Buço', 'Axilas'], img: 'depilacao', accent: '#8a4b6b' },
  { label: 'Massagens', salon: 'Mãos de Seda', type: 'massagem', services: ['Massagem relaxante', 'Drenagem linfática', 'Massagem 30 min'], img: 'massagens', accent: '#3f6b5a' },
  { label: 'Spa', salon: 'Spa Alfama', type: 'spa', services: ['Ritual de relaxamento', 'Massagem com pedras', 'Ritual a dois'], img: 'spa', accent: '#3f6b5a' },
  { label: 'Sobrancelhas', salon: 'Olhar Studio', type: 'sobrancelhas', services: ['Design de sobrancelhas', 'Laminação', 'Pestanas'], img: 'sobrancelhas', accent: '#8a4b6b' },
  { label: 'Terapias', salon: 'Clínica Coluna', type: 'fisioterapia', services: ['Sessão de fisioterapia', 'Sessão de osteopatia', 'Sessão de quiropraxia'], img: 'fisioterapia', accent: '#2f5d7a' },
]
const DAYS: [string, number][] = [['Seg', 1], ['Ter', 2], ['Qua', 3], ['Qui', 4], ['Sex', 5], ['Sáb', 6]]
const OFFERS: [string, DemoOffer][] = [['-20%', { kind: 'percentagem', percent: 20 }], ['-10%', { kind: 'percentagem', percent: 10 }], ['-5 €', { kind: 'montante', amount_cents: 500 }]]
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' })
const handle = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')

/**
 * "O seu post da semana": the visitor picks the kind of business, a quiet day and time, a service and
 * an offer, and sees the post the app makes for it, with the app's own phrases. The headline types
 * itself and the picture comes in when a choice changes (still for visitors who turn motion off).
 */
export default function PostDemo({ initial, signup }: { initial?: string; signup: string }) {
  const first = Math.max(0, KINDS.findIndex(k => k.label === initial))
  const [kind, setKind] = useState(first)
  const [day, setDay] = useState(2)
  const [period, setPeriod] = useState<0 | 1>(1)
  const [service, setService] = useState(0)
  const [offer, setOffer] = useState(0)
  const [phrase, setPhrase] = useState(0)
  const [used, setUsed] = useState(false)
  const k = KINDS[kind]
  const post = useMemo(() => demoPost({
    type: k.type, salon: k.salon, service: k.services[service], weekday: day, period, offer: OFFERS[offer][1], phrase, today: today(),
    link: `cortecerto.pt/s/${handle(k.salon)}`,
  }), [k, service, day, period, offer, phrase])
  const reduce = useReducedMotion()
  const change = `${kind}-${service}-${day}-${period}-${offer}`
  const typed = useTyped(post.headline, change, reduce)
  // Each change replays the entrance: the key flips between two equal animations.
  const [flip, setFlip] = useState(false)
  useEffect(() => { setFlip(f => !f) }, [change, phrase])
  const touch = <T,>(set: (v: T) => void) => (v: T) => { set(v); if (!used) { setUsed(true); track('calculadora', { page: 'site', key: 'post-demo' }) } }

  const chips = <T extends string | number>(list: [string, T][], value: T, set: (v: T) => void, label: string) => (
    <div className="rd-chips" role="radiogroup" aria-label={label}>
      {list.map(([text, v]) => <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={v === value ? 'sel' : ''} onClick={() => set(v)}>{text}</button>)}
    </div>
  )
  return (
    <div className="rd pd">
      <div className="rd-controls">
        <p className="rd-label">1. O seu negócio</p>
        {chips(KINDS.map((x, i): [string, number] => [x.label, i]), kind, touch((i: number) => { setKind(i); setService(0) }), 'Tipo de negócio')}
        <p className="rd-label">2. O dia mais calmo</p>
        {chips(DAYS, day, touch(setDay), 'Dia')}
        {chips(DEMO_PERIODS.map((p, i): [string, 0 | 1] => [p.label, i as 0 | 1]), period, touch(setPeriod), 'Período')}
        <p className="rd-label">3. O serviço</p>
        {chips(k.services.map((s, i): [string, number] => [s, i]), service, touch(setService), 'Serviço')}
        <p className="rd-label">4. A oferta</p>
        {chips(OFFERS.map(([t], i): [string, number] => [t, i]), offer, touch(setOffer), 'Oferta')}
        <p className="lp-small-print">É um exemplo. Na app, a imagem leva o seu logótipo, as suas fotos e as suas cores, e a app sugere os dias mais calmos a partir da sua agenda.</p>
      </div>
      <div className="rd-out">
        <figure className="pd-post" aria-live="polite">
          <figcaption className="pd-head"><span className="mk-av sm" style={{ background: k.accent }}>{k.salon[0]}</span><span><b>{handle(k.salon)}</b><small>Publicação pronta · {post.when}</small></span></figcaption>
          <div className="pd-pic">
            <img key={`i${flip}`} className={`pd-photo ${flip ? 'in-a' : 'in-b'}`} src={`/setores/${k.img}.webp`} alt="" width={720} height={720} loading="lazy" />
            <span key={`b${flip}`} className={`pd-badge ${flip ? 'pop-a' : 'pop-b'}`} style={{ background: k.accent }}>{post.badge}</span>
            <p className="pd-title"><span className={typed.length < post.headline.length ? 'pd-caret' : ''}>{typed || ' '}</span><small>{post.when}</small></p>
          </div>
          <p key={`c${flip}`} className={`pd-caption ${flip ? 'in-a' : 'in-b'}`}>{post.caption}</p>
          <p className="pd-tags">{post.tags}</p>
        </figure>
        <div className="lp-cta-row">
          <button type="button" className="lp-ghost" onClick={() => setPhrase(p => p + 1)}>Escrever outro</button>
          <Link to={signup} className="lp-cta" onClick={() => track('cta', { page: 'site', detail: 'post-demo' })}>Quero um destes por semana</Link>
        </div>
      </div>
    </div>
  )
}
