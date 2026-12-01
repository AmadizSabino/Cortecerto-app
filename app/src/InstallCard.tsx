import { useState } from 'react'
import { useInstall } from './lib/install'
import InstallGuide, { guideTitle } from './components/InstallGuide'
import { track } from './lib/track'

const KEY = 'cortecerto-install-hidden'
const hidden = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }

/**
 * Install the app on the phone. On the agenda it shows once, until installed or
 * closed ("Agora não"); in Mais and on /no-ar it is always there (`always`).
 * One button, which always does something: the browser's own "Instalar?" dialog where the
 * browser has one (Chrome, Edge, Android), otherwise the steps with pictures (iPhone, Safari…).
 */
export default function InstallCard({ always = false }: { always?: boolean }) {
  const inst = useInstall()
  const [show, setShow] = useState(() => always || !hidden())
  const [guide, setGuide] = useState(false)
  const [busy, setBusy] = useState(false)

  function close() {
    try { localStorage.setItem(KEY, '1') } catch { /* private mode */ }
    setShow(false)
  }

  async function tap() {
    setBusy(true)
    const opened = await inst.install()
    setBusy(false)
    if (opened) { if (!always) close(); return }
    track('cta', { page: 'painel', detail: 'instalar-passos' })
    setGuide(true)
  }

  if (inst.installed) return always ? <p className="muted small">A app já está instalada neste aparelho.</p> : null
  if (!show) return null
  const ios = inst.platform === 'ios'
  return (
    <section className="card install-card">
      <img src="/icon-192.png" alt="" width={44} height={44} />
      <div>
        <strong>{inst.platform === 'desktop' ? 'Instale a CorteCerto neste computador' : 'Instale a CorteCerto no telemóvel'}</strong>
        <p className="muted small">{ios
          ? 'Abre como uma app, com o seu ícone, e pode receber avisos das marcações. No iPhone são uns toques: mostramos onde.'
          : 'Abre como uma app, sem barra do browser, e fica a um toque.'}</p>
        <div className="actions">
          <button className="btn-inline" onClick={tap} disabled={busy}>{busy ? 'A abrir…' : inst.canPrompt ? 'Instalar agora' : ios ? guideTitle() : 'Instalar'}</button>
          {!always && <button className="link" onClick={close}>Agora não</button>}
        </div>
      </div>
      {guide && <InstallGuide sheet onClose={() => setGuide(false)} link={`${location.origin}/app`} />}
    </section>
  )
}
