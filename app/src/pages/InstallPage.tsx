import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import InstallGuide from '../components/InstallGuide'
import { STORES, guideKind, platform, useInstall } from '../lib/install'
import { qrPath } from '../lib/qr'
import { publicOrigin } from '../lib/publicOrigin'
import { track } from '../lib/track'

/**
 * cortecerto.pt/app: one link (and QR) to install CorteCerto on any device.
 * One big "Instalar a app" button: where the browser has its own install dialog (Chrome, Edge,
 * Android) the button opens it straight away, and the person only confirms. Where it has none
 * (iPhone and Mac Safari, Firefox, in-app browsers) the steps with pictures are already on the page,
 * because no website can install itself there.
 */
export default function InstallPage() {
  const inst = useInstall()
  const p = platform()
  const kind = guideKind()
  const store = p === 'ios' ? STORES.ios : p === 'android' ? STORES.android : ''
  const here = `${publicOrigin()}/app`
  const qr = qrPath(here)
  // Safari has no install dialog at all: show the steps without making people tap first.
  const noDialog = kind.startsWith('ios') || kind.startsWith('ipad') || kind === 'mac-safari' || kind === 'desktop-other' || kind === 'inapp'
  const [steps, setSteps] = useState(noDialog)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const guideRef = useRef<HTMLDivElement>(null)

  useEffect(() => { track('cta', { page: 'outra', detail: `instalar-pagina-${kind}`, key: 'instalar-pagina' }) }, [kind])

  async function tap() {
    setBusy(true)
    const opened = await inst.install()
    setBusy(false)
    if (opened) { setDone(true); return }
    track('cta', { page: 'outra', detail: `instalar-passos-${kind}` })
    setSteps(true)
    setTimeout(() => guideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  return (
    <main className="page" style={{ maxWidth: 520 }}>
      <header style={{ textAlign: 'center', marginTop: 24 }}>
        <img src="/icon-192.png" alt="" width={72} height={72} style={{ borderRadius: 16 }} />
        <h1 style={{ margin: '12px 0 4px' }}>CorteCerto</h1>
        <p className="muted" style={{ margin: 0 }}>A app para gerir o salão: agenda, clientes e marcações online.</p>
      </header>

      {inst.installed || done ? (
        <div className="card soft install-done" style={{ marginTop: 24 }}>
          <strong>{done ? 'Pronto, a app está a ser instalada.' : 'A app já está instalada neste aparelho.'}</strong>
          <p style={{ margin: '8px 0 0' }}>{done
            ? <>Procure o ícone <b>CorteCerto</b> no ecrã {p === 'desktop' ? 'ou no menu Iniciar' : 'principal'} e abra-a por aí.</>
            : <Link to="/painel">Abrir o painel ›</Link>}</p>
        </div>
      ) : store ? (
        <a className="btn" style={{ marginTop: 24 }} href={store}>{p === 'ios' ? 'Instalar na App Store' : 'Instalar no Google Play'}</a>
      ) : (
        <section className="install-hero" style={{ marginTop: 24 }}>
          {!noDialog && <button className="btn" onClick={tap} disabled={busy}>{busy ? 'A abrir…' : p === 'desktop' ? 'Instalar neste computador' : 'Instalar a app'}</button>}
          {!noDialog && !steps && <p className="muted small">Abre-se uma janela a perguntar se quer instalar: toque em <b>Instalar</b>. Mais nada.</p>}
          {noDialog && kind !== 'inapp' && kind !== 'desktop-other' && kind !== 'ios-other' && (
            <p style={{ margin: 0 }}>{p === 'ios'
              ? 'A Apple não deixa nenhum site instalar-se sozinho no iPhone, mas são só uns toques. Siga as imagens:'
              : 'Siga as imagens:'}</p>
          )}
        </section>
      )}

      {!inst.installed && !done && !store && steps && (
        <div ref={guideRef} className="card" style={{ marginTop: 16 }}>
          <InstallGuide link={here} />
        </div>
      )}

      {!inst.installed && p !== 'desktop' && (
        <p className="muted small">Depois de instalar, abra a CorteCerto pelo ícone e entre com o seu email e palavra-passe (só da primeira vez).</p>
      )}

      {p === 'desktop' && (
        <div className="card" style={{ textAlign: 'center' }}>
          <strong>No telemóvel ou no tablet</strong>
          <p className="muted small" style={{ margin: '4px 0 12px' }}>Aponte a câmara para este código e siga o passo que aparece.</p>
          <svg viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} width="180" height="180" role="img" aria-label={`Código QR para ${here}`} style={{ background: '#fff' }} shapeRendering="crispEdges">
            <path d={qr.d} fill="#1d1b18" />
          </svg>
        </div>
      )}

      <p className="muted small" style={{ textAlign: 'center', marginTop: 24 }}>
        É cliente de um salão? Não precisa de instalar nada: marque pelo link do salão.<br />
        <Link to="/">Saber mais sobre a CorteCerto</Link>
      </p>
    </main>
  )
}
