import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import Icon from '../components/Icon'
import PushToggle from '../components/PushToggle'
import InstallCard from '../InstallCard'
import { NetworkSteps } from '../components/LinkGuide'
import { supabase, type Salon } from '../lib/supabase'
import { loadMySalon } from '../lib/mySalon'
import { themeById, themeStyle } from '../lib/themes'
import { publicOrigin } from '../lib/publicOrigin'
import { track } from '../lib/track'

/** What to send clients so they book online. */
const shareText = (salon: Pick<Salon, 'name'>, link: string) => `Já pode marcar no ${salon.name} online, a qualquer hora: ${link}`

/**
 * /no-ar: the end of the sign-up wizard. The salon is live: share the link, switch on the
 * phone alerts and make a test booking, so the owner sees the first alert arrive.
 */
export default function LivePage() {
  const [session, setSession] = useState<Session | null>()
  const [salon, setSalon] = useState<Salon | null>()

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session)) }, [])
  useEffect(() => { if (session) loadMySalon(session.user.id).then(r => setSalon(r.salon)) }, [session])
  // Last stage of the sign-up funnel in /admin > Site (migration 0037).
  useEffect(() => { if (salon) track('passo', { page: 'registo', detail: 'no_ar', salon: salon.id, key: 'no_ar' }) }, [salon])

  if (session === null) return <Navigate to="/painel" replace />
  if (session === undefined || salon === undefined) return <main className="page"><p className="muted">A carregar…</p></main>
  if (salon === null) return <Navigate to="/registar" replace />

  const link = `${publicOrigin()}/s/${salon.slug}`
  const text = shareText(salon, link)
  async function share() {
    try { await navigator.share({ title: salon!.name, text, url: link }) } catch { /* cancelled */ }
  }

  return (
    <div className="themed" style={themeStyle(themeById(salon.theme))}><main className="page live">
      <div className="live-hero">
        <span className="live-badge" aria-hidden="true"><Icon name="check" size={32} /></span>
        <h1>O seu salão está no ar!</h1>
        <p className="muted">Os clientes de {salon.name} já podem marcar sozinhos, a qualquer hora. Faltam 4 coisas rápidas. A primeira é pôr o link no Instagram, Google, Facebook, TikTok e WhatsApp, e nós ajudamos.</p>
      </div>

      <ol className="live-steps">
        <li className="card">
          <h2>1. Ponha o link nas suas redes</h2>
          <p className="muted small" style={{ marginTop: 0 }}>É lá que os clientes procuram. Ajudamos em cada uma, passo a passo: escolha a rede.</p>
          <p className="live-link"><a href={link} target="_blank" rel="noreferrer">{link.replace(/^https?:\/\//, '')}</a></p>
          <NetworkSteps link={link} />
          <div className="actions">
            <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Enviar o link por WhatsApp</a>
            {'share' in navigator && <button type="button" onClick={share}>Partilhar…</button>}
          </div>
          <p className="muted small">Também tem o <Link to="/poster">poster com QR</Link> para o balcão, e em <Link to="/promocoes">Promoções</Link> faz posts prontos para Instagram, Facebook e TikTok. Este guia fica sempre em <Link to="/mais#divulgar">Mais</Link>.</p>
        </li>
        <li className="card">
          <h2>2. Instale a app e ligue os avisos</h2>
          <p className="muted small">Assim sabe na hora quando alguém marca, mesmo com a app fechada. No iPhone os avisos só chegam com a app instalada.</p>
          <InstallCard always />
          <PushToggle />
        </li>
        <li className="card">
          <h2>3. Faça uma marcação de teste</h2>
          <p className="muted small">Marque como se fosse um cliente e veja o aviso chegar. Depois cancele-a em Hoje.</p>
          <Link className="btn" to={`/s/${salon.slug}?teste=1`}><Icon name="calendar" size={16} />Fazer uma marcação de teste</Link>
        </li>
        <li className="card">
          <h2>4. Traga os seus clientes</h2>
          <p className="muted small">Importe a lista do programa que usava, do Excel ou dos contactos do telemóvel. Ninguém recebe mensagens: depois decide quem convidar.</p>
          <Link className="btn ghost" to="/importar"><Icon name="users" size={16} />Importar clientes</Link>
        </li>
      </ol>
      <p className="center"><Link to="/painel">Ir para o painel ›</Link></p>
    </main></div>
  )
}
