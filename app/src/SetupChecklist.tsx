import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, type Salon } from './lib/supabase'
import { loadMarks, saveMarks, setupSteps, type SetupMarks } from './lib/setup'
import { pushState } from './lib/push'

interface Seen { openDays: number; hasBookings: boolean; testBooking: boolean; realOnline: boolean; clients: number; push: boolean }

/**
 * "As 5 vitórias do primeiro dia" on Hoje: the steps that turn a new salon into one that gets bookings.
 * Hides itself once a real client has booked online and every win is done, or when the owner closes it.
 */
export default function SetupChecklist({ salon, services, professionals }: { salon: Salon; services: number; professionals: number }) {
  const [marks, setMarks] = useState<SetupMarks>(() => loadMarks(salon.id))
  const [seen, setSeen] = useState<Seen | null>(null)

  useEffect(() => {
    const count = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then(r => r.count ?? 0, () => 0)
    Promise.all([
      supabase.from('opening_hours').select('weekday').eq('salon_id', salon.id),
      count(supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('salon_id', salon.id)),
      count(supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('salon_id', salon.id).ilike('client_name', 'teste%')),
      count(supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('salon_id', salon.id).eq('source', 'online').not('client_name', 'ilike', 'teste%')),
      count(supabase.from('salon_clients').select('phone_key', { count: 'exact', head: true }).eq('salon_id', salon.id)),
      pushState().then(s => s === 'ligado', () => false),
    ]).then(([h, all, test, real, clients, push]) => setSeen({
      openDays: new Set((h.data ?? []).map((x: { weekday: number }) => x.weekday)).size,
      hasBookings: all > 0, testBooking: test > 0, realOnline: real > 0, clients, push,
    }))
  }, [salon.id])

  function mark(patch: SetupMarks) {
    const next = { ...marks, ...patch }
    setMarks(next)
    saveMarks(salon.id, next)
  }

  if (!seen || marks.hidden) return null
  const steps = setupSteps({
    services, professionals, whatsapp: salon.whatsapp, depositCents: salon.deposit_cents, mbway: salon.mbway_number, marks, ...seen,
  })
  if (steps.every(s => s.done)) return null
  const wins = steps.filter(s => s.kind === 'vitoria')
  const won = wins.filter(s => s.done).length

  return (
    <section className="card setup">
      <div className="row">
        <strong>{won === wins.length ? 'Falta a primeira marcação online' : `As 5 vitórias do primeiro dia · ${won} de ${wins.length}`}</strong>
        <button className="link" onClick={() => mark({ hidden: true })}>Esconder</button>
      </div>
      <div className="progress"><span style={{ width: `${(won / wins.length) * 100}%` }} /></div>
      <ol>
        {steps.map(s => (
          <li key={s.id} className={`${s.done ? 'done' : ''} ${s.kind}`}>
            <span className="check-mark">{s.done ? '✓' : s.kind === 'meta' ? '★' : '○'}</span>
            <span className="setup-text">{s.label}{!s.done && s.why && <small className="muted">{s.why}</small>}</span>
            {!s.done && (s.to || s.manual) && <span className="setup-actions">
              {s.to && <Link to={s.to}>{s.manual ? 'Ver como' : 'Fazer agora'}</Link>}
              {s.manual && <button className="link" onClick={() => mark({ [s.manual!]: true })}>Já fiz</button>}
            </span>}
          </li>
        ))}
      </ol>
      {won === wins.length && <p className="muted small" style={{ margin: 0 }}>Está tudo pronto. Partilhe o link no Estado do WhatsApp e convide os clientes importados a marcar online.</p>}
    </section>
  )
}
