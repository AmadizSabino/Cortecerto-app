import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { euros, supabase } from '../lib/supabase'
import { track } from '../lib/track'
import { HEARD, type Heard } from '../lib/growth'
import ThemePicker from '../ThemePicker'
import { TYPE_DEFAULT } from '../lib/themes'
import { REQUIRED } from '../lib/legal'
import { recordAcceptance } from '../lib/acceptance'
import { parseEuros, slugify, SUGGESTED_SERVICES, WEEKDAYS, type SalonType } from '../lib/onboarding'
import BusinessProfile, { type Profile } from '../components/BusinessProfile'
import { cleanCode, clearInvite, savedInvite } from '../lib/referral'
import { industryById, savedSector } from '../lib/industries'
import { chooseSalon } from '../lib/mySalon'
import { PLAN } from '../lib/plan'
import { clearDraft, draftDays, draftWhatsapp, loadDraft, priceText, requestDraft, type SetupDraft } from '../lib/setupDraft'
import { photoToDataUrl } from '../lib/ai'
import AskFounder from '../components/AskFounder'

interface ServiceRow { name: string; duration: string; price: string }
interface DayRow { open: boolean; opens: string; closes: string }

const ERRORS: Record<string, string> = {
  slug_ocupado: 'Esse link já está a ser usado por outro salão. Escolha outro.',
  ja_tem_salao: 'Esta conta já tem um salão.',
  limite_saloes: 'Esta conta já tem 10 salões, o máximo. Fale connosco se precisar de mais.',
}

const fromDraft = (d: SetupDraft): ServiceRow[] => d.services.map(s => ({ name: s.name, duration: String(s.duration_min), price: priceText(s.price_cents) }))

const toRows = (t: SalonType): ServiceRow[] =>
  SUGGESTED_SERVICES[t].map(s => ({ name: s.name, duration: String(s.duration_min), price: (s.price_cents / 100).toFixed(2).replace('.', ',') }))

export default function OnboardingPage() {
  const nav = useNavigate()
  const [session, setSession] = useState<Session | null>()
  const [step, setStep] = useState(1)
  // The kind of business chosen on the site (/unhas, /spa...) is where the wizard starts. The salon can change it.
  const [start] = useState(() => industryById(savedSector()))
  // "Veja o seu salão em 1 minuto" (/experimentar): what the AI read from the salon's photo fills the wizard.
  const [draft] = useState(() => new URLSearchParams(location.search).has('novo') ? null : loadDraft())
  const first: SalonType = draft?.type ?? start?.type ?? 'barbearia'
  const [profile, setProfile] = useState<Profile>({ type: first, areas: draft ? [] : start?.areas ?? [], booking_mode: 'ambos', work_place: 'salao' })
  const type = profile.type
  const [name, setName] = useState(draft?.name ?? '')
  const [slug, setSlug] = useState(draft?.name ? slugify(draft.name) : '')
  const [slugTouched, setSlugTouched] = useState(false)
  const [services, setServices] = useState<ServiceRow[]>(() => draft?.services.length ? fromDraft(draft) : [first, ...(start?.areas ?? [])].flatMap(toRows))
  const [team, setTeam] = useState<string[]>(draft?.team.length ? draft.team : [''])
  const [days, setDays] = useState<DayRow[]>(() => (draft && draftDays(draft.hours)) || WEEKDAYS.map((_, i) => ({ open: i >= 2, opens: '09:00', closes: i === 6 ? '14:00' : '19:00' })))
  const [whatsapp, setWhatsapp] = useState(draft ? draftWhatsapp(draft.phone) : '')
  // Step 2: "Preencher com uma foto da tabela" (same AI as /experimentar).
  const [reading, setReading] = useState('')
  const [mbway, setMbway] = useState('')
  const [deposit, setDeposit] = useState('0')
  const [theme, setTheme] = useState(draft?.theme || TYPE_DEFAULT[first])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [accepted, setAccepted] = useState<Record<string, boolean>>({})
  const [heard, setHeard] = useState<Heard | ''>('')
  const [heardDetail, setHeardDetail] = useState('')
  // Invited by another salon (?convite=, migration 0034) or a partner (?ref=, 0053), or a code typed in
  // step 4: whose it is, to show it and record it after sign-up.
  const [invite, setInvite] = useState(() => savedInvite() ?? '')
  // ?novo=1 from Mais > Os seus salões: an owner adding another salon to the same account (migration 0040).
  const [another] = useState(() => new URLSearchParams(location.search).has('novo'))
  const [inviter, setInviter] = useState<{ kind: 'parceiro' | 'salao'; name: string } | null>(null)
  const [checked, setChecked] = useState('')
  useEffect(() => {
    const code = cleanCode(invite)
    setInviter(null); setChecked('')
    if (code.length < 3) return
    let live = true
    const t = setTimeout(async () => {
      // A partner's code first (before migration 0053 the call fails and only salon invites work).
      const p = await supabase.rpc('partner_code_name', { p_code: code })
      const s = typeof p.data === 'string' && p.data ? null : await supabase.from('salons').select('name').eq('slug', code).maybeSingle()
      if (!live) return
      if (typeof p.data === 'string' && p.data) setInviter({ kind: 'parceiro', name: p.data })
      else if (s?.data) setInviter({ kind: 'salao', name: (s.data as { name: string }).name })
      setChecked(code)
    }, 400)
    return () => { live = false; clearTimeout(t) }
  }, [invite])

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session)) }, [])

  if (session === undefined) return <main className="page">A carregar…</main>
  if (!session) return <Navigate to="/painel" replace />

  function pickType(t: SalonType) { setServices(toRows(t)); setTheme(TYPE_DEFAULT[t]) }
  /** Other areas bring their suggested services too (the salon edits or removes them). */
  function changeProfile(p: Profile) {
    const added = p.areas.filter(a => a !== p.type && !profile.areas.includes(a)) as SalonType[]
    if (added.length) setServices(r => [...r, ...added.flatMap(a => toRows(a))])
    setProfile(p)
  }
  const setSvc = (i: number, patch: Partial<ServiceRow>) => setServices(s => s.map((r, j) => j === i ? { ...r, ...patch } : r))
  const setDay = (i: number, patch: Partial<DayRow>) => setDays(d => d.map((r, j) => j === i ? { ...r, ...patch } : r))

  async function fillFromPhoto(file: File | undefined) {
    if (!file) return
    setReading('A ler a tabela… cerca de 20 segundos')
    let image = ''
    try { image = await photoToDataUrl(file, 1600) } catch { return setReading('Não foi possível abrir essa imagem.') }
    const r = await requestDraft({ image, sector: type })
    if (r.status !== 'feito') return setReading(r.message)
    if (!r.draft.services.length) return setReading('Não encontrámos serviços nessa imagem. Experimente uma foto mais próxima.')
    setServices(fromDraft(r.draft))
    const empty = r.draft.services.filter(s => s.price_cents == null).length
    setReading(`Lemos ${r.draft.services.length} serviços.${empty ? ` Escolha o preço dos ${empty} que estão vazios.` : ''} Confirme e ajuste.`)
  }

  function validate(): string {
    if (step === 1 && (!name.trim() || !/^[a-z0-9-]{3,40}$/.test(slug))) return 'Indique o nome do salão e um link com pelo menos 3 letras.'
    if (step === 2) {
      const rows = services.filter(s => s.name.trim())
      if (rows.length === 0) return 'Adicione pelo menos um serviço.'
      if (rows.some(s => !s.price.trim())) return 'Escolha o preço de cada serviço (os que estão vazios não vinham na foto).'
      if (rows.some(s => isNaN(parseEuros(s.price)) || !(Number(s.duration) >= 5))) return 'Verifique o preço e a duração (mínimo 5 min) de cada serviço.'
    }
    if (step === 3) {
      if (!team.some(t => t.trim())) return 'Adicione pelo menos um profissional.'
      if (!days.some(d => d.open)) return 'Escolha pelo menos um dia aberto.'
      if (days.some(d => d.open && d.closes <= d.opens)) return 'A hora de fecho tem de ser depois da abertura.'
    }
    if (step === 4 && isNaN(parseEuros(deposit))) return 'Valor do sinal inválido.'
    if (step === 4 && parseEuros(deposit) > 0 && mbway.replace(/\D/g, '').length < 9) return 'Para pedir sinal, indique o número MB Way do salão.'
    if (step === 4 && !REQUIRED.every(d => accepted[d.id])) return 'Para criar o salão, aceite os termos de utilização e o acordo de tratamento de dados.'
    return ''
  }

  async function next(e: React.FormEvent) {
    e.preventDefault()
    const v = validate()
    setError(v)
    if (v) return
    if (step < 4) { track('passo', { page: 'registo', detail: `passo${step}`, key: `passo${step}` }); setStep(step + 1); return }
    setSaving(true)
    const { data: salonId, error } = await supabase.rpc('create_salon', {
      p: {
        slug, name: name.trim(), type, whatsapp: whatsapp.replace(/\D/g, ''), mbway_number: mbway.replace(/\D/g, ''),
        deposit_cents: parseEuros(deposit), theme,
        services: services.filter(s => s.name.trim()).map(s => ({ name: s.name.trim(), duration_min: Number(s.duration), price_cents: parseEuros(s.price) })),
        professionals: team.map(t => t.trim()).filter(Boolean),
        hours: days.flatMap((d, i) => d.open ? [{ weekday: i, opens: d.opens, closes: d.closes }] : []),
      },
    })
    setSaving(false)
    if (error) {
      setError(Object.entries(ERRORS).find(([k]) => error.message.includes(k))?.[1] ?? 'Não foi possível guardar. Tente de novo.')
      if (error.message.includes('slug_ocupado')) setStep(1)
      return
    }
    track('salao_criado', { page: 'registo', salon: typeof salonId === 'string' ? salonId : null })
    // An owner adding another salon (migration 0040) goes straight to the new one.
    if (typeof salonId === 'string') chooseSalon(salonId)
    // The rest of the business profile (migration 0022). Best effort: the salon can change it in Definições.
    if (salonId) await supabase.from('salons').update({ areas: [...new Set([profile.type, ...profile.areas])], booking_mode: profile.booking_mode, work_place: profile.work_place }).eq('id', salonId)
    // How they heard (migration 0028). Best effort, like the profile above.
    if (salonId && heard) await supabase.from('salons').update({ heard_from: heard, heard_detail: heardDetail.trim() || null }).eq('id', salonId)
    // Who invited them: a partner (0053) or a salon (0034). Best effort: a wrong or old code is simply ignored.
    if (salonId && inviter) {
      const code = cleanCode(invite)
      let { error: refError } = await supabase.rpc('use_invite_code', { p_salon: salonId, p_code: code })
      if (refError && inviter.kind === 'salao' && /use_invite_code|function/i.test(refError.message)) // before migration 0053
        refError = (await supabase.rpc('set_referrer', { p_salon: salonId, p_code: code })).error
      if (!refError && !heard) await supabase.from('salons').update({ heard_from: inviter.kind === 'salao' ? 'amigo' : 'outro', heard_detail: `${inviter.kind === 'parceiro' ? 'Parceiro: ' : ''}${inviter.name}`.slice(0, 120) }).eq('id', salonId)
    }
    clearInvite()
    clearDraft()
    // Before migration 0004 this fails quietly; the panel then asks again once it can record it.
    await recordAcceptance(REQUIRED, salonId ?? null)
    nav('/no-ar', { replace: true })
  }

  return (
    <main className="page">
      <div className="row"><p className="muted">Passo {step} de 4</p><AskFounder page="registo" where={`passo${step}`} /></div>
      <form onSubmit={next}>
        {step === 1 && <>
          <h1>{another ? 'Mais um salão' : 'O seu salão'}</h1>
          {another && <p className="card soft small">Este salão fica na mesma conta, com link, agenda, equipa e clientes próprios. Muda de um para o outro em Mais › Os seus salões. Tem {PLAN.trialDays} dias grátis e depois custa {euros(PLAN.extraPriceCents)} + IVA por mês.</p>}
          {draft && <p className="card soft small">Trouxemos o que viu na pré-visualização. Confirme cada passo e ajuste o que precisar.</p>}
          {inviter?.kind === 'salao' && <p className="card soft small invite-note">🎁 <b>{inviter.name}</b> convidou-o para a CorteCerto. Quando pagar o primeiro mês, ganham os dois um mês grátis.</p>}
          {inviter?.kind === 'parceiro' && <p className="card soft small invite-note">🎁 Veio com o código de <b>{inviter.name}</b>. Tem {PLAN.trialDays} dias grátis, sem cartão.</p>}
          <BusinessProfile value={profile} onChange={changeProfile} onMainChange={pickType} />
          <label>Nome do salão
            <input value={name} required onChange={e => { setName(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)) }} />
          </label>
          <label>Link de marcação
            <span className="prefix"><span className="muted">{location.host}/s/</span>
              <input value={slug} onChange={e => { setSlugTouched(true); setSlug(slugify(e.target.value)) }} /></span>
          </label>
          <h2>Estilo da página</h2>
          <p className="muted">Pode mudar mais tarde. Os clientes também podem escolher outro estilo só para eles.</p>
          <ThemePicker value={theme} type={type} onChange={setTheme} />
        </>}

        {step === 2 && <>
          <h1>Serviços e preços</h1>
          <p className="muted">{draft ? 'Lidos da sua foto. Confirme nomes, duração e preços: o preço é sempre seu.' : 'São sugestões. Ajuste nomes, duração e preços ao seu salão.'}</p>
          <label className="btn inline sm photo-fill">
            <input type="file" accept="image/*" hidden onChange={e => fillFromPhoto(e.target.files?.[0])} />
            📷 Preencher com uma foto da tabela de preços
          </label>
          {reading && <p className="card soft small" role="status">{reading}</p>}
          {services.map((s, i) => (
            <div key={i} className="card svc-row">
              <input aria-label="Serviço" placeholder="Serviço" value={s.name} onChange={e => setSvc(i, { name: e.target.value })} />
              <label>Min<input inputMode="numeric" value={s.duration} onChange={e => setSvc(i, { duration: e.target.value })} /></label>
              <label>€<input inputMode="decimal" value={s.price} placeholder="?" aria-invalid={!s.price.trim() && Boolean(s.name.trim())} onChange={e => setSvc(i, { price: e.target.value })} /></label>
              <button type="button" className="link" onClick={() => setServices(r => r.filter((_, j) => j !== i))}>Remover</button>
            </div>
          ))}
          <button type="button" onClick={() => setServices(r => [...r, { name: '', duration: '30', price: '' }])}>+ Adicionar serviço</button>
        </>}

        {step === 3 && <>
          <h1>Equipa e horário</h1>
          <h2>Profissionais</h2>
          {team.map((t, i) => (
            <div key={i} className="row">
              <input aria-label="Nome do profissional" placeholder="Nome" value={t} onChange={e => setTeam(x => x.map((v, j) => j === i ? e.target.value : v))} style={{ flex: 1 }} />
              {team.length > 1 && <button type="button" className="link" onClick={() => setTeam(x => x.filter((_, j) => j !== i))}>Remover</button>}
            </div>
          ))}
          <button type="button" onClick={() => setTeam(x => [...x, ''])} style={{ marginTop: 8 }}>+ Adicionar profissional</button>
          <h2>Horário</h2>
          {days.map((d, i) => (
            <div key={i} className="row day-row">
              <label className="check"><input type="checkbox" checked={d.open} onChange={e => setDay(i, { open: e.target.checked })} />{WEEKDAYS[i]}</label>
              {d.open ? <span className="row">
                <input type="time" aria-label="Abre" value={d.opens} onChange={e => setDay(i, { opens: e.target.value })} />
                <input type="time" aria-label="Fecha" value={d.closes} onChange={e => setDay(i, { closes: e.target.value })} />
              </span> : <span className="muted">Fechado</span>}
            </div>
          ))}
        </>}

        {step === 4 && <>
          <h1>Contactos e sinal</h1>
          <label>WhatsApp do salão<input inputMode="tel" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="912 345 678" /></label>
          <label>Sinal por marcação (€, 0 para não pedir)<input inputMode="decimal" value={deposit} onChange={e => setDeposit(e.target.value)} /></label>
          <label>Número MB Way para receber o sinal<input inputMode="tel" value={mbway} onChange={e => setMbway(e.target.value)} placeholder="912 345 678" /></label>
          <p className="muted">O sinal vai diretamente para o MB Way do salão. A CorteCerto nunca recebe dinheiro dos clientes.</p>
          <label>Como conheceu a CorteCerto? <small className="muted">(opcional)</small>
            <select value={heard} onChange={e => setHeard(e.target.value as Heard | '')}>
              <option value="">Escolher…</option>
              {HEARD.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          {(heard === 'amigo' || heard === 'outro') && <label>{heard === 'amigo' ? 'Quem lhe falou de nós?' : 'Onde?'}<input maxLength={120} value={heardDetail} onChange={e => setHeardDetail(e.target.value)} /></label>}
          {!another && <label>Código de convite <small className="muted">(opcional)</small>
            <input value={invite} maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Se alguém lhe deu um código" onChange={e => setInvite(e.target.value)} />
          </label>}
          {!another && inviter && <p className="ok small">Código de {inviter.name}.</p>}
          {!another && !inviter && checked && checked === cleanCode(invite) && <p className="muted small">Não encontrámos este código. Verifique se está bem escrito, ou deixe em branco.</p>}
          <h2>Termos</h2>
          {REQUIRED.map(d => (
            <label key={d.id} className="check">
              <input type="checkbox" checked={Boolean(accepted[d.id])} onChange={e => setAccepted(a => ({ ...a, [d.id]: e.target.checked }))} />
              <span>Li e aceito {d.withArticle.split(' ')[0]} <a href={d.path} target="_blank" rel="noreferrer">{d.withArticle.split(' ').slice(1).join(' ')}</a>.</span>
            </label>
          ))}
        </>}

        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={saving}>{step < 4 ? 'Continuar' : saving ? 'A guardar…' : 'Criar salão'}</button>
        {step > 1 && <button type="button" className="link back" onClick={() => { setError(''); setStep(step - 1) }}>Voltar</button>}
      </form>
    </main>
  )
}
