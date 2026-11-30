import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { authError, MIN_PASSWORD } from '../lib/auth'
import { track } from '../lib/track'
import { industryById, saveSector } from '../lib/industries'
import { askSalonOnEntry } from '../lib/mySalon'
import { loadDraft } from '../lib/setupDraft'
import AskFounder from './AskFounder'

type Mode = 'entrar' | 'criar' | 'link' | 'esqueci'
/**
 * Login for the salon panel: email and password (works inside the installed app, where an
 * email link would open the browser instead), a new account, or a link by email.
 */
export default function Login() {
  // ?conta=nova (the site's "Experimentar" buttons): open on "Criar conta".
  const [mode, setMode] = useState<Mode>(() => new URLSearchParams(location.search).get('conta') === 'nova' ? 'criar' : 'entrar')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  // ?entrou=1: an email link signs in on another page load, and Hoje still asks which salon.
  const back = location.origin + '/painel?entrou=1'
  // ?setor=unhas: the kind of business picked on the site; the salon wizard starts there (lib/industries.ts).
  const [sector] = useState(() => {
    const ind = industryById(new URLSearchParams(location.search).get('setor'))
    if (ind) saveSector(ind.id)
    return ind
  })
  // A page built on /experimentar waits in this browser for the account.
  const [draft] = useState(() => loadDraft())
  useEffect(() => { if (mode === 'criar') track('registo_aberto', { page: 'registo', key: 'registo_aberto' }) }, [mode])

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(undefined)
    if ((mode === 'entrar' || mode === 'criar') && password.length < MIN_PASSWORD) return setMsg({ ok: false, text: `A palavra-passe precisa de pelo menos ${MIN_PASSWORD} caracteres.` })
    setBusy(true)
    const r = mode === 'entrar' ? await supabase.auth.signInWithPassword({ email, password })
      : mode === 'criar' ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: back } })
      : mode === 'link' ? await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: back } })
      : await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/palavra-passe' })
    setBusy(false)
    if (r.error) return setMsg({ ok: false, text: authError(r.error.message) })
    if (mode === 'criar') track('conta_criada', { page: 'registo' })
    if (mode === 'entrar') { askSalonOnEntry(); return location.assign('/painel') }
    if (mode === 'criar' && 'data' in r && r.data && 'session' in r.data && r.data.session) return location.assign('/painel')
    setMsg({ ok: true, text: {
      criar: `Conta criada. Enviámos um email para ${email}: abra o link para confirmar e depois entre aqui.`,
      link: `Enviámos um link de acesso para ${email}.`,
      esqueci: `Enviámos um link para ${email} para escolher uma nova palavra-passe.`,
      entrar: '',
    }[mode] })
  }

  const go = (m: Mode) => { setMode(m); setMsg(undefined) }
  const needsPassword = mode === 'entrar' || mode === 'criar'
  return (
    <main className="page">
      <h1>{mode === 'criar' ? (sector?.signup ?? 'Crie o seu salão') : 'Painel do salão'}</h1>
      {mode === 'criar' && <>
        <p className="muted" style={{ marginTop: -4 }}>30 dias grátis, sem cartão e sem fidelização.</p>
        <AskFounder page="registo" where="registo" />
        {draft && <p className="card soft small">A página{draft.name ? <> de <b>{draft.name}</b></> : ''} que montámos fica guardada, com os serviços e o estilo. Crie a conta e a seguir confirme o horário e publique o link.</p>}
        <p className="muted small" style={{ margin: '0 0 8px' }}>Depois de criar o salão, ajudamos a pôr o link de marcações no Instagram, Google, Facebook, TikTok e WhatsApp.</p>
        <ol className="signup-steps" aria-label="Como funciona">
          <li className="now"><b>Conta</b><span>Email e palavra-passe</span></li>
          <li><b>Salão</b><span>Nome, serviços e horário</span></li>
          <li><b>No ar</b><span>O seu link de marcação</span></li>
        </ol>
      </>}
      <div className="chips admin-tabs" role="tablist">
        <button role="tab" aria-selected={mode === 'entrar'} className={`chip${mode === 'entrar' ? ' on' : ''}`} onClick={() => go('entrar')}>Entrar</button>
        <button role="tab" aria-selected={mode === 'criar'} className={`chip${mode === 'criar' ? ' on' : ''}`} onClick={() => go('criar')}>Criar conta</button>
      </div>
      <form onSubmit={submit} className="card">
        {mode === 'link' && <p className="muted small">Receba um link por email e entre sem palavra-passe.</p>}
        {mode === 'esqueci' && <p className="muted small">Enviamos um link para escolher uma nova palavra-passe. Serve também para quem ainda não tem uma.</p>}
        <label>Email<input type="email" autoComplete="email" value={email} onChange={e => { e.target.setCustomValidity(''); setEmail(e.target.value) }} required
          onInvalid={e => e.currentTarget.setCustomValidity(e.currentTarget.validity.valueMissing ? 'Introduza o seu email.' : 'Este email não parece completo. Confirme, por exemplo nome@gmail.com.')} /></label>
        {needsPassword && (
          <label>Palavra-passe
            <span className="row" style={{ flexWrap: 'nowrap' }}>
              <input type={show ? 'text' : 'password'} autoComplete={mode === 'criar' ? 'new-password' : 'current-password'} value={password} minLength={MIN_PASSWORD} onChange={e => { e.target.setCustomValidity(''); setPassword(e.target.value) }} required
                onInvalid={e => e.currentTarget.setCustomValidity(e.currentTarget.validity.valueMissing ? 'Introduza a palavra-passe.' : `A palavra-passe precisa de pelo menos ${MIN_PASSWORD} caracteres.`)} />
              <button type="button" className="link" onClick={() => setShow(!show)}>{show ? 'Esconder' : 'Mostrar'}</button>
            </span>
          </label>
        )}
        {mode === 'criar' && <p className="muted small">Pelo menos {MIN_PASSWORD} caracteres.</p>}
        <button className="btn" disabled={busy}>{busy ? 'Um momento…' : { entrar: 'Entrar', criar: 'Criar conta e continuar', link: 'Receber link de acesso', esqueci: 'Enviar link' }[mode]}</button>
        {msg && <p className={msg.ok ? 'ok' : 'error'} role="alert">{msg.text}</p>}
        {mode === 'criar' && <p className="muted small signup-next">{draft ? 'A seguir: confirme os serviços e o horário e publique o link para os clientes marcarem.' : 'A seguir: 4 perguntas rápidas sobre o salão e recebe logo o link para os clientes marcarem.'} Só paga se quiser continuar ao fim de 30 dias.</p>}
      </form>
      <p className="row" style={{ justifyContent: 'center', gap: 16 }}>
        {mode !== 'esqueci' && <button className="link" onClick={() => go('esqueci')}>Esqueci-me da palavra-passe</button>}
        {mode !== 'link' && <button className="link" onClick={() => go('link')}>Entrar com link por email</button>}
        {(mode === 'link' || mode === 'esqueci') && <button className="link" onClick={() => go('entrar')}>Entrar com palavra-passe</button>}
      </p>
    </main>
  )
}
