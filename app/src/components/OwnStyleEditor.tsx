import { useState } from 'react'
import Icon from './Icon'
import { mediaUrl, removeMedia, uploadMedia } from '../lib/brand'
import { supabase, type Salon } from '../lib/supabase'
import { runAi } from '../lib/ai'
import { MAX_STYLE_PHOTOS, parseDraft, youtubeId, type OwnStyle } from '../lib/ownStyles'

const ERRORS: Record<string, string> = {
  estilos_a_mais: 'Já tem 60 estilos da casa. Apague um para criar outro.',
  servico_invalido: 'Esse serviço já não existe. Escolha outro.',
  salao_bloqueado: 'O painel está só de leitura. Veja a assinatura.',
}

/**
 * Create or change one of the salon's own styles (Mais > Estilos > "+ Criar estilo", managers).
 * Photos need the agreement of the person in them, unless no face shows; the date is kept.
 */
export default function OwnStyleEditor({ salon, style, services, position, onSaved, onDeleted, onClose }: {
  salon: Salon; style: OwnStyle | null; services: { id: string; name: string }[]; position: number
  onSaved: (s: OwnStyle) => void; onDeleted: (id: string) => void; onClose: () => void
}) {
  const [f, setF] = useState({
    name: style?.name ?? '', about: style?.about ?? '', suits: style?.suits ?? '', upkeep: style?.upkeep ?? '',
    minutes: style?.minutes ? String(style.minutes) : '', tools: style?.tools ?? '', video: style?.video ?? '',
    service: style?.service_id ?? '', active: style?.active ?? true,
  })
  const [steps, setSteps] = useState<string[]>(style?.steps.length ? style.steps : [''])
  const [photos, setPhotos] = useState<string[]>(style?.photos ?? [])
  const [added, setAdded] = useState<string[]>([]) // uploaded in this edit, removed again if cancelled
  const [consent, setConsent] = useState(Boolean(style?.photo_consent_at))
  const [busy, setBusy] = useState<'' | 'foto' | 'ia' | 'guardar'>('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const set = (k: keyof typeof f, v: string | boolean) => setF(x => ({ ...x, [k]: v }))

  async function addPhoto(file: File) {
    setBusy('foto'); setMsg(undefined)
    try {
      const path = await uploadMedia(salon.id, file, 'estilo')
      setPhotos(p => [...p, path]); setAdded(a => [...a, path])
    } catch { setMsg({ ok: false, text: 'Não foi possível enviar a foto. Use JPG ou PNG.' }) }
    setBusy('')
  }
  function dropPhoto(path: string) {
    setPhotos(p => p.filter(x => x !== path))
    if (added.includes(path)) { removeMedia([path]); setAdded(a => a.filter(x => x !== path)) }
  }

  async function draft() {
    if (f.name.trim().length < 2) { setMsg({ ok: false, text: 'Escreva primeiro o nome do estilo.' }); return }
    setBusy('ia'); setMsg(undefined)
    const r = await runAi('style-draft', { name: f.name, type: salon.type, service: services.find(s => s.id === f.service)?.name ?? '' })
    setBusy('')
    if (r.status !== 'feito' || !r.text) { setMsg({ ok: false, text: r.message ?? 'A IA não respondeu. Tente de novo.' }); return }
    const d = parseDraft(r.text)
    // Only fills what is still empty: what the salon wrote stays.
    setF(x => ({ ...x, about: x.about || d.about, suits: x.suits || d.suits, upkeep: x.upkeep || d.upkeep,
      minutes: x.minutes || (d.minutes ? String(d.minutes) : ''), tools: x.tools || d.tools }))
    if (!steps.some(s => s.trim()) && d.steps.length) setSteps(d.steps)
    setMsg({ ok: true, text: 'Rascunho da IA. Reveja e ajuste ao seu trabalho antes de guardar.' })
  }

  async function save() {
    setMsg(undefined)
    if (f.name.trim().length < 2) { setMsg({ ok: false, text: 'Indique o nome do estilo.' }); return }
    if (photos.length && !consent) { setMsg({ ok: false, text: 'Confirme que a pessoa da foto autorizou, ou tire a foto.' }); return }
    const video = f.video.trim() ? youtubeId(f.video) : null
    if (f.video.trim() && !video) { setMsg({ ok: false, text: 'O vídeo tem de ser um link do YouTube.' }); return }
    const minutes = f.minutes.trim() ? Number(f.minutes.replace(/\D/g, '')) : null
    if (minutes !== null && (minutes < 5 || minutes > 600)) { setMsg({ ok: false, text: 'O tempo vai de 5 a 600 minutos.' }); return }
    const row = {
      salon_id: salon.id, name: f.name.trim(), about: f.about.trim(), suits: f.suits.trim(), upkeep: f.upkeep.trim(),
      minutes, tools: f.tools.trim(), steps: steps.map(s => s.trim()).filter(Boolean).slice(0, 15), video,
      service_id: f.service || null, photos, active: f.active,
      photo_consent_at: photos.length ? style?.photo_consent_at ?? new Date().toISOString() : null,
      ...(style ? {} : { position }),
    }
    setBusy('guardar')
    const res = style
      ? await supabase.from('salon_styles').update(row).eq('id', style.id).select('*').single()
      : await supabase.from('salon_styles').insert(row).select('*').single()
    setBusy('')
    if (res.error || !res.data) {
      setMsg({ ok: false, text: Object.entries(ERRORS).find(([k]) => res.error?.message.includes(k))?.[1] ?? 'Não foi possível guardar. Tente de novo.' })
      return
    }
    // Photos taken out of a saved style are no longer used.
    removeMedia((style?.photos ?? []).filter(p => !photos.includes(p)))
    setAdded([])
    onSaved(res.data as OwnStyle)
  }

  async function remove() {
    if (!style) return
    setBusy('guardar')
    const { error } = await supabase.from('salon_styles').delete().eq('id', style.id)
    setBusy('')
    if (error) { setMsg({ ok: false, text: 'Não foi possível apagar. Tente de novo.' }); return }
    removeMedia([...style.photos, ...added])
    onDeleted(style.id)
  }

  function cancel() { removeMedia(added); onClose() }

  return (
    <section className="card style-editor" id="estilo-editor">
      <h2 style={{ margin: 0 }}>{style ? 'Mudar estilo' : 'Novo estilo da casa'}</h2>
      <label>Nome<input value={f.name} maxLength={60} placeholder="Ex.: Degradé com risca, Unhas baby boomer" onChange={e => set('name', e.target.value)} /></label>

      <strong className="small">Fotos do vosso trabalho <span className="muted">(até {MAX_STYLE_PHOTOS})</span></strong>
      {photos.length > 0 && <div className="photos">
        {photos.map((p, i) => <figure key={p}><img src={mediaUrl(p)!} alt={`Foto ${i + 1}`} /><button type="button" onClick={() => dropPhoto(p)} aria-label={`Tirar a foto ${i + 1}`}>✕</button></figure>)}
      </div>}
      <label className="check small"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
        A pessoa da foto autorizou que apareça na página do salão, ou a foto não mostra a cara</label>
      <p className="muted small" style={{ margin: 0 }}>Dica: fotos de nuca, de lado ou só das mãos não mostram quem é e funcionam muito bem.</p>
      {photos.length < MAX_STYLE_PHOTOS && (
        <label className={`btn ghost inline sm${!consent ? ' disabled' : ''}`} style={{ cursor: consent ? 'pointer' : 'not-allowed', justifySelf: 'start' }} aria-disabled={!consent}>
          <Icon name="camera" size={16} />{busy === 'foto' ? 'A enviar…' : 'Juntar foto'}
          <input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={!consent || busy !== ''} onChange={e => { const file = e.target.files?.[0]; if (file) addPhoto(file); e.target.value = '' }} />
        </label>
      )}

      <label>Marca-se como
        <select value={f.service} onChange={e => set('service', e.target.value)}>
          <option value="">Sem serviço (o cliente escolhe)</option>
          {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>

      <button type="button" className="btn ghost inline sm" style={{ justifySelf: 'start' }} onClick={draft} disabled={busy !== ''}>
        <Icon name="spark" size={16} />{busy === 'ia' ? 'A escrever…' : 'Escrever o texto com IA'}
      </button>

      <label>Como é <span className="muted">(o cliente lê)</span><textarea rows={2} maxLength={400} value={f.about} onChange={e => set('about', e.target.value)} /></label>
      <label>Para quem<input maxLength={200} value={f.suits} placeholder="Ex.: cabelo liso ou ondulado" onChange={e => set('suits', e.target.value)} /></label>
      <label>Quanto dura<input maxLength={120} value={f.upkeep} placeholder="Ex.: 3 a 4 semanas" onChange={e => set('upkeep', e.target.value)} /></label>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label style={{ width: 130 }}>Tempo (min)<input inputMode="numeric" value={f.minutes} onChange={e => set('minutes', e.target.value)} /></label>
        <label style={{ flex: 1 }}>Material<input maxLength={300} value={f.tools} onChange={e => set('tools', e.target.value)} /></label>
      </div>

      <strong className="small">Passo a passo <span className="muted">(só a equipa vê)</span></strong>
      <ol>
        {steps.map((s, i) => (
          <li key={i}><div className="row">
            <input aria-label={`Passo ${i + 1}`} value={s} maxLength={200} onChange={e => setSteps(st => st.map((x, j) => j === i ? e.target.value : x))} style={{ flex: 1 }} />
            {steps.length > 1 && <button type="button" className="link" aria-label={`Tirar o passo ${i + 1}`} onClick={() => setSteps(st => st.filter((_, j) => j !== i))}>✕</button>}
          </div></li>
        ))}
      </ol>
      {steps.length < 15 && <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setSteps(st => [...st, ''])}>+ Passo</button>}

      <label>Vídeo <span className="muted">(opcional: link do YouTube, pode ser "não listado")</span><input value={f.video} placeholder="https://youtu.be/…" onChange={e => set('video', e.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={f.active} onChange={e => set('active', e.target.checked)} />Mostrar aos clientes na página de marcação</label>

      {msg && <p className={msg.ok ? 'ok small' : 'error small'} role={msg.ok ? undefined : 'alert'}>{msg.text}</p>}
      <div className="actions">
        <button className="btn" onClick={save} disabled={busy !== ''}>{busy === 'guardar' ? 'A guardar…' : 'Guardar estilo'}</button>
        <button className="link" onClick={cancel}>Cancelar</button>
        {style && <button className="link danger-link" onClick={remove} disabled={busy !== ''}>Apagar estilo</button>}
      </div>
    </section>
  )
}
