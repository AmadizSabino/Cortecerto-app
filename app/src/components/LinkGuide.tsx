import { useState } from 'react'
import Icon from './Icon'
import { track } from '../lib/track'

/** Where clients look for a salon, and how to put the booking link there (Mais › "Pôr o link onde os clientes procuram"). */
const PLACES: { id: string; name: string; open?: [string, string]; steps: string[] }[] = [
  { id: 'instagram', name: 'Instagram', open: ['Abrir o Instagram', 'https://www.instagram.com/accounts/edit/'],
    steps: ['Perfil › Editar perfil › Links › Adicionar link externo: cole o link.', 'Numa conta profissional: Editar perfil › Botões de ação › Reservar › escolha "Outro" ou "Site" e cole o link.', 'Nas Histórias, use o autocolante "Link" com o mesmo link.'] },
  { id: 'google', name: 'Google (Pesquisa e Maps)', open: ['Abrir o Perfil da Empresa', 'https://business.google.com/'],
    steps: ['No Google, pesquise o nome do salão e toque em "Editar perfil" (com a conta que gere o perfil).', 'Em Contacto › Links de marcação (ou "Marcações"), cole o link.', 'Pode demorar alguns dias a aparecer o botão "Marcar" para os clientes.'] },
  { id: 'facebook', name: 'Facebook', open: ['Abrir o Facebook', 'https://www.facebook.com/'],
    steps: ['Na Página do salão, toque em "Adicionar botão" (ou edite o botão que já existe).', 'Escolha "Reservar" › "Ligar a um site" e cole o link.'] },
  { id: 'tiktok', name: 'TikTok', open: ['Abrir o TikTok', 'https://www.tiktok.com/'],
    steps: ['Perfil › Editar perfil › Site: cole o link (o TikTok pode pedir uma conta de empresa).', 'Se o campo Site ainda não aparecer, ponha o link na Biografia e diga "link na bio" nos vídeos.', 'Nos vídeos, termine com "Marque pelo link no perfil".'] },
  { id: 'whatsapp', name: 'WhatsApp Business',
    steps: ['Definições › Ferramentas da empresa › Perfil da empresa › Site: cole o link.', 'Mensagem de ausência: "Para marcar a qualquer hora: <link>".', 'Publique o link no Estado de vez em quando, por exemplo quando há vagas.'] },
]

export default function LinkGuide({ link, open }: { link: string; open?: boolean }) {
  const [copied, setCopied] = useState('')
  async function copy(where: string) {
    try { await navigator.clipboard.writeText(link); setCopied(where); track('cta', { page: 'painel', detail: `link-${where}` }) } catch { /* blocked */ }
  }
  return (
    <details className="card link-guide" id="divulgar" open={open}>
      <summary><b>Pôr o link onde os clientes procuram</b><small className="muted">Instagram, Google, Facebook, TikTok e WhatsApp, passo a passo</small></summary>
      {PLACES.map(p => (
        <section key={p.id}>
          <h3>{p.name}</h3>
          <ol className="small">{p.steps.map(s => <li key={s}>{s}</li>)}</ol>
          <div className="row" style={{ justifyContent: 'flex-start' }}>
            <button className="sm" onClick={() => copy(p.id)}><Icon name="copy" size={16} />{copied === p.id ? 'Copiado' : 'Copiar o link'}</button>
            {p.open && <a className="btn ghost inline sm" href={p.open[1]} target="_blank" rel="noreferrer">{p.open[0]}</a>}
          </div>
        </section>
      ))}
      <p className="muted small" style={{ marginBottom: 0 }}>Quando tiver feito, marque "Já fiz" no cartão das 5 vitórias, em Hoje.</p>
    </details>
  )
}

/**
 * The same steps as chips, one network at a time: used on "O seu salão está no ar" right after
 * sign-up, so the owner sees from minute one that we help with every network.
 */
export function NetworkSteps({ link }: { link: string }) {
  const [sel, setSel] = useState(PLACES[0].id)
  const [copied, setCopied] = useState(false)
  const p = PLACES.find(x => x.id === sel)!
  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); track('cta', { page: 'painel', detail: `no-ar-link-${sel}` }) } catch { /* blocked */ }
  }
  return (
    <div className="network-steps">
      <div className="network-chips" role="tablist" aria-label="Onde pôr o link">
        {PLACES.map(x => <button key={x.id} type="button" role="tab" aria-selected={x.id === sel} className={x.id === sel ? 'sel' : ''}
          onClick={() => { setSel(x.id); setCopied(false) }}>{x.name.replace(' (Pesquisa e Maps)', '')}</button>)}
      </div>
      <ol className="small">{p.steps.map(s => <li key={s}>{s}</li>)}</ol>
      <div className="row" style={{ justifyContent: 'flex-start' }}>
        <button type="button" className="sm" onClick={copy}><Icon name="copy" size={16} />{copied ? 'Copiado' : 'Copiar o link'}</button>
        {p.open && <a className="btn ghost inline sm" href={p.open[1]} target="_blank" rel="noreferrer">{p.open[0]}</a>}
      </div>
    </div>
  )
}
