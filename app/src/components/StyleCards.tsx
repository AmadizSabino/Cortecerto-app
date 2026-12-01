import { useEffect, useRef, useState, type ReactNode } from 'react'
import Icon from './Icon'
import { cardImage, cardImages, type StyleCard } from '../lib/styleCatalog'

/** The AI label every style photo carries: the people in them are not real. */
export const AI_PHOTO_NOTE = 'Imagem ilustrativa, criada por IA. Não é uma pessoa real.'

/** The style's first photo, or its initial while a salon's own style has no photo yet. */
function Thumb({ card, w, h }: { card: StyleCard; w: number; h: number }) {
  const src = cardImage(card)
  return src ? <img src={src} alt="" loading="lazy" width={w} height={h} /> : <span className="style-ph" aria-hidden="true">{card.name.trim().charAt(0).toUpperCase()}</span>
}

/** A row of style photos to scroll sideways (booking page). */
export function StyleStrip({ cards, chosen, onOpen }: { cards: StyleCard[]; chosen?: string; onOpen: (c: StyleCard) => void }) {
  return (
    <div className="style-strip">
      {cards.map(c => (
        <button key={c.id} type="button" className={c.id === chosen ? 'picked' : ''} onClick={() => onOpen(c)} aria-label={`Ver ${c.name}`}>
          <Thumb card={c} w={120} h={150} />
          <span>{c.id === chosen && <Icon name="check" size={14} />}{c.name}</span>
        </button>
      ))}
    </div>
  )
}

/** A grid of style photos (the salon's Estilos page). */
export function StyleGrid({ cards, hidden = [], onOpen }: { cards: StyleCard[]; hidden?: string[]; onOpen: (c: StyleCard) => void }) {
  return (
    <div className="style-grid">
      {cards.map(c => (
        <button key={c.id} type="button" className={hidden.includes(c.id) ? 'off' : ''} onClick={() => onOpen(c)}>
          <Thumb card={c} w={240} h={300} />
          <span className="t">{c.name}</span>
          {hidden.includes(c.id) && <span className="tag">Escondido</span>}
          {c.own && !hidden.includes(c.id) && <span className="tag own">Da casa</span>}
        </button>
      ))}
    </div>
  )
}

/** One style, full: the photo on top and what each page adds below it. Closes with Esc or a tap outside. */
/** The style on several people: swipe (or tap the dots) to see the next one. */
function StylePhotos({ card }: { card: StyleCard }) {
  const imgs = cardImages(card)
  const [at, setAt] = useState(0)
  const note = card.own ? 'Trabalho feito no salão.' : imgs.length > 1 ? `O mesmo estilo em pessoas diferentes. ${AI_PHOTO_NOTE}` : AI_PHOTO_NOTE
  const strip = useRef<HTMLDivElement>(null)
  const go = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: 'smooth' })
  return (
    <figure className="style-photo">
      <div className="style-photos" ref={strip} onScroll={e => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {imgs.map((src, i) => <img key={src} src={src} alt={`Exemplo de ${card.name}, ${i + 1} de ${imgs.length}`} width={480} height={600} loading={i ? 'lazy' : undefined} />)}
      </div>
      {imgs.length > 1 && <div className="style-dots" role="tablist" aria-label="Fotos">
        {imgs.map((src, i) => <button key={src} type="button" role="tab" aria-selected={i === at} aria-label={`Foto ${i + 1}`} className={i === at ? 'sel' : ''} onClick={() => go(i)} />)}
      </div>}
      <figcaption>{note}</figcaption>
    </figure>
  )
}

export function StyleSheet({ card, onClose, children }: { card: StyleCard; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    document.body.classList.add('no-scroll')
    return () => { document.removeEventListener('keydown', esc); document.body.classList.remove('no-scroll') }
  }, [onClose])
  return (
    <div className="style-sheet-wrap" role="dialog" aria-modal="true" aria-label={card.name} onClick={onClose}>
      <div className="style-sheet" onClick={e => e.stopPropagation()}>
        <button type="button" className="style-close" onClick={onClose} aria-label="Fechar"><Icon name="x" size={20} /></button>
        {cardImages(card).length > 0 && <StylePhotos card={card} />}
        <h2>{card.name}</h2>
        {children}
      </div>
    </div>
  )
}

/** What the client reads: what it is, who it suits, how long it lasts. */
export function ClientFacts({ card }: { card: StyleCard }) {
  return <>
    {card.about && <p>{card.about}</p>}
    {(card.suits || card.upkeep) && <dl className="kv style-kv">
      {card.suits && <><dt>Para quem</dt><dd>{card.suits}</dd></>}
      {card.upkeep && <><dt>Dura</dt><dd>{card.upkeep}</dd></>}
    </dl>}
  </>
}

/** The video, when the salon partner recorded one (unlisted YouTube, no cookies until played). */
export function StyleVideo({ card }: { card: StyleCard }) {
  if (!card.video && card.own) return null
  if (!card.video) return <div className="style-video soon"><Icon name="camera" size={20} /><span>Vídeo em breve, gravado num salão parceiro.</span></div>
  return (
    <div className="style-video">
      <iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(card.video)}?rel=0`} title={`Vídeo: ${card.name}`}
        allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
    </div>
  )
}
