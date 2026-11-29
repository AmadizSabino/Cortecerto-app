import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'
import { supabase, type Salon } from '../lib/supabase'
import { PHOTO_BENEFITS, SETUP_ITEMS, pageSetup, setupDone, setupSnoozed, snoozeSetup, type PageSetup } from '../lib/pageSetup'

/** What the salon page has and what is missing, with the reasons to add it. Nothing here is required. */
export default function PageSetupCard({ setup, onLater, title = 'Mostre o seu espaço e a sua equipa' }: {
  setup: PageSetup; onLater?: () => void; title?: string
}) {
  const done = setupDone(setup)
  return (
    <section className="card page-setup" aria-label="Complete a sua página">
      <div className="between">
        <b><Icon name="image" size={18} /> {title}</b>
        <small className="muted">{done} de {SETUP_ITEMS.length}</small>
      </div>
      <p className="small muted" style={{ margin: '4px 0 8px' }}>Não é obrigatório, mas ajuda. As fotos aparecem na sua página de marcação.</p>
      <ul className="setup-list">
        {SETUP_ITEMS.map(i => (
          <li key={i.key} className={setup[i.key] ? 'done' : ''}>
            <Icon name={setup[i.key] ? 'check' : 'plus'} size={16} />
            {setup[i.key] ? <span>{i.label}</span> : <Link to={i.where}>{i.label}</Link>}
          </li>
        ))}
      </ul>
      <details className="small">
        <summary>Porque vale a pena</summary>
        <ul>{PHOTO_BENEFITS.map(b => <li key={b}>{b}</li>)}</ul>
      </details>
      {onLater && <div className="row" style={{ justifyContent: 'flex-end' }}><button className="link" onClick={onLater}>Agora não</button></div>}
    </section>
  )
}

/** The card in Hoje: shown while the salon page misses photos or words, until "Agora não" (14 days). */
export function PageSetupNudge({ salon }: { salon: Salon }) {
  const [setup, setSetup] = useState<PageSetup | null>(null)
  const [hidden, setHidden] = useState(() => setupSnoozed(salon.id))
  useEffect(() => {
    if (hidden) return
    Promise.all([
      supabase.from('salon_photos').select('kind').eq('salon_id', salon.id),
      supabase.from('professionals').select('*').eq('salon_id', salon.id).eq('active', true),
    ]).then(([ph, pr]) => {
      if (ph.error || pr.error) return // before migration 0043 (kind): nothing to suggest yet
      setSetup(pageSetup(salon, ph.data ?? [], (pr.data ?? []) as { photo_path?: string | null }[]))
    })
  }, [salon, hidden])
  if (hidden || !setup || setupDone(setup) === SETUP_ITEMS.length) return null
  return <PageSetupCard setup={setup} onLater={() => { snoozeSetup(salon.id); setHidden(true) }} />
}
