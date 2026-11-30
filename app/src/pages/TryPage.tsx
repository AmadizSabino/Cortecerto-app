import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { euros, initials } from '../lib/supabase'
import { photoToDataUrl } from '../lib/ai'
import { requestDraft, saveDraft, type SetupDraft } from '../lib/setupDraft'
import { SALON_TYPES, type SalonType } from '../lib/onboarding'
import { INDUSTRIES, industryById, savedSector, signupFor } from '../lib/industries'
import { themeById, themeStyle, TYPE_DEFAULT } from '../lib/themes'
import { summarizeHours } from '../lib/hours'
import { track } from '../lib/track'
import { PLAN } from '../lib/plan'
import ThemePicker from '../ThemePicker'
import Icon from '../components/Icon'
import AskFounder from '../components/AskFounder'

/**
 * /experimentar — "Veja o seu salão em 1 minuto". A photo of the price list (or a screenshot of
 * Instagram or Google, a link or some text) becomes a preview of the salon's own booking page,
 * without an account. "Ficar com esta página" keeps the draft in this browser and opens the
 * sign-up; the salon wizard then starts already filled in (OnboardingPage).
 */
export default function TryPage() {
  const nav = useNavigate()
  const [type, setType] = useState<SalonType | ''>(() => industryById(savedSector())?.type ?? '')
  const [photo, setPhoto] = useState('')
  const [link, setLink] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<SetupDraft | null>(null)
  const [theme, setTheme] = useState('')

  async function pick(file: File | undefined) {
    if (!file) return
    setError('')
    try { setPhoto(await photoToDataUrl(file, 1600)) } catch { setError('Não foi possível abrir essa imagem. Experimente outra.') }
  }

  async function build(e: React.FormEvent) {
    e.preventDefault()
    if (!photo && !link.trim() && !text.trim()) return setError('Tire uma foto à tabela de preços, cole um link ou escreva os serviços.')
    setBusy(true); setError('')
    track('cta', { page: 'registo', detail: 'experimentar-montar' })
    const r = await requestDraft({ image: photo || undefined, link: link.trim() || undefined, text: text.trim() || undefined, sector: type || null })
    setBusy(false)
    if (r.status !== 'feito') return setError(r.message)
    if (!r.draft.services.length && !r.draft.name) return setError('Não conseguimos ler serviços nem o nome. Experimente uma foto mais próxima da tabela de preços.')
    setDraft(r.draft); setTheme(TYPE_DEFAULT[r.draft.type])
    window.scrollTo(0, 0)
  }

  function keep() {
    if (!draft) return
    saveDraft({ ...draft, theme })
    track('cta', { page: 'registo', detail: 'experimentar-ficar' })
    const ind = INDUSTRIES.find(i => i.type === draft.type)
    nav(signupFor(ind?.id))
  }

  if (draft) {
    const t = themeById(theme)
    const name = draft.name || 'O seu salão'
    const missing = draft.services.filter(s => s.price_cents == null).length
    return (
      <>
        <div className="try-bar" role="note">
          <b>Esta é a sua página de marcações.</b> Os seus clientes marcam aqui, a qualquer hora, sem lhe ligar.
          <button className="btn" onClick={keep}>Ficar com esta página · {PLAN.trialDays} dias grátis</button>
          <button className="link" onClick={() => setDraft(null)}>Corrigir e tentar de novo</button>
        </div>
        <div className="themed" style={themeStyle(t)}>
          <div className="cover" />
          <div className="hero">
            <div className="row" style={{ alignItems: 'flex-end', justifyContent: 'flex-start', flexWrap: 'nowrap', gap: 14 }}>
              <span className="avatar">{initials(name)}</span>
              <textarea className="grow try-name" aria-label="Nome do salão" value={draft.name} placeholder="Nome do salão" rows={draft.name.length > 16 ? 2 : 1}
                onChange={e => setDraft({ ...draft, name: e.target.value.replace(/\n/g, ' ') })} />
            </div>
            <div className="meta">
              {(draft.address || draft.city) && <span><Icon name="pin" size={16} />{draft.address || draft.city}</span>}
              {draft.hours.length > 0 && <span><Icon name="clock" size={16} />{summarizeHours(draft.hours)}</span>}
            </div>
            {draft.about && <p className="about">{draft.about}</p>}
          </div>
          <main className="page">
            <div className="steps">{[1, 2, 3, 4].map(i => <i key={i} className={i === 1 ? 'done' : ''} />)}</div>
            <div className="step-title"><h2>O que vai fazer?</h2></div>
            {draft.services.length === 0 && <p className="muted">Não conseguimos ler os serviços. Pode escrevê-los a seguir, ao criar o salão.</p>}
            <div className="choices">
              {draft.services.map(s => (
                <div key={s.name} className="choice">
                  <span><span className="t">{s.name}</span><small>{s.duration_min} min</small></span>
                  <span className="price">{s.price_cents == null ? <small className="muted">a definir</small> : euros(s.price_cents)}</span>
                </div>
              ))}
            </div>
            {draft.team.length > 0 && <p className="muted small">Com {draft.team.join(', ')}.</p>}
            <div className="card soft small" style={{ marginTop: 16 }}>
              {missing > 0 && <p style={{ marginTop: 0 }}>{missing === 1 ? '1 serviço não tinha' : `${missing} serviços não tinham`} preço na imagem. Escolha o preço a seguir: o preço é sempre seu.</p>}
              {draft.unclear && <p style={{ marginTop: 0 }}>A confirmar: {draft.unclear}</p>}
              <p style={{ margin: 0 }}>A seguir confirma tudo, acrescenta o horário e a equipa, e a página fica no ar. Depois ajudamos, passo a passo, a pôr o link no Instagram, Google, Facebook, TikTok e WhatsApp.</p>
            </div>
            <h2>Estilo da página</h2>
            <ThemePicker value={theme} type={draft.type} onChange={setTheme} />
            <button className="btn" style={{ marginTop: 20 }} onClick={keep}>Ficar com esta página · {PLAN.trialDays} dias grátis</button>
            <p style={{ textAlign: 'center' }}><AskFounder page="registo" where="previsualizacao" /></p>
            <p className="muted small" style={{ textAlign: 'center' }}>Sem cartão e sem fidelização. Depois, {euros(PLAN.priceCents)} + IVA por mês, sem comissões.</p>
          </main>
        </div>
      </>
    )
  }

  return (
    <main className="page try-page">
      <p className="muted"><Link to="/">‹ CorteCerto</Link></p>
      <h1>Veja o seu salão em 1 minuto</h1>
      <p className="lead">Tire uma foto à sua tabela de preços e nós montamos a sua página de marcações. Sem conta e sem compromisso.</p>
      <form onSubmit={build} className="stack">
        <label>Que tipo de negócio tem? <small className="muted">(opcional)</small>
          <select value={type} onChange={e => setType(e.target.value as SalonType | '')}>
            <option value="">Escolher…</option>
            {SALON_TYPES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <label className="try-photo">
          <input type="file" accept="image/*" onChange={e => pick(e.target.files?.[0])} hidden />
          {photo
            ? <><img src={photo} alt="A sua foto" /><span className="link">Trocar a foto</span></>
            : <><span className="try-icon" aria-hidden="true">📷</span><b>Tirar foto ou escolher imagem</b><small className="muted">A tabela de preços, o cartão do salão, ou uma captura do seu Instagram ou Google</small></>}
        </label>
        <label>Ou cole o link do seu site <small className="muted">(opcional)</small>
          <input inputMode="url" value={link} onChange={e => setLink(e.target.value)} placeholder="www.osalao.pt" />
        </label>
        <details>
          <summary>Prefiro escrever os serviços</summary>
          <label>Serviços, preços e horário<textarea rows={5} value={text} onChange={e => setText(e.target.value)} aria-describedby="servicos-exemplo" placeholder={'Corte 12€\nCorte + barba 18€\nTerça a sábado, 9h às 19h'} /></label>
          <p className="muted small" id="servicos-exemplo" style={{ margin: '4px 0 0' }}>Um serviço por linha, com o preço. Pode juntar o horário no fim.</p>
        </details>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'A ler… cerca de 20 segundos' : 'Montar a minha página'}</button>
        <p className="muted small">A imagem é lida por IA só para montar a pré-visualização e não fica guardada. Os preços que não estiverem na imagem ficam para escolher por si.</p>
        <AskFounder page="registo" where="experimentar" />
        <p className="muted small">Prefere fazer tudo à mão? <Link to={signupFor(INDUSTRIES.find(i => i.type === type)?.id)}>Criar o salão passo a passo</Link></p>
      </form>
    </main>
  )
}
