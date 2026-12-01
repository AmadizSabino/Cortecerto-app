import { useEffect, useMemo, useState } from 'react'
import { supabase, type Booking, type Professional, type Salon, type Service } from '../lib/supabase'
import { hoursFor } from '../lib/schedule'
import { loadHours } from '../lib/scheduleData'
import { effective } from '../lib/pricing'
import { loadOverrides } from '../lib/pricingData'
import type { OpeningHours } from '../lib/slots'
import { addDays, dateInTz, formatTime, zonedToUtc } from '../lib/time'
import { DEFAULT_WEEKS } from '../lib/nextVisit'
import { planSeries, SALON_REPEAT_MAX, SERIES_ERRORS, SERIES_FATAL, SERIES_WEEKS, type PlannedVisit } from '../lib/series'
import { downloadIcs, icsCalendar } from '../lib/ics'
import { manageLink } from '../lib/clientChanges'
import { publicOrigin } from '../lib/publicOrigin'
import { waLink } from '../lib/whatsapp'
import { track } from '../lib/track'
import Icon, { WhatsAppIcon } from './Icon'

interface Result { starts_at: string; booking_id: string | null; error: string | null }

const NOTES: Record<PlannedVisit['note'], string> = {
  igual: '',
  'outra-hora': 'a essa hora está ocupado',
  'outro-dia': 'nesse dia não há vaga',
  'sem-vaga': 'sem vaga nesses dias: fica de fora',
}

/**
 * Repeat a booking every few weeks (migration 0046). Used on the client's confirmation
 * screen and on the salon's agenda. Plans each visit at the same time or the nearest free
 * one, shows the list, and books them all with create_booking_series.
 */
export default function RepeatSeries({ salon, bookingId, first, service, pro, durationMin, afterMin = 0, hours, mode, demo, client, startOpen, onDone, onClose }: {
  salon: Salon; bookingId: string; first: Date
  service: { id: string; name: string }; pro: { id: string; name: string }
  durationMin: number; afterMin?: number; hours: OpeningHours[]
  mode: 'cliente' | 'salao'; demo?: boolean
  client?: { name: string; phone: string }
  startOpen?: boolean
  onDone?: (ids: string[]) => void; onClose?: () => void
}) {
  const tz = salon.timezone
  const max = mode === 'salao' ? SALON_REPEAT_MAX : (salon.repeat_max ?? 6)
  const [open, setOpen] = useState(Boolean(startOpen))
  const [weeks, setWeeks] = useState(DEFAULT_WEEKS[salon.type] ?? 4)
  // Up to a year ahead.
  const counts = useMemo(() => Array.from({ length: max }, (_, i) => i + 1).filter(n => n * weeks * 7 <= 365), [max, weeks])
  const [count, setCount] = useState(Math.min(3, max))
  const n = Math.min(count, counts[counts.length - 1] ?? 1)
  const [busy, setBusy] = useState<{ start: Date; end: Date }[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [results, setResults] = useState<Result[] | null>(null)

  const firstDate = dateInTz(first, tz)
  const lastDay = addDays(firstDate, weeks * 7 * n + 4)
  useEffect(() => {
    if (!open) return
    setBusy(null)
    supabase.rpc('busy_slots', {
      p_salon: salon.id,
      p_from: zonedToUtc(addDays(firstDate, 7), '00:00', tz).toISOString(),
      p_to: zonedToUtc(lastDay, '00:00', tz).toISOString(),
    }).then(({ data }) => setBusy((data ?? [])
      .filter((x: { professional_id: string }) => x.professional_id === pro.id)
      .map((x: { starts_at: string; ends_at: string }) => ({ start: new Date(x.starts_at), end: new Date(x.ends_at) }))))
  }, [open, salon.id, pro.id, tz, firstDate, lastDay])

  const plan = useMemo(() => busy ? planSeries({ first, weeks, count: n, tz, hours, durationMin, afterMin, busy, now: new Date() }) : [],
    [busy, first, weeks, n, tz, hours, durationMin, afterMin])
  const toBook = plan.filter(p => p.start)

  const dayText = (d: Date) => d.toLocaleDateString('pt-PT', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' })
  const longText = (d: Date) => d.toLocaleDateString('pt-PT', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' })

  async function book() {
    if (!toBook.length || saving) return
    setSaving(true); setError('')
    if (demo) {
      setResults(toBook.map(p => ({ starts_at: p.start!.toISOString(), booking_id: 'demonstracao', error: null })))
      setSaving(false)
      return
    }
    const { data, error } = await supabase.rpc('create_booking_series', { p_booking: bookingId, p_starts: toBook.map(p => p.start!.toISOString()) })
    setSaving(false)
    if (error) {
      setError(Object.entries(SERIES_FATAL).find(([k]) => error.message.includes(k))?.[1] ?? 'Não foi possível marcar. Tente de novo.')
      return
    }
    const rows = (data ?? []) as Result[]
    setResults(rows)
    const ids = rows.flatMap(r => r.booking_id ? [r.booking_id] : [])
    if (ids.length) {
      track('cta', { page: mode === 'cliente' ? 'salao' : 'painel', detail: `repetir-${ids.length}`, salon: salon.id })
      onDone?.(ids)
    }
  }

  if (!open) {
    return (
      <div className="card">
        <h3>Repetir esta marcação</h3>
        <p className="muted small" style={{ margin: '4px 0 10px' }}>
          Vem sempre de tantas em tantas semanas? Marque já as próximas visitas, à mesma hora quando estiver livre.
        </p>
        <button className="btn ghost inline sm" onClick={() => setOpen(true)}><Icon name="calendar" size={16} />Repetir esta marcação</button>
      </div>
    )
  }

  if (results) {
    const ok = results.filter(r => r.booking_id)
    const failed = results.filter(r => !r.booking_id)
    const list = ok.map(r => `${longText(new Date(r.starts_at))} às ${formatTime(new Date(r.starts_at), tz)}`)
    const msg = client
      ? `Olá ${client.name.split(' ')[0]}! Ficam marcadas as próximas visitas de ${service.name} no ${salon.name}: ${list.join('; ')}.${salon.client_change_hours != null && ok[0] ? ` Para cancelar ou mudar: ${manageLink(publicOrigin(), ok[0].booking_id!)}` : ''} Até lá!`
      : ''
    return (
      <div className={mode === 'salao' ? 'next-visit' : 'card repeat'}>
        <h3 style={{ margin: 0 }}>{ok.length === 1 ? 'Mais 1 visita marcada' : `Mais ${ok.length} visitas marcadas`}{demo ? ' (demonstração)' : ''}</h3>
        <ul className="series-list">
          {results.map(r => (
            <li key={r.starts_at} className={r.booking_id ? '' : 'muted'}>
              {r.booking_id ? '✓' : '✗'} {dayText(new Date(r.starts_at))}, {formatTime(new Date(r.starts_at), tz)}
              {r.error && <small> · {SERIES_ERRORS[r.error] ?? 'não foi possível'}</small>}
            </li>
          ))}
        </ul>
        {failed.length > 0 && <p className="muted small">As datas com ✗ ficaram de fora. {mode === 'cliente' ? 'Pode marcá-las à parte.' : 'Marque-as à parte na agenda.'}</p>}
        {mode === 'cliente' && !demo && ok.length > 0 && <p className="muted small">Cada visita tem o seu link para cancelar ou mudar. No link desta marcação vê todas e pode cancelar as seguintes de uma vez.</p>}
        <div className="actions">
          {ok.length > 0 && !demo && <button className="btn ghost inline sm" onClick={() => downloadIcs('visitas.ics', icsCalendar(ok.map(r => ({
            title: `${service.name} · ${salon.name}`, start: new Date(r.starts_at),
            end: new Date(new Date(r.starts_at).getTime() + durationMin * 60000), location: salon.address ?? undefined,
            description: `Com ${pro.name}. Cancelar ou mudar: ${manageLink(publicOrigin(), r.booking_id!)}`,
          }))))}><Icon name="calendar" size={16} />Adicionar ao calendário</button>}
          {client && ok.length > 0 && <a className="wa" href={waLink(client.phone, msg)} target="_blank" rel="noreferrer"><WhatsAppIcon size={16} />Enviar por WhatsApp</a>}
          {onClose && <button className="link" onClick={onClose}>Fechar</button>}
        </div>
      </div>
    )
  }

  return (
    <div className={mode === 'salao' ? 'next-visit' : 'card repeat'}>
      <h3 style={{ margin: 0 }}>Repetir esta marcação</h3>
      <p className="muted small" style={{ margin: 0 }}>{service.name} com {pro.name}</p>
      <strong className="small">De quanto em quanto tempo?</strong>
      <div className="days" role="group" aria-label="De quanto em quanto tempo">
        {SERIES_WEEKS.map(w => <button key={w} aria-pressed={w === weeks} className={w === weeks ? 'day on' : 'day'} onClick={() => setWeeks(w)}>{w} semanas</button>)}
      </div>
      <strong className="small">Quantas visitas a mais?</strong>
      <div className="days" role="group" aria-label="Quantas visitas a mais">
        {counts.map(c => <button key={c} aria-pressed={c === n} className={c === n ? 'day on' : 'day'} onClick={() => setCount(c)}>{c}</button>)}
      </div>
      {busy === null ? <p className="muted">A procurar horários…</p> : (
        <ul className="series-list">
          {plan.map(p => (
            <li key={p.date} className={p.start ? '' : 'muted'}>
              {p.start ? <><b>{dayText(p.start)}</b>, {formatTime(p.start, tz)}</> : <b>{dayText(new Date(p.date + 'T12:00:00Z'))}</b>}
              {NOTES[p.note] && <small className="muted"> · {NOTES[p.note]}</small>}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error">{error}</p>}
      <button className="btn" onClick={book} disabled={!toBook.length || saving || busy === null}>
        {saving ? 'A marcar…' : toBook.length === 1 ? 'Marcar esta visita' : `Marcar as ${toBook.length} visitas`}
      </button>
      {mode === 'cliente' && <p className="muted small" style={{ margin: 0 }}>Pode cancelar qualquer uma depois, no link da marcação{salon.client_change_hours ? `, até ${salon.client_change_hours} h antes` : ''}.</p>}
      <button className="link back" onClick={() => { if (onClose) onClose(); else setOpen(false) }}>Agora não</button>
    </div>
  )
}

/** The salon's "Repetir" on the agenda: loads the professional's hours and length, then plans the series. */
export function RepeatFromAgenda({ salon, booking, service, pro, onDone, onClose }: {
  salon: Salon; booking: Booking; service: Service; pro: Professional
  onDone: (ids: string[]) => void; onClose: () => void
}) {
  const [hours, setHours] = useState<OpeningHours[] | null>(null)
  const [duration, setDuration] = useState(service.duration_min)
  useEffect(() => {
    loadHours(salon.id).then(h => setHours(hoursFor(h, pro.id)))
    loadOverrides(salon.id).then(ov => setDuration((effective(service, pro.id, ov.overrides) ?? service).duration_min))
  }, [salon.id, service, pro.id])
  if (!hours) return <div className="next-visit"><p className="muted">A carregar…</p></div>
  return (
    <RepeatSeries salon={salon} bookingId={booking.id} first={new Date(booking.starts_at)} mode="salao" startOpen
      service={service} pro={pro} hours={hours} afterMin={service.gap_min ?? 0}
      durationMin={Math.max(duration, Math.round((new Date(booking.ends_at).getTime() - new Date(booking.starts_at).getTime()) / 60000))}
      client={booking.client_phone ? { name: booking.client_name, phone: booking.client_phone } : undefined}
      onDone={onDone} onClose={onClose} />
  )
}
