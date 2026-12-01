import { useState } from 'react'
import { inAppBrowser, useInstall } from '../lib/install'
import InstallGuide from './InstallGuide'
import { track, type TrackPage } from '../lib/track'

/**
 * "Guardar no ecrã" for clients on the salon's booking page: one tap where the browser allows it
 * (Android, computer), and the steps with pictures elsewhere (iPhone). Hidden once installed, and
 * on a computer unless `desktop`.
 */
export default function SaveToHome({ name, title, text, desktop, icon = '/icon-192.png', page }: {
  name: string; title: string; text: string; desktop?: boolean; icon?: string; page: TrackPage
}) {
  const inst = useInstall()
  const [guide, setGuide] = useState(false)
  if (inst.installed) return null
  if (inst.platform === 'desktop' && !desktop) return null
  const stuck = inAppBrowser()

  async function tap() {
    if (await inst.install(page)) return
    track('cta', { page, detail: 'instalar-passos' })
    setGuide(true)
  }

  return (
    <section className="card install-card">
      <img src={icon} alt="" width={44} height={44} />
      <div>
        <strong>{title}</strong>
        <p className="muted small">{stuck ? 'Este link abriu dentro de outra app, que não deixa guardar. Toque no botão para ver como abrir no browser.' : text}</p>
        <div className="actions"><button className="btn-inline" onClick={tap}>Guardar no ecrã</button></div>
      </div>
      {guide && <InstallGuide sheet name={name} onClose={() => setGuide(false)} />}
    </section>
  )
}
