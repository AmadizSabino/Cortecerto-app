import { useEffect, useState } from 'react'
import Icon from './Icon'
import Camera from './Camera'
import { supabase } from '../lib/supabase'
import { can, type Role } from '../lib/access'
import { MAX_PHOTOS } from '../lib/brand'
import { COLS, deleteWork, hasCamera, hideFromPage, showOnPage, signedUrls, uploadWork, type Side, type WorkPhoto } from '../lib/workPhotos'

/**
 * "Fotos reais": the real before and after of the work, taken by the professional at the appointment.
 * Deliberately looks different from the AI simulation (AiTryOn): camera icon, "Foto real" tag, no spark.
 * With a booking it shows that visit's pair; with a phone key, every pair on the client's card.
 */
export default function WorkPhotos({ salonId, role, booking, phoneKey, styleName }: {
  salonId: string; role: Role
  booking?: { id: string; client_name: string }
  phoneKey?: string
  /** What was done, kept with the photos and offered as the caption on the salon page. */
  styleName?: string
}) {
  const [rows, setRows] = useState<WorkPhoto[] | null>(null)
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [missing, setMissing] = useState(false)

  const bookingId = booking?.id
  useEffect(() => {
    let q = supabase.from('work_photos').select(COLS).eq('salon_id', salonId).order('created_at', { ascending: false })
    q = bookingId ? q.eq('booking_id', bookingId) : q.eq('phone_key', phoneKey ?? '-')
    q.then(({ data, error }) => {
      if (error) { setMissing(true); setRows([]); return }
      const list = (data ?? []) as WorkPhoto[]
      setRows(list)
      signedUrls(list.flatMap(w => [w.before_path, w.after_path])).then(setUrls)
    })
  }, [salonId, bookingId, phoneKey])

  const put = (w: WorkPhoto, extra: Record<string, string> = {}) => {
    setRows(rs => { const list = rs ?? []; return list.some(x => x.id === w.id) ? list.map(x => x.id === w.id ? w : x) : [w, ...list] })
    setUrls(u => ({ ...u, ...extra }))
  }
  const drop = (w: WorkPhoto) => setRows(rs => (rs ?? []).filter(x => x.id !== w.id))

  if (!rows) return null
  // On the client's card, only when there is something to show.
  if (!booking && rows.length === 0) return null

  return (
    <section className="card work-card">
      <div className="row" style={{ justifyContent: 'flex-start', flexWrap: 'nowrap' }}>
        <Icon name="camera" size={20} /><strong>{booking ? `Fotos reais · ${booking.client_name.split(' ')[0]}` : 'Fotos reais do trabalho'}</strong>
        <span className="tag real-tag">Foto real</span>
      </div>
      {booking && <p className="muted small" style={{ margin: '6px 0 10px' }}>
        Tire a foto do antes ao começar e a do depois no fim. Ficam na ficha do cliente, só a equipa as vê. Não é IA: é o seu trabalho.
      </p>}
      {missing
        ? <p className="muted small">As fotos reais ficam disponíveis depois de atualizar a base de dados (migração 0040).</p>
        : booking
          ? <Pair salonId={salonId} role={role} w={rows[0]} urls={urls} styleName={styleName} bookingId={booking.id} onChange={put} onDelete={drop} />
          : rows.map(w => <Pair key={w.id} salonId={salonId} role={role} w={w} urls={urls} onChange={put} onDelete={drop} dated />)}
    </section>
  )
}

function Pair({ salonId, role, w, urls, styleName, bookingId, dated, onChange, onDelete }: {
  salonId: string; role: Role; w?: WorkPhoto; urls: Record<string, string>; styleName?: string; bookingId?: string; dated?: boolean
  onChange: (w: WorkPhoto, urls?: Record<string, string>) => void; onDelete: (w: WorkPhoto) => void
}) {
  const [camera, setCamera] = useState<Side | null>(null)
  const [busy, setBusy] = useState<Side | 'pagina' | 'apagar' | null>(null)
  const [msg, setMsg] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [caption, setCaption] = useState(w?.style ?? styleName ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function add(side: Side, photo: File | string | undefined) {
    if (!photo) return
    setBusy(side); setMsg('')
    try {
      const path = await uploadWork(salonId, photo, side)
      const col = side === 'antes' ? 'before_path' : 'after_path'
      const res = w
        ? await supabase.from('work_photos').update({ [col]: path }).eq('id', w.id).select(COLS).single()
        : await supabase.from('work_photos').insert({ salon_id: salonId, booking_id: bookingId, style: styleName?.slice(0, 300) || null, [col]: path }).select(COLS).single()
      if (res.error || !res.data) throw res.error
      const shown = typeof photo === 'string' ? photo : URL.createObjectURL(photo)
      if (w?.[col]) supabase.storage.from('work-photos').remove([w[col]!])
      onChange(res.data as WorkPhoto, { [path]: shown })
    } catch (e) {
      setMsg(String((e as Error)?.message ?? '').includes('salao_bloqueado') ? 'O painel está só de leitura.' : 'Não foi possível guardar a foto. Tente de novo.')
    }
    setBusy(null)
  }

  async function share() {
    if (!w) return
    setBusy('pagina'); setMsg('')
    try {
      const { count } = await supabase.from('salon_photos').select('id', { count: 'exact', head: true }).eq('salon_id', salonId)
      if ((count ?? 0) >= MAX_PHOTOS) { setMsg(`A galeria já tem ${MAX_PHOTOS} fotos. Apague uma em Mais > A sua marca.`); setBusy(null); return }
      onChange(await showOnPage(w, caption, -1))
      setMsg('Já está na página do salão, com a etiqueta "Foto real".')
    } catch { setMsg('Não foi possível pôr na página. Tente de novo.') }
    setBusy(null)
  }

  async function hide() {
    if (!w) return
    setBusy('pagina'); setMsg('')
    try { onChange(await hideFromPage(w)); setMsg('Saiu da página do salão. Continua na ficha do cliente.') } catch { setMsg('Não foi possível tirar da página.') }
    setBusy(null)
  }

  async function remove() {
    if (!w) return
    setBusy('apagar')
    try { await deleteWork(w); onDelete(w) } catch { setMsg('Não foi possível apagar.'); setBusy(null) }
  }

  const slot = (side: Side) => {
    const path = side === 'antes' ? w?.before_path : w?.after_path
    const url = path ? urls[path] : ''
    return (
      <figure>
        {url ? <img src={url} alt={`Foto real: ${side}`} /> : <div className="ai-empty">{busy === side ? 'A guardar…' : path ? '…' : <Icon name="camera" size={22} />}</div>}
        <figcaption>{side === 'antes' ? 'Antes' : 'Depois'}</figcaption>
        {bookingId && camera === null && <div className="work-slot-actions">
          {hasCamera() && <button type="button" className="btn ghost inline sm" disabled={busy !== null} onClick={() => setCamera(side)}><Icon name="camera" size={14} />{path ? 'Outra' : 'Tirar'}</button>}
          <label className="btn ghost inline sm" style={{ cursor: 'pointer' }}>
            <Icon name="image" size={14} />{hasCamera() ? 'Galeria' : path ? 'Outra' : 'Escolher'}
            <input type="file" accept="image/*" capture={hasCamera() ? undefined : 'environment'} hidden onChange={e => { add(side, e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>}
      </figure>
    )
  }

  const complete = Boolean(w?.before_path && w?.after_path)
  return (
    <div className="work-pair">
      {dated && w && <p className="small"><b>{new Date(w.created_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' })}</b>{w.style ? ` · ${w.style}` : ''}
        {w.shared_photo && <span className="tag ok-tag" style={{ marginLeft: 6 }}>Na página do salão</span>}</p>}
      {camera
        ? <Camera facing="environment" onShot={shot => { const s = camera; setCamera(null); add(s, shot) }}
            onFail={() => { setCamera(null); setMsg('Não foi possível abrir a câmara. Use "Galeria".') }} onCancel={() => setCamera(null)} />
        : <div className="ai-compare">{slot('antes')}{slot('depois')}</div>}
      {complete && can(role, 'fotosNaPagina') && (w!.shared_photo
        ? <div className="work-share">
            <p className="small"><Icon name="check" size={14} />Está na página do salão{w!.consent_at ? `, com autorização registada a ${new Date(w!.consent_at).toLocaleDateString('pt-PT')}` : ''}.</p>
            <button type="button" className="link" disabled={busy !== null} onClick={hide}>Tirar da página do salão</button>
          </div>
        : <div className="work-share">
            <label>Legenda na página <input value={caption} maxLength={120} placeholder="Ex.: Degradé com risca" onChange={e => setCaption(e.target.value)} /></label>
            <label className="check"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />O cliente autorizou mostrar estas fotos na página do salão</label>
            <button type="button" className="btn ghost inline sm" disabled={!agreed || busy !== null} onClick={share}>
              <Icon name="image" size={16} />{busy === 'pagina' ? 'A pôr na página…' : 'Mostrar na página do salão'}</button>
          </div>)}
      {complete && !can(role, 'fotosNaPagina') && !w!.shared_photo && <p className="muted small">Para mostrar na página do salão, peça a um gestor.</p>}
      {msg && <p className="muted small" role="status">{msg}</p>}
      {w && (confirmDelete
        ? <p className="small">Apagar estas fotos de vez? <button className="link danger-link" disabled={busy !== null} onClick={remove}>Sim, apagar</button> <button className="link" onClick={() => setConfirmDelete(false)}>Não</button></p>
        : <button type="button" className="link danger-link small" onClick={() => setConfirmDelete(true)}>Apagar fotos</button>)}
    </div>
  )
}
