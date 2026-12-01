import { useState, type ReactNode } from 'react'
import { guideKind, type GuideKind } from '../lib/install'
import { publicOrigin } from '../lib/publicOrigin'

/**
 * "Como instalar", step by step, with a small drawing of what the person sees at each step and the
 * place to tap marked in colour. Browsers other than Chrome/Edge (and Safari above all) have no
 * install button a website can press, so this is the only way there; it also shows when the
 * one-tap dialog didn't come.
 *
 * `sheet`: opens as a bottom sheet (agenda, Mais, booking page); otherwise it sits in the page (/app).
 */

type Pic = 'safari-bar' | 'safari26-bar' | 'menu-share' | 'share-sheet' | 'add-top' | 'add-top-26' | 'top-share' | 'home'
  | 'android-dots' | 'android-menu' | 'samsung-bar' | 'samsung-menu' | 'confirm' | 'pc-bar' | 'mac-file' | 'inapp'
interface Step { pic?: Pic; text: ReactNode }

function steps(kind: GuideKind, name: string): { intro?: ReactNode; list: Step[]; copy?: boolean } {
  const done: Step = { pic: 'home', text: <>Pronto: {name} fica no ecrã, com o seu ícone. Abra sempre por aí, como uma app.</> }
  const sheet: Step = { pic: 'share-sheet', text: <>Deslize a lista para cima e toque em <b>Adicionar ao ecrã principal</b>.</> }
  const add: Step = { pic: 'add-top', text: <>Toque em <b>Adicionar</b>, em cima à direita.</> }
  switch (kind) {
    case 'ios-safari-26': return { list: [
      { pic: 'safari26-bar', text: <>Toque nos <b>três pontos ···</b>, em baixo à direita, ao lado do endereço.</> },
      { pic: 'menu-share', text: <>Toque em <b>Partilhar</b>.</> },
      sheet,
      { pic: 'add-top-26', text: <>Deixe ligado <b>Abrir como app web</b> e toque em <b>Adicionar</b>.</> },
      done] }
    case 'ios-safari': return { list: [
      { pic: 'safari-bar', text: <>Toque em <b>Partilhar</b> (o quadrado com a seta), na barra de baixo. Se a barra não aparecer, toque no fundo do ecrã.</> },
      sheet, add, done] }
    case 'ipad-safari': return { list: [
      { pic: 'top-share', text: <>Toque em <b>Partilhar</b> (o quadrado com a seta), em cima à direita.</> },
      sheet, add, done] }
    case 'ios-chrome': return { list: [
      { pic: 'top-share', text: <>Toque em <b>Partilhar</b> (o quadrado com a seta), na barra do endereço, em cima à direita.</> },
      sheet, add, done] }
    case 'ios-other': return { copy: true, intro: <>Neste browser o iPhone não deixa instalar. Copie o link, abra o <b>Safari</b>, cole-o na barra de endereço e volte a tocar em Instalar.</>, list: [] }
    case 'inapp': return { copy: true, list: [
      { pic: 'inapp', text: <>Abriu dentro de outra app (Instagram, Facebook…), que não deixa instalar. Toque nos <b>três pontos</b>, em cima à direita, e escolha <b>Abrir no browser</b> (ou <b>Abrir no {/android/i.test(typeof navigator === 'undefined' ? '' : navigator.userAgent) ? 'Chrome' : 'Safari'}</b>).</> },
      { text: <>Na página que abre, toque outra vez em Instalar. Se não encontrar a opção, copie o link e cole-o no Safari ou no Chrome.</> }] }
    case 'android': return { list: [
      { pic: 'android-dots', text: <>Toque no menu <b>⋮</b>, em cima à direita. Se o link abriu dentro do WhatsApp, Gmail ou Instagram, toque primeiro em <b>⋮</b> &gt; <b>Abrir no Chrome</b>.</> },
      { pic: 'android-menu', text: <>Deslize o menu e toque em <b>Instalar app</b> (ou <b>Adicionar ao ecrã principal</b>).</> },
      { pic: 'confirm', text: <>Confirme em <b>Instalar</b>.</> },
      done] }
    case 'android-samsung': return { list: [
      { pic: 'samsung-bar', text: <>Toque no menu <b>☰</b>, em baixo à direita.</> },
      { pic: 'samsung-menu', text: <>Toque em <b>Adicionar página a</b> e depois em <b>Ecrã principal</b>.</> },
      { pic: 'confirm', text: <>Confirme em <b>Adicionar</b>.</> },
      done] }
    case 'mac-safari': return { list: [
      { pic: 'mac-file', text: <>Clique em <b>Ficheiro</b>, na barra de cima do Mac, e depois em <b>Adicionar à Dock</b>.</> },
      { pic: 'confirm', text: <>Clique em <b>Adicionar</b>. {name} fica na Dock e abre numa janela própria.</> }] }
    case 'desktop-other': return { copy: true, intro: <>O Firefox não instala apps de sites. Abra o link no <b>Chrome</b> ou no <b>Edge</b> e clique em Instalar.</>, list: [] }
    case 'desktop': return { list: [
      { pic: 'pc-bar', text: <>Clique no ícone de <b>instalar</b>, à direita na barra de endereço (um ecrã com uma seta).</> },
      { pic: 'confirm', text: <>Clique em <b>Instalar</b>. {name} abre numa janela própria e fica no ambiente de trabalho.</> },
      { text: <>Não vê o ícone? Abra o menu <b>⋮</b> (Chrome) ou <b>···</b> (Edge) e procure <b>Instalar</b> ou <b>Apps &gt; Instalar este site como app</b>.</> }] }
  }
}

/** Short title for the guide, so the person knows how long it takes. */
export function guideTitle(kind = guideKind()): string {
  const n = steps(kind, '').list.filter(s => s.pic && s.pic !== 'home').length
  return n ? `Instalar em ${n} toque${n > 1 ? 's' : ''}` : 'Como instalar'
}

export default function InstallGuide({ name = 'a CorteCerto', sheet, onClose, link }: {
  name?: string; sheet?: boolean; onClose?: () => void; link?: string
}) {
  const kind = guideKind()
  const g = steps(kind, name)
  const [copied, setCopied] = useState(false)
  const url = link ?? (typeof location === 'undefined' ? `${publicOrigin()}/app` : location.href)
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true) } catch { /* the link is shown anyway */ }
  }

  const body = (
    <>
      {g.intro && <p style={{ marginTop: 0 }}>{g.intro}</p>}
      {g.list.length > 0 && (
        <ol className="ig-steps">
          {g.list.map((s, i) => (
            <li key={i}>
              <span className="ig-n" aria-hidden="true">{i + 1}</span>
              <div>
                <p>{s.text}</p>
                {s.pic && <Picture pic={s.pic} />}
              </div>
            </li>
          ))}
        </ol>
      )}
      {g.copy && (
        <div className="ig-copy">
          <code>{url.replace(/^https?:\/\//, '')}</code>
          <button type="button" onClick={copy}>{copied ? 'Copiado ✓' : 'Copiar o link'}</button>
        </div>
      )}
    </>
  )

  if (!sheet) return <div className="ig">{body}</div>
  return (
    <div className="ios-guide" role="dialog" aria-modal="true" aria-label={`Como instalar ${name}`} onClick={onClose}>
      <div className="ios-sheet ig" onClick={e => e.stopPropagation()}>
        <h3 style={{ marginTop: 0 }}>Instalar {name}</h3>
        <div className="ig-scroll">{body}</div>
        <button className="btn" onClick={onClose}>Percebi</button>
      </div>
    </div>
  )
}

/* The drawings: a simplified screen, 260 x 120, with the place to tap in the accent colour and a ring. */

const ShareGlyph = ({ x, y, hl }: { x: number; y: number; hl?: boolean }) => (
  <g transform={`translate(${x - 9} ${y - 11})`} className={hl ? 'ig-hl-s' : 'ig-ink-s'} fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 1v12M5 5l4-4 4 4M4 8H2.5v13h13V8H14" />
  </g>
)
const Ring = ({ x, y, r = 16 }: { x: number; y: number; r?: number }) => <circle className="ig-ring" cx={x} cy={y} r={r} />
const Row = ({ y, label, hl, icon }: { y: number; label: string; hl?: boolean; icon?: string }) => (
  <g>
    <rect x="20" y={y} width="220" height="24" rx="6" className={hl ? 'ig-hl-bg' : 'ig-card'} />
    <text x="32" y={y + 16} className={hl ? 'ig-hl-t' : 'ig-t'} fontWeight={hl ? 700 : 400}>{label}</text>
    {icon && <text x="226" y={y + 16} textAnchor="end" className={hl ? 'ig-hl-t' : 'ig-t'}>{icon}</text>}
  </g>
)
const Page = () => (
  <>
    <rect x="1" y="1" width="258" height="118" rx="12" className="ig-screen" />
    <rect x="16" y="14" width="140" height="8" rx="4" className="ig-line" />
    <rect x="16" y="28" width="200" height="6" rx="3" className="ig-line" />
    <rect x="16" y="40" width="170" height="6" rx="3" className="ig-line" />
  </>
)

function Picture({ pic }: { pic: Pic }) {
  let inner: ReactNode
  switch (pic) {
    case 'safari-bar': inner = <>
      <Page />
      <rect x="1" y="74" width="258" height="45" className="ig-bar" />
      <rect x="40" y="80" width="180" height="14" rx="7" className="ig-card" />
      <text x="130" y="91" textAnchor="middle" className="ig-t small">cortecerto.pt</text>
      <text x="28" y="112" className="ig-ink-t">‹</text><text x="72" y="112" className="ig-mute-t">›</text>
      <ShareGlyph x={130} y={108} hl /><Ring x={130} y={106} r={13} />
      <text x="188" y="112" className="ig-ink-t">▢</text><text x="232" y="112" className="ig-ink-t">⧉</text>
    </>; break
    case 'safari26-bar': inner = <>
      <Page />
      <rect x="1" y="84" width="258" height="35" className="ig-bar" />
      <circle cx="24" cy="101" r="11" className="ig-card" /><text x="24" y="105" textAnchor="middle" className="ig-ink-t">‹</text>
      <rect x="42" y="90" width="170" height="22" rx="11" className="ig-card" />
      <text x="127" y="105" textAnchor="middle" className="ig-t small">cortecerto.pt</text>
      <circle cx="235" cy="101" r="12" className="ig-hl-bg" /><text x="235" y="105" textAnchor="middle" className="ig-hl-t" fontWeight="800">···</text>
      <Ring x={235} y={101} />
    </>; break
    case 'menu-share': inner = <>
      <Page />
      <rect x="110" y="14" width="140" height="96" rx="12" className="ig-card ig-shadow" />
      <text x="124" y="34" className="ig-t">Copiar</text>
      <rect x="116" y="42" width="128" height="22" rx="6" className="ig-hl-bg" />
      <text x="124" y="57" className="ig-hl-t" fontWeight="700">Partilhar</text><ShareGlyph x={232} y={54} hl />
      <text x="124" y="80" className="ig-t">Favoritos</text>
      <text x="124" y="100" className="ig-t">Nova aba</text>
    </>; break
    case 'share-sheet': inner = <>
      <rect x="1" y="1" width="258" height="118" rx="12" className="ig-bar" />
      <Row y={8} label="Copiar" icon="⧉" />
      <Row y={36} label="Adicionar aos favoritos" icon="☆" />
      <Row y={64} label="Adicionar ao ecrã principal" icon="⊞" hl />
      <Row y={92} label="Marcar" icon="✎" />
    </>; break
    case 'add-top': case 'add-top-26': inner = <>
      <rect x="1" y="1" width="258" height="118" rx="12" className="ig-bar" />
      <text x="14" y="22" className="ig-link-t">Cancelar</text>
      <text x="130" y="22" textAnchor="middle" className="ig-t small" fontWeight="700">Ecrã principal</text>
      <rect x="186" y="8" width="66" height="20" rx="10" className="ig-hl-bg" />
      <text x="219" y="22" textAnchor="middle" className="ig-hl-t" fontWeight="700">Adicionar</text>
      <rect x="14" y="38" width="232" height="34" rx="8" className="ig-card" />
      <image href="/icon-192.png" x="22" y="43" width="24" height="24" />
      <text x="56" y="59" className="ig-t">CorteCerto</text>
      {pic === 'add-top-26' && <>
        <rect x="14" y="80" width="232" height="28" rx="8" className="ig-card" />
        <text x="24" y="98" className="ig-t">Abrir como app web</text>
        <rect x="208" y="86" width="30" height="16" rx="8" className="ig-ok" /><circle cx="230" cy="94" r="6.5" fill="#fff" />
      </>}
    </>; break
    case 'top-share': inner = <>
      <rect x="1" y="1" width="258" height="118" rx="12" className="ig-screen" />
      <rect x="1" y="1" width="258" height="32" rx="12" className="ig-bar" />
      <rect x="14" y="8" width="190" height="18" rx="9" className="ig-card" />
      <text x="109" y="21" textAnchor="middle" className="ig-t small">cortecerto.pt</text>
      <ShareGlyph x={232} y={19} hl /><Ring x={232} y={17} r={14} />
      <rect x="16" y="48" width="140" height="8" rx="4" className="ig-line" />
      <rect x="16" y="64" width="200" height="6" rx="3" className="ig-line" />
      <rect x="16" y="78" width="170" height="6" rx="3" className="ig-line" />
    </>; break
    case 'home': inner = <>
      <rect x="1" y="1" width="258" height="118" rx="12" className="ig-home" />
      {[0, 1, 2, 3].map(c => [0, 1].map(r => (c === 2 && r === 1) ? null :
        <rect key={`${c}${r}`} x={38 + c * 52} y={14 + r * 52} width="34" height="34" rx="9" fill="rgba(255,255,255,.35)" />))}
      <image href="/icon-192.png" x="142" y="66" width="34" height="34" />
      <rect x="140" y="64" width="38" height="38" rx="10" fill="none" stroke="#fff" strokeWidth="2.5" />
      <text x="159" y="114" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">CorteCerto</text>
    </>; break
    case 'android-dots': case 'samsung-bar': {
      const top = pic === 'android-dots'
      inner = <>
        <rect x="1" y="1" width="258" height="118" rx="12" className="ig-screen" />
        <rect x="1" y={top ? 1 : 86} width="258" height={top ? 32 : 33} rx={top ? 12 : 0} className="ig-bar" />
        {top ? <>
          <rect x="14" y="8" width="196" height="18" rx="9" className="ig-card" />
          <text x="112" y="21" textAnchor="middle" className="ig-t small">cortecerto.pt</text>
          <circle cx="236" cy="17" r="10" className="ig-hl-bg" /><text x="236" y="23" textAnchor="middle" className="ig-hl-t" fontSize="16" fontWeight="800">⋮</text><Ring x={236} y={17} r={13} />
        </> : <>
          <text x="30" y="108" className="ig-ink-t">‹</text><text x="80" y="108" className="ig-mute-t">›</text><text x="130" y="108" className="ig-ink-t">⌂</text>
          <circle cx="232" cy="103" r="10" className="ig-hl-bg" /><text x="232" y="108" textAnchor="middle" className="ig-hl-t" fontSize="16" fontWeight="800">☰</text><Ring x={232} y={103} r={13} />
        </>}
        <rect x="16" y={top ? 48 : 16} width="140" height="8" rx="4" className="ig-line" />
        <rect x="16" y={top ? 64 : 32} width="200" height="6" rx="3" className="ig-line" />
      </>
      break
    }
    case 'android-menu': case 'samsung-menu': inner = <>
      <rect x="1" y="1" width="258" height="118" rx="12" className="ig-screen" />
      <rect x="70" y="6" width="182" height="108" rx="10" className="ig-card ig-shadow" />
      {(pic === 'android-menu'
        ? ['Novo separador', 'Histórico', 'Partilhar…', 'Instalar app']
        : ['Favoritos', 'Partilhar', 'Adicionar página a', 'Definições']).map((l, i) => {
        const hl = (pic === 'android-menu' && i === 3) || (pic === 'samsung-menu' && i === 2)
        return <g key={l}>
          {hl && <rect x="76" y={12 + i * 25} width="170" height="22" rx="6" className="ig-hl-bg" />}
          <text x="86" y={27 + i * 25} className={hl ? 'ig-hl-t' : 'ig-t'} fontWeight={hl ? 700 : 400}>{l}</text>
        </g>
      })}
    </>; break
    case 'confirm': inner = <>
      <rect x="1" y="1" width="258" height="118" rx="12" fill="rgba(0,0,0,.35)" />
      <rect x="30" y="14" width="200" height="92" rx="12" className="ig-card ig-shadow" />
      <image href="/icon-192.png" x="44" y="26" width="26" height="26" />
      <text x="80" y="38" className="ig-t" fontWeight="700">Instalar app?</text>
      <text x="80" y="52" className="ig-t small">CorteCerto · cortecerto.pt</text>
      <text x="130" y="90" textAnchor="middle" className="ig-link-t">Cancelar</text>
      <rect x="160" y="76" width="60" height="22" rx="11" className="ig-hl-bg" />
      <text x="190" y="91" textAnchor="middle" className="ig-hl-t" fontWeight="700">Instalar</text>
    </>; break
    case 'pc-bar': inner = <>
      <rect x="1" y="1" width="258" height="118" rx="10" className="ig-screen" />
      <rect x="1" y="1" width="258" height="34" rx="10" className="ig-bar" />
      <rect x="40" y="8" width="190" height="20" rx="10" className="ig-card" />
      <text x="54" y="22" className="ig-t small">cortecerto.pt/app</text>
      <g transform="translate(206 11)" className="ig-hl-s" fill="none" strokeWidth="1.6" strokeLinecap="round">
        <rect x="0" y="1" width="14" height="10" rx="1.5" /><path d="M7 3v6M4.5 6.5 7 9l2.5-2.5M4 14h6" />
      </g>
      <Ring x={213} y={18} r={13} />
      <text x="246" y="23" textAnchor="middle" className="ig-ink-t">⋮</text>
      <rect x="16" y="50" width="140" height="8" rx="4" className="ig-line" />
      <rect x="16" y="66" width="200" height="6" rx="3" className="ig-line" />
    </>; break
    case 'mac-file': inner = <>
      <rect x="1" y="1" width="258" height="118" rx="10" className="ig-screen" />
      <rect x="1" y="1" width="258" height="18" rx="10" className="ig-bar" />
      <text x="30" y="14" className="ig-t small" fontWeight="700">Safari</text>
      <rect x="66" y="4" width="44" height="13" rx="3" className="ig-hl-bg" />
      <text x="88" y="14" textAnchor="middle" className="ig-hl-t small" fontWeight="700">Ficheiro</text>
      <text x="124" y="14" className="ig-t small">Editar</text>
      <rect x="66" y="20" width="150" height="88" rx="8" className="ig-card ig-shadow" />
      <text x="76" y="38" className="ig-t small">Nova janela</text>
      <text x="76" y="56" className="ig-t small">Abrir ficheiro…</text>
      <rect x="70" y="64" width="142" height="18" rx="4" className="ig-hl-bg" />
      <text x="76" y="77" className="ig-hl-t small" fontWeight="700">Adicionar à Dock…</text>
      <text x="76" y="98" className="ig-t small">Fechar janela</text>
    </>; break
    case 'inapp': inner = <>
      <rect x="1" y="1" width="258" height="118" rx="12" className="ig-screen" />
      <rect x="1" y="1" width="258" height="32" rx="12" className="ig-bar" />
      <text x="18" y="22" className="ig-ink-t">✕</text>
      <text x="130" y="21" textAnchor="middle" className="ig-t small">cortecerto.pt</text>
      <circle cx="238" cy="17" r="10" className="ig-hl-bg" /><text x="238" y="21" textAnchor="middle" className="ig-hl-t" fontWeight="800">···</text><Ring x={238} y={17} r={13} />
      <rect x="110" y="38" width="140" height="44" rx="8" className="ig-card ig-shadow" />
      <rect x="114" y="42" width="132" height="18" rx="5" className="ig-hl-bg" />
      <text x="122" y="55" className="ig-hl-t small" fontWeight="700">Abrir no browser</text>
      <text x="122" y="75" className="ig-t small">Copiar link</text>
    </>; break
  }
  return <svg className="ig-pic" viewBox="0 0 260 120" role="img" aria-hidden="true">{inner}</svg>
}
