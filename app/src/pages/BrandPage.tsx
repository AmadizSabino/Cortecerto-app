import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import Icon from '../components/Icon'
import { supabase, type Salon } from '../lib/supabase'
import { loadMySalon, type Role } from '../lib/mySalon'
import { can } from '../lib/access'
import { MAX_PHOTOS, mediaUrl, removeMedia, uploadMedia, type MediaKind, type Photo, type PhotoKind } from '../lib/brand'
import { pageSetup } from '../lib/pageSetup'
import PageSetupCard from '../components/PageSetupCard'
import { themeById, themeStyle } from '../lib/themes'
import HelpLink from '../HelpLink'

/** One image slot (logo or cover): shows it, replaces it, removes it. */
function ImagePick({ label, hint, path, kind, busy, onPick, onRemove }: {
  label: string; hint: string; path: string | null; kind: MediaKind; busy: boolean
  onPick: (f: File) => void; onRemove: () => void
}) {
  const url = mediaUrl(path)
  return (
    <div className="card">
      <strong>{label}</strong>
      <p className="muted small" style={{ margin: '2px 0 8px' }}>{hint}</p>
      {url && <img src={url} alt="" className={kind === 'logo' ? 'brand-preview logo' : 'brand-preview cover'} />}
      <div className="actions">
        <label className="btn ghost inline sm" style={{ cursor: 'pointer' }}>
          <Icon name="camera" size={16} />{busy ? 'A enviar…' : url ? 'Trocar' : 'Escolher imagem'}
          <input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = '' }} />
        </label>
        {url && <button className="link danger-link" onClick={onRemove}>Remover</button>}
      </div>
    </div>
  )
}

/**
 * Mais > Marca e galeria (migration 0019): logo, cover photo, a short text,
 * photos of the place (migration 0043) and photos of the salon's work. They show on the booking page, the offer and booking
 * pages, and the QR poster, on top of the theme the salon chose.
 */
export default function BrandPage() {
  const [session, setSession] = useState<Session | null>()
  const [salon, setSalon] = useState<Salon | null>()
  const [role, setRole] = useState<Role>('dono')
  const [logo, setLogo] = useState<string | null>(null)
  const [cover, setCover] = useState<string | null>(null)
  const [about, setAbout] = useState('')
  const [photos, setPhotos] = useState<Photo[]>([])
  const [busy, setBusy] = useState<MediaKind | PhotoKind | null>(null)
  const [kinds, setKinds] = useState(true) // false before migration 0043: every photo is work
  const [teamPhotos, setTeamPhotos] = useState<{ photo_path?: string | null }[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const [missing, setMissing] = useState(false)

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session)) }, [])
  useEffect(() => {
    if (!session) return
    loadMySalon(session.user.id).then(r => {
      setRole(r.role); setSalon(r.salon)
      if (r.salon) { setLogo(r.salon.logo_path ?? null); setCover(r.salon.cover_path ?? null); setAbout(r.salon.about ?? '') }
    })
  }, [session])
  const loadPhotos = useCallback(async () => {
    if (!salon) return
    const q = (cols: string) => supabase.from('salon_photos').select(cols).eq('salon_id', salon.id).order('position').order('created_at')
    const withKind = await q('id,path,caption,position,kind')
    setKinds(!withKind.error)
    const { data, error } = withKind.error ? await q('id,path,caption,position') : withKind
    // Real before/after pairs (migration 0041): ignored where the column isn't there yet.
    const pairs = error ? null : await supabase.from('salon_photos').select('id,before_path').eq('salon_id', salon.id).not('before_path', 'is', null)
    const before = new Map(((pairs && !pairs.error ? pairs.data : null) ?? []).map(x => [x.id as string, x.before_path as string]))
    setMissing(Boolean(error)); setPhotos(((data ?? []) as unknown as Photo[]).map(p => ({ ...p, before_path: before.get(p.id) ?? null })))
    const pr = await supabase.from('professionals').select('*').eq('salon_id', salon.id).eq('active', true)
    setTeamPhotos((pr.data ?? []) as { photo_path?: string | null }[])
  }, [salon])
  useEffect(() => { loadPhotos() }, [loadPhotos])

  if (session === undefined) return <main className="page">A carregar…</main>
  if (!session) return <Navigate to="/painel" replace />
  if (salon === undefined) return <main className="page">A carregar…</main>
  if (salon === null) return <Navigate to="/registar" replace />
  if (!can(role, 'equipa')) return <Navigate to="/painel" replace />

  /** Saves logo, cover and text together (set_salon_brand). */
  async function save(next: { logo?: string | null; cover?: string | null; about?: string }) {
    const v = { logo: next.logo !== undefined ? next.logo : logo, cover: next.cover !== undefined ? next.cover : cover, about: next.about ?? about }
    const { error } = await supabase.rpc('set_salon_brand', { p_salon: salon!.id, p_logo: v.logo, p_cover: v.cover, p_about: v.about })
    if (error) { setMsg({ ok: false, text: error.message.includes('set_salon_brand') ? 'Para usar a marca, corra supabase/migrations/0019_free_slots_branding.sql no Supabase.' : 'Não foi possível guardar.' }); return false }
    setLogo(v.logo); setCover(v.cover); setMsg({ ok: true, text: 'Guardado ✓' })
    return true
  }

  async function pick(kind: 'logo' | 'capa', file: File) {
    setBusy(kind); setMsg(undefined)
    try {
      const path = await uploadMedia(salon!.id, file, kind)
      const old = kind === 'logo' ? logo : cover
      if (await save(kind === 'logo' ? { logo: path } : { cover: path })) removeMedia([old])
      else removeMedia([path])
    } catch { setMsg({ ok: false, text: 'Não foi possível enviar a imagem. Use JPG ou PNG.' }) }
    setBusy(null)
  }

  async function addPhotos(files: FileList | null, kind: PhotoKind) {
    if (!files?.length) return
    setBusy(kind); setMsg(undefined)
    let pos = photos.length
    for (const f of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) {
      try {
        const path = await uploadMedia(salon!.id, f, 'galeria')
        const { error } = await supabase.from('salon_photos').insert({ salon_id: salon!.id, path, position: pos++, ...(kinds ? { kind } : {}) })
        if (error) { removeMedia([path]); setMsg({ ok: false, text: error.message.includes('limite_fotos') ? `Máximo de ${MAX_PHOTOS} fotos.` : 'Não foi possível juntar a foto.' }); break }
      } catch { setMsg({ ok: false, text: 'Não foi possível enviar uma das fotos.' }); break }
    }
    await loadPhotos(); setBusy(null)
  }

  async function removePhoto(p: Photo) {
    const { error } = await supabase.from('salon_photos').delete().eq('id', p.id)
    if (!error) { removeMedia([p.path, p.before_path]); setPhotos(ps => ps.filter(x => x.id !== p.id)) }
  }
  async function caption(p: Photo, text: string) {
    await supabase.from('salon_photos').update({ caption: text.trim() || null }).eq('id', p.id)
  }
  async function moveFirst(p: Photo) {
    const order = [p, ...photos.filter(x => x.id !== p.id)]
    setPhotos(order)
    await Promise.all(order.map((x, i) => supabase.from('salon_photos').update({ position: i }).eq('id', x.id)))
  }

  const place = photos.filter(p => p.kind === 'espaco')
  const work = photos.filter(p => p.kind !== 'espaco')
  const grid = (list: Photo[], kind: PhotoKind) => <>
    <div className="gallery-grid">
      {list.map((p, i) => (
        <figure key={p.id} className="card">
          {p.before_path
            ? <span className="pair-thumb big"><img src={mediaUrl(p.before_path)!} alt="Antes" /><img src={mediaUrl(p.path)!} alt={p.caption ?? 'Depois'} /><b className="tag real-tag">Foto real</b></span>
            : <img src={mediaUrl(p.path)!} alt={p.caption ?? ''} />}
          <input aria-label="Legenda" placeholder="Legenda (opcional)" defaultValue={p.caption ?? ''} maxLength={120} onBlur={e => caption(p, e.target.value)} />
          <div className="row">
            {i > 0 ? <button className="link" onClick={() => moveFirst(p)}>Pôr primeiro</button> : <small className="muted">Primeira</small>}
            <button className="link danger-link" onClick={() => removePhoto(p)}>Apagar</button>
          </div>
        </figure>
      ))}
    </div>
    {photos.length < MAX_PHOTOS && !missing && (
      <label className="btn ghost" style={{ cursor: 'pointer' }}>
        <Icon name="plus" size={18} />{busy === kind ? 'A enviar…' : kind === 'espaco' ? 'Juntar fotos do espaço' : 'Juntar fotos do trabalho'}
        <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden disabled={busy === kind} onChange={e => { addPhotos(e.target.files, kind); e.target.value = '' }} />
      </label>
    )}
  </>

  return (
    <div className="themed" style={themeStyle(themeById(salon.theme))}><main className="page">
      <header className="row"><h1>Marca e galeria<HelpLink /></h1><Link to="/mais">‹ Mais</Link></header>
      <p className="muted">O seu logótipo, uma foto de capa, um texto curto e fotos do seu trabalho. Aparecem na página de marcação, por cima do estilo que escolheu, e no poster com QR. <a href={`/s/${salon.slug}`}>Ver a página</a></p>
      {missing && <p className="banner small">Para usar a marca, corra <code>supabase/migrations/0019_free_slots_branding.sql</code> no editor SQL do Supabase.</p>}
      {msg && <p className={msg.ok ? 'ok' : 'error'} role="status">{msg.text}</p>}
      {kinds && !missing && <PageSetupCard title="A sua página" setup={pageSetup({ cover_path: cover, about: salon.about }, photos, teamPhotos)} />}

      <ImagePick label="Logótipo" hint="Quadrado ou redondo fica melhor. PNG com fundo transparente, se tiver." path={logo} kind="logo" busy={busy === 'logo'}
        onPick={f => pick('logo', f)} onRemove={async () => { const old = logo; if (await save({ logo: null })) removeMedia([old]) }} />
      <ImagePick label="Foto de capa" hint="Aparece no topo da página. Uma foto do espaço ou de um trabalho, na horizontal." path={cover} kind="capa" busy={busy === 'capa'}
        onPick={f => pick('capa', f)} onRemove={async () => { const old = cover; if (await save({ cover: null })) removeMedia([old]) }} />

      <form className="card" onSubmit={e => { e.preventDefault(); save({ about }) }}>
        <strong>Sobre o salão</strong>
        <textarea rows={4} maxLength={600} value={about} placeholder="Ex.: Barbearia de bairro desde 1998. Cortes clássicos e degradés, sempre com café." onChange={e => setAbout(e.target.value)} />
        <div className="row"><small className="muted">{about.length}/600</small><button>Guardar texto</button></div>
      </form>

      {kinds && <>
        <h2 id="espaco">Fotos do espaço</h2>
        <p className="muted small">A entrada, a receção, o lugar onde atende: o que torna o seu espaço seu. Aparecem primeiro na página, com o título "O espaço".</p>
        {grid(place, 'espaco')}
      </>}
      <h2>{kinds ? 'Fotos do seu trabalho' : 'Galeria de trabalhos'}</h2>
      <p className="muted small">As fotos ajudam quem não o conhece a marcar. A primeira aparece primeiro. Peça autorização ao cliente antes de publicar a foto dele. Os antes e depois reais juntam-se a partir de Hoje, em Fotos reais.</p>
      {grid(work, 'trabalho')}
      <p className="muted small">{photos.length}/{MAX_PHOTOS} fotos. As imagens são reduzidas no telemóvel antes de serem enviadas.</p>
    </main></div>
  )
}
