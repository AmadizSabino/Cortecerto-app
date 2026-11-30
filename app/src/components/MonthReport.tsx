import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { euros, supabase, type Salon } from '../lib/supabase'
import { dateInTz, zonedToUtc } from '../lib/time'
import { reportMonth } from '../lib/monthReport'
import { valueSummary, type ValueBooking, type ValueSummary } from '../lib/valueSummary'

const key = (salonId: string, month: string) => `cc-mes-${salonId}-${month}`

/**
 * "O seu mês com a CorteCerto" on Hoje, owner only (money): in the first 7 days of a month, what the
 * app did last month. Closed once per month and device. Hidden when no client booked online.
 */
export default function MonthReport({ salon }: { salon: Salon }) {
  const month = reportMonth(dateInTz(new Date(), salon.timezone))
  const [value, setValue] = useState<ValueSummary | null>(null)
  const [closed, setClosed] = useState(() => { try { return !month || localStorage.getItem(key(salon.id, month.key)) === '1' } catch { return false } })

  useEffect(() => {
    if (!month || closed) return
    const from = zonedToUtc(month.from, '00:00', salon.timezone).toISOString()
    const to = zonedToUtc(month.to, '00:00', salon.timezone).toISOString()
    Promise.all([
      supabase.from('bookings').select('created_at,starts_at,status,source,client_name,client_phone,price_cents,reminder_sent_at')
        .eq('salon_id', salon.id).gte('starts_at', from).lt('starts_at', to).limit(5000),
      supabase.from('opening_hours').select('weekday,opens,closes').eq('salon_id', salon.id),
    ]).then(([bk, h]) => { if (!bk.error) setValue(valueSummary((bk.data ?? []) as ValueBooking[], h.data ?? [], salon.timezone)) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salon.id, month?.key, closed])

  if (!month || closed || !value || value.online === 0) return null
  const close = () => { try { localStorage.setItem(key(salon.id, month.key), '1') } catch { /* private mode */ } setClosed(true) }

  return (
    <section className="card value-card">
      <div className="row"><strong>O seu mês de {month.label} com a CorteCerto</strong><button className="link" onClick={close}>Fechar</button></div>
      <div className="stats kpis">
        <div className="stat"><b>{value.online}</b><span>{value.online === 1 ? 'marcação feita' : 'marcações feitas'} online</span></div>
        <div className="stat"><b>{euros(value.onlineCents)}</b><span>em serviços marcados online</span></div>
        {value.outOfHours > 0 && <div className="stat"><b>{value.outOfHours}</b><span>com o salão fechado</span></div>}
        {value.onlineClients > 0 && <div className="stat"><b>{value.onlineClients}</b><span>{value.onlineClients === 1 ? 'cliente marcou' : 'clientes marcaram'} sozinhos</span></div>}
        {value.reminders > 0 && <div className="stat"><b>{value.reminders}</b><span>{value.reminders === 1 ? 'lembrete' : 'lembretes'} com um toque</span></div>}
      </div>
      <p className="muted small" style={{ margin: 0 }}>Visitas de {month.label}, ao preço da marcação, sem contar faltas, cancelamentos e testes. <Link to="/assinatura">Ver desde o início</Link></p>
    </section>
  )
}
