import { useState } from 'react'
import Icon from './Icon'
import { track, type TrackPage } from '../lib/track'

/**
 * "Dúvidas? Peça que lhe liguemos": the salon leaves its number (and the question, if it wants) and
 * Francisco calls back. Lands in /admin > Contactos and by email (worker/demo.ts, kind 'ligar').
 * Francisco's own number is never shown on the site or in the app.
 */
export default function AskFounder({ page, where, floating }: { page: TrackPage; where: string; floating?: boolean }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: '', phone: '', question: '', website: '' })
  const [state, setState] = useState<'a_enviar' | 'feito' | { error: string }>()

  // A div, not a form: the button also sits inside other forms (Experimentar, sign-up).
  async function send() {
    if (f.phone.replace(/\D/g, '').length < 9) { setState({ error: 'Escreva um telemóvel com 9 dígitos.' }); return }
    setState('a_enviar')
    const res = await fetch('/api/demo-request', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...f, kind: 'ligar', where: `${page}-${where}` }),
    }).catch(() => null)
    const out = await res?.json().catch(() => null) as { ok?: boolean; message?: string } | null
    if (out?.ok) { setState('feito'); track('cta', { page, detail: `ligar-${where}` }) }
    else setState({ error: out?.message ?? 'Não foi possível enviar. Tente daqui a pouco.' })
  }

  const button = (
    <button type="button" className={floating ? 'ask-founder floating' : 'ask-founder'} aria-expanded={open}
      onClick={() => { setOpen(!open); if (!open) track('cta', { page, detail: `duvidas-${where}` }) }} aria-label="Dúvidas? Peça que lhe liguemos">
      <Icon name="phone" size={18} /><span>Dúvidas? Ligamos-lhe</span>
    </button>
  )
  if (!open) return button

  return (
    <>
      {button}
      <div className={floating ? 'ask-panel floating' : 'ask-panel'} role="dialog" aria-label="Peça que lhe liguemos">
        {state === 'feito' ? <>
          <p style={{ margin: 0 }}><strong>Obrigado!</strong> Ligamos-lhe ou enviamos mensagem nas próximas 24 horas úteis.</p>
          <button type="button" className="link" onClick={() => setOpen(false)}>Fechar</button>
        </> : (
          <div className="ask-form" onKeyDown={e => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); send() } }}>
            <strong>Deixe o seu número e ligamos-lhe</strong>
            <label>O seu nome<input value={f.name} maxLength={120} autoComplete="name" onChange={e => setF({ ...f, name: e.target.value })} /></label>
            <label>Telemóvel<input value={f.phone} inputMode="tel" autoComplete="tel" placeholder="912 345 678" onChange={e => setF({ ...f, phone: e.target.value })} /></label>
            <label>A sua dúvida <span className="muted">(opcional)</span><textarea rows={2} maxLength={600} value={f.question} placeholder="Ex.: dá para o meu tipo de salão?" onChange={e => setF({ ...f, question: e.target.value })} /></label>
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={e => setF({ ...f, website: e.target.value })} />
            {typeof state === 'object' && <p className="error" role="alert">{state.error}</p>}
            <div className="row">
              <button type="button" className="btn" disabled={state === 'a_enviar'} onClick={send}>{state === 'a_enviar' ? 'A enviar…' : 'Pedir que me liguem'}</button>
              <button type="button" className="link" onClick={() => setOpen(false)}>Cancelar</button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
