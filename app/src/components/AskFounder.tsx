import { useState } from 'react'
import Icon from './Icon'
import { track, type TrackPage } from '../lib/track'

type Mode = 'ligar' | 'pergunta' | 'sugestao'
const MODES: { id: Mode; label: string; title: string; send: string; done: string }[] = [
  { id: 'ligar', label: 'Ligamos-lhe', title: 'Deixe o seu número e ligamos-lhe', send: 'Pedir que me liguem', done: 'Ligamos-lhe ou enviamos mensagem nas próximas 24 horas úteis.' },
  { id: 'pergunta', label: 'Escrever', title: 'Escreva a sua pergunta', send: 'Enviar pergunta', done: 'Respondemos nas próximas 24 horas úteis, pelo contacto que deixou.' },
  { id: 'sugestao', label: 'Sugestão', title: 'O que gostava que a CorteCerto fizesse?', send: 'Enviar sugestão', done: 'Lemos todas as sugestões. As que mais salões pedem entram primeiro.' },
]

/**
 * "Dúvidas ou sugestões?": the salon asks for a call, writes a question (answered by phone or email)
 * or leaves a suggestion. Lands in /admin > Contactos and by email (worker/demo.ts).
 * Francisco's own number is never shown on the site or in the app.
 */
export default function AskFounder({ page, where, floating, salon, start = 'ligar' }: { page: TrackPage; where: string; floating?: boolean; salon?: string; start?: Mode }) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>(start)
  const [f, setF] = useState({ name: '', phone: '', email: '', question: '', website: '' })
  const [state, setState] = useState<'a_enviar' | 'feito' | { error: string }>()
  const m = MODES.find(x => x.id === mode)!

  // A div, not a form: the button also sits inside other forms (Experimentar, sign-up).
  async function send() {
    const phoneOk = f.phone.replace(/\D/g, '').length >= 9
    if (mode === 'ligar' && !phoneOk) { setState({ error: 'Escreva um telemóvel com 9 dígitos.' }); return }
    if (mode !== 'ligar' && f.question.trim().length < 3) { setState({ error: mode === 'sugestao' ? 'Escreva a sua sugestão.' : 'Escreva a sua pergunta.' }); return }
    if (mode === 'pergunta' && !phoneOk && !f.email.includes('@')) { setState({ error: 'Deixe um telemóvel ou um email para lhe respondermos.' }); return }
    setState('a_enviar')
    const res = await fetch('/api/demo-request', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      // Only the fields shown in this mode: a half-typed number from another tab must not block the send.
      body: JSON.stringify({ ...f, phone: mode === 'sugestao' ? '' : f.phone, email: mode === 'ligar' ? '' : f.email, salon: salon ?? '', kind: mode, where: `${page}-${where}` }),
    }).catch(() => null)
    const out = await res?.json().catch(() => null) as { ok?: boolean; message?: string } | null
    if (out?.ok) { setState('feito'); track('cta', { page, detail: `${mode}-${where}` }) }
    else setState({ error: out?.message ?? 'Não foi possível enviar. Tente daqui a pouco.' })
  }

  const input = (k: 'name' | 'phone' | 'email', label: React.ReactNode, extra: React.InputHTMLAttributes<HTMLInputElement>) =>
    <label>{label}<input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} /></label>
  const optional = <span className="muted">(opcional)</span>

  const button = (
    <button type="button" className={floating ? 'ask-founder floating' : 'ask-founder'} aria-expanded={open}
      onClick={() => { setOpen(!open); setState(undefined); if (!open) track('cta', { page, detail: `duvidas-${where}` }) }} aria-label="Dúvidas ou sugestões? Fale connosco">
      <Icon name="phone" size={18} /><span>Dúvidas ou sugestões?</span>
    </button>
  )
  if (!open) return button

  return (
    <>
      {button}
      <div className={floating ? 'ask-panel floating' : 'ask-panel'} role="dialog" aria-label="Dúvidas ou sugestões">
        {state === 'feito' ? <>
          <p style={{ margin: 0 }}><strong>Obrigado!</strong> {m.done}</p>
          <button type="button" className="link" onClick={() => { setOpen(false); setState(undefined); setF({ ...f, question: '' }) }}>Fechar</button>
        </> : (
          <div className="ask-form" onKeyDown={e => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); send() } }}>
            <div className="ask-modes" role="tablist">
              {MODES.map(x => <button key={x.id} type="button" role="tab" aria-selected={x.id === mode} className={x.id === mode ? 'sel' : ''}
                onClick={() => { setMode(x.id); setState(undefined) }}>{x.label}</button>)}
            </div>
            <strong>{m.title}</strong>
            {mode !== 'ligar' && <label>{mode === 'sugestao' ? 'A sua sugestão' : 'A sua pergunta'}
              <textarea rows={3} maxLength={1500} value={f.question} onChange={e => setF({ ...f, question: e.target.value })}
                placeholder={mode === 'sugestao' ? 'Ex.: gostava de poder…' : 'Ex.: dá para o meu tipo de salão?'} /></label>}
            {input('name', <>O seu nome {optional}</>, { maxLength: 120, autoComplete: 'name' })}
            {mode !== 'sugestao' && input('phone', mode === 'ligar' ? 'Telemóvel' : <>Telemóvel {optional}</>, { inputMode: 'tel', autoComplete: 'tel', placeholder: '912 345 678' })}
            {mode !== 'ligar' && input('email', <>Email {mode === 'sugestao' ? <span className="muted">(se quiser resposta)</span> : optional}</>, { type: 'email', autoComplete: 'email', maxLength: 120 })}
            {mode === 'ligar' && <label>A sua dúvida {optional}<textarea rows={2} maxLength={1500} value={f.question} placeholder="Ex.: dá para o meu tipo de salão?" onChange={e => setF({ ...f, question: e.target.value })} /></label>}
            {mode === 'pergunta' && <p className="muted small" style={{ margin: 0 }}>Deixe o telemóvel ou o email, para lhe respondermos.</p>}
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={e => setF({ ...f, website: e.target.value })} />
            {typeof state === 'object' && <p className="error" role="alert">{state.error}</p>}
            <div className="row">
              <button type="button" className="btn" disabled={state === 'a_enviar'} onClick={send}>{state === 'a_enviar' ? 'A enviar…' : m.send}</button>
              <button type="button" className="link" onClick={() => setOpen(false)}>Cancelar</button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
