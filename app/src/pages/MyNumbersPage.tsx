import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Booking, type Salon } from '../lib/supabase'
import { addDays, dateInTz } from '../lib/time'
import { themeById, themeStyle } from '../lib/themes'
import { loadMySalon, type Role } from '../lib/mySalon'
import { atLeast } from '../lib/access'
import { myNumbers } from '../lib/myNumbers'
import { waLink } from '../lib/whatsapp'
import { publicOrigin } from '../lib/publicOrigin'
import { WhatsAppIcon } from '../components/Icon'
import HelpLink from '../HelpLink'

interface Pro { id: string; name: string; active: boolean; visit_target?: number | null }

/**
 * "Os meus números": a professional's own month in visits and clients (migration 0047 adds
 * the monthly goal). No euros here: commission money is for the owner (Francisco, 2026-12-01).
 * Managers and the owner can look at anyone's; the rest of the team only at their own.
 */
export default function MyNumbersPage() {
  const [session, setSession] = useState<Session | null>()
  const [salon, setSalon] = useState<Salon | null>()
  const [role, setRole] = useState<Role>('agenda')
  const [ownPro, setOwnPro] = useState<string | null>(null)
  const [pros, setPros] = useState<Pro[]>([])
  const [services, setServices] = useState<Record<string, string>>({})
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [proId, setProId] = useState<string | null>(null)

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session)) }, [])
  useEffect(() => {
    if (!session) return
    (async () => {
      const mine = await loadMySalon(session.user.id)
      const s = mine.salon
      setSalon(s); setRole(mine.role); setOwnPro(mine.professionalId)
      if (!s) return
      const since = addDays(dateInTz(new Date(), s.timezone), -190)
      const [pr, sv, bk] = await Promise.all([
        supabase.from('professionals').select('*').eq('salon_id', s.id).order('name'),
        supabase.from('services').select('id,name').eq('salon_id', s.id),
        // No prices: this page never shows money.
        supabase.from('bookings').select('id,starts_at,ends_at,client_name,client_phone,consent_messages,status,deposit,service_id,professional_id')
          .eq('salon_id', s.id).gte('starts_at', since).order('starts_at').limit(50000),
      ])
      const list = ((pr.data ?? []) as Pro[]).filter(p => p.active || p.id === mine.professionalId)
      setPros(list)
      setServices(Object.fromEntries((sv.data ?? []).map((x: { id: string; name: string }) => [x.id, x.name])))
      setBookings((bk.data ?? []) as Booking[])
      setProId(mine.professionalId ?? (atLeast(mine.role, 'gestor') ? list[0]?.id ?? null : null))
    })()
  }, [session])

  const tz = salon?.timezone ?? 'Europe/Lisbon'
  const nums = useMemo(() => bookings && proId ? myNumbers(bookings, proId, tz, new Date()) : null, [bookings, proId, tz])

  if (session === undefined || salon === undefined) return <main className="page">A carregar…</main>
  if (!session) return <Navigate to="/painel" replace />
  if (salon === null) return <Navigate to="/registar" replace />

  const manager = atLeast(role, 'gestor')
  const pro = pros.find(p => p.id === proId)
  const own = proId !== null && proId === ownPro
  const target = pro?.visit_target ?? null
  const monthName = new Date().toLocaleDateString('pt-PT', { timeZone: tz, month: 'long' })
  const pct = (x: number) => `${Math.round(x * 100)} %`
  const bookLink = `${publicOrigin()}/s/${salon.slug}`

  return (
    <div className="themed" style={themeStyle(themeById(salon.theme))}><main className="page">
      <header className="row"><h1>{own || !pro ? 'Os meus números' : `Números de ${pro.name.split(' ')[0]}`}<HelpLink /></h1><Link to="/mais">‹ Mais</Link></header>

      {manager && pros.length > 1 && (
        <div className="days" role="group" aria-label="Profissional">
          {pros.map(p => <button key={p.id} aria-pressed={p.id === proId} className={p.id === proId ? 'day on' : 'day'} onClick={() => setProId(p.id)}>{p.name.split(' ')[0]}{p.id === ownPro ? ' (eu)' : ''}</button>)}
        </div>
      )}

      {!proId && (
        <div className="card soft">
          <p style={{ margin: 0 }}>A sua conta ainda não está ligada a um profissional da agenda.</p>
          <p className="muted small" style={{ margin: '6px 0 0' }}>Peça ao dono do salão para a ligar em Mais › Equipa › Acessos ao painel.</p>
        </div>
      )}

      {proId && !nums && <p className="muted">A carregar…</p>}

      {nums && <>
        {target ? (
          <section className="card">
            <div className="between"><h2 style={{ margin: 0 }}>Objetivo de {monthName}</h2><b>{nums.done} / {target}</b></div>
            <div className="progress goal" aria-label={`${nums.done} de ${target} visitas`}>
              <span style={{ width: `${Math.min(100, (nums.done / target) * 100)}%` }} />
              <span className="booked" style={{ width: `${Math.max(0, Math.min(100 - (nums.done / target) * 100, (nums.booked / target) * 100))}%` }} />
            </div>
            <p className="muted small" style={{ margin: '6px 0 0' }}>
              {nums.done >= target ? 'Objetivo cumprido. Parabéns!'
                : nums.done + nums.booked >= target ? `Com as ${nums.booked} visitas já marcadas, chega ao objetivo.`
                  : `Faltam ${target - nums.done} visitas. ${nums.booked} já estão marcadas.`}
            </p>
          </section>
        ) : manager && (
          <p className="muted small">Sem objetivo mensal. Pode definir um em <Link to="/equipa">Mais › Equipa</Link>.</p>
        )}

        <div className="tiles">
          <div className="tile"><span className="tile-label">Visitas em {monthName}</span><strong className="tile-value">{nums.done}</strong>
            <span className="tile-sub">+ {nums.booked} marcadas até ao fim do mês</span></div>
          <div className="tile"><span className="tile-label">Mês passado, até hoje</span><strong className="tile-value">{nums.lastMonthSoFar}</strong>
            <span className="tile-sub">{nums.lastMonthDone} no mês todo</span></div>
          <div className="tile"><span className="tile-label">Clientes este mês</span><strong className="tile-value">{nums.clients}</strong>
            <span className="tile-sub">{nums.newClients} {nums.newClients === 1 ? 'novo' : 'novos'} · {nums.regulars} habituais</span></div>
          <div className="tile"><span className="tile-label">Voltaram a marcar</span><strong className="tile-value">{nums.rebookRate === null ? '–' : pct(nums.rebookRate)}</strong>
            <span className="tile-sub">das visitas dos últimos 60 dias</span></div>
          <div className="tile"><span className="tile-label">Próximos 7 dias</span><strong className="tile-value">{nums.nextWeek}</strong>
            <span className="tile-sub">visitas marcadas</span></div>
          <div className="tile"><span className="tile-label">Faltas este mês</span><strong className="tile-value">{nums.noShows}</strong>
            <span className="tile-sub">{nums.cancelled} {nums.cancelled === 1 ? 'cancelada' : 'canceladas'}</span></div>
        </div>

        {nums.byService.length > 0 && (
          <section className="card">
            <h2>Serviços em {monthName}</h2>
            <div className="bars" role="table">
              {nums.byService.map(r => (
                <div key={r.id} className="bar-row" role="row">
                  <span role="cell" className="bar-label">{services[r.id] ?? 'Serviço'}</span>
                  <span role="cell" className="bar-track"><span className="bar-fill" style={{ width: `${(r.count / nums.byService[0].count) * 100}%` }} /></span>
                  <span role="cell" className="bar-value">{r.count}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="card">
          <h2>Clientes habituais a contactar</h2>
          {nums.toContact.length === 0
            ? <p className="muted small" style={{ margin: 0 }}>Ninguém atrasado: os seus clientes habituais já voltaram ou ainda estão dentro do tempo do costume.</p>
            : <>
              <p className="muted small" style={{ marginTop: 0 }}>Vinham com regularidade, já passou mais do que o costume e não têm nada marcado.</p>
              <ul className="series-list">
                {nums.toContact.map(c => (
                  <li key={c.phone} className="between">
                    <span><b>{c.name}</b> <small className="muted">· há {c.weeks} semanas</small></span>
                    {c.consent
                      ? <a className="wa" href={waLink(c.phone, `Olá ${c.name.split(' ')[0]}! Já passaram ${c.weeks} semanas desde a última visita. Quer marcar a próxima? ${bookLink}`)} target="_blank" rel="noreferrer"><WhatsAppIcon size={16} />Convidar</a>
                      : <small className="muted">não aceitou mensagens</small>}
                  </li>
                ))}
              </ul>
            </>}
        </section>

        <p className="muted small">Conta as visitas concluídas na agenda. {own || !manager ? 'Só vê os seus números; os valores da comissão são combinados com o dono do salão.' : 'A equipa vê só os seus próprios números, sem valores em euros.'}</p>
      </>}
    </main></div>
  )
}
