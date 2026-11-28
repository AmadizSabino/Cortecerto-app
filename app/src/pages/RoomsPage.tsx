import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Salon } from '../lib/supabase'
import { loadMySalon, type Role } from '../lib/mySalon'
import { can } from '../lib/access'
import { themeById, themeStyle } from '../lib/themes'
import { RESOURCE_KINDS, type ResourceKind } from '../lib/onboarding'
import HelpLink from '../HelpLink'

interface Room { id: string; name: string; kind: ResourceKind; active: boolean }
interface Svc { id: string; name: string; gap_min?: number }

/**
 * Mais > Salas e equipamentos (migration 0039): cabins, rooms and machines that take one booking at
 * a time, and which services need one. The booking page then only offers times with one free, and
 * every booking gets one automatically (any of the ticked ones).
 */
export default function RoomsPage() {
  const [session, setSession] = useState<Session | null>()
  const [salon, setSalon] = useState<Salon | null>()
  const [role, setRole] = useState<Role>('dono')
  const [rooms, setRooms] = useState<Room[] | null>()
  const [services, setServices] = useState<Svc[]>([])
  const [links, setLinks] = useState<Set<string>>(new Set())
  const [form, setForm] = useState<{ name: string; kind: ResourceKind }>({ name: '', kind: 'cabine' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session)) }, [])
  async function load(s: Salon) {
    const [r, sv] = await Promise.all([
      supabase.from('resources').select('id,name,kind,active').eq('salon_id', s.id).order('name'),
      supabase.from('services').select('id,name,gap_min').eq('salon_id', s.id).eq('active', true).order('name'),
    ])
    // Before migration 0039 there is no resources table: say so instead of failing.
    if (r.error) { setRooms(null); return }
    setRooms(r.data as Room[]); setServices((sv.data ?? []) as Svc[])
    const ids = (sv.data ?? []).map(x => x.id)
    const l = ids.length ? await supabase.from('service_resources').select('service_id,resource_id').in('service_id', ids) : { data: [] }
    setLinks(new Set((l.data ?? []).map(x => `${x.service_id}|${x.resource_id}`)))
  }
  useEffect(() => {
    if (!session) return
    loadMySalon(session.user.id).then(r => { setRole(r.role); setSalon(r.salon); if (r.salon) load(r.salon) })
  }, [session])

  if (session === null) return <Navigate to="/painel" replace />
  if (session === undefined || salon === undefined) return <main className="page"><p className="muted">A carregar…</p></main>
  if (salon === null) return <Navigate to="/registar" replace />
  if (!can(role, 'salas')) return <Navigate to="/painel" replace />

  const kindLabel = (k: string) => RESOURCE_KINDS.find(x => x.id === k)?.label ?? k
  const nextName = (k: ResourceKind) => `${kindLabel(k)} ${(rooms ?? []).filter(r => r.kind === k).length + 1}`

  async function run(p: PromiseLike<{ error: unknown }>, ok: string) {
    setBusy(true); setMsg(undefined)
    const { error } = await p
    setBusy(false)
    setMsg(error ? { ok: false, text: 'Não foi possível guardar. Tente de novo.' } : { ok: true, text: ok })
    if (!error) await load(salon!)
  }
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const name = form.name.trim() || nextName(form.kind)
    run(supabase.from('resources').insert({ salon_id: salon!.id, name, kind: form.kind }), `${name} acrescentada.`)
      .then(() => setForm(f => ({ ...f, name: '' })))
  }
  const toggleLink = (svc: string, room: string) => {
    const key = `${svc}|${room}`
    run(links.has(key)
      ? supabase.from('service_resources').delete().eq('service_id', svc).eq('resource_id', room)
      : supabase.from('service_resources').insert({ service_id: svc, resource_id: room }), 'Guardado.')
  }

  const active = (rooms ?? []).filter(r => r.active)
  return (
    <div className="themed" style={themeStyle(themeById(salon.theme))}><main className="page">
      <header className="row"><h1>Salas e equipamentos<HelpLink /></h1><Link to="/mais">‹ Mais</Link></header>
      <p className="muted">Cabines, salas ou máquinas que só dão para uma pessoa de cada vez. Diga que serviços precisam de cada uma e a agenda nunca marca duas pessoas na mesma ao mesmo tempo, mesmo com duas profissionais livres.</p>
      {rooms === null && <p className="card warn small">Precisa da migração 0039 (supabase/migrations/0039_rooms_gaps_spa.sql).</p>}

      {rooms && <>
        <h2>As suas salas e equipamentos</h2>
        {rooms.length === 0 && <p className="muted">Ainda não tem nenhuma. Se cada profissional tem o seu lugar e nada é partilhado, não precisa de acrescentar.</p>}
        <ul className="list rooms">
          {rooms.map(r => (
            <li key={r.id} className={`card row${r.active ? '' : ' off'}`}>
              <input aria-label="Nome" defaultValue={r.name} maxLength={40}
                onBlur={e => { const v = e.target.value.trim(); if (v && v !== r.name) run(supabase.from('resources').update({ name: v }).eq('id', r.id), 'Nome guardado.') }} />
              <span className="muted small">{kindLabel(r.kind)}</span>
              <label className="check"><input type="checkbox" checked={r.active} disabled={busy}
                onChange={e => run(supabase.from('resources').update({ active: e.target.checked }).eq('id', r.id), e.target.checked ? 'Em uso.' : 'Fora de uso: deixa de contar na agenda.')} />Em uso</label>
            </li>
          ))}
        </ul>
        <form className="card soft row rooms-add" onSubmit={add}>
          <select aria-label="Tipo" value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value as ResourceKind })}>
            {RESOURCE_KINDS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
          <input aria-label="Nome" placeholder={nextName(form.kind)} value={form.name} maxLength={40} onChange={e => setForm({ ...form, name: e.target.value })} />
          <button className="btn" disabled={busy} style={{ marginTop: 0 }}>+ Acrescentar</button>
        </form>

        {active.length > 0 && <>
          <h2>Que serviços precisam de quê?</h2>
          <p className="muted small">Marque onde cada serviço pode ser feito. Com mais do que uma marcada, a app usa a que estiver livre.</p>
          {services.map(s => (
            <div key={s.id} className="card">
              <b>{s.name}</b>{s.gap_min ? <span className="muted small"> · {s.gap_min} min de intervalo depois</span> : null}
              <div className="chips wrap">
                {active.map(r => {
                  const on = links.has(`${s.id}|${r.id}`)
                  return <button key={r.id} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on} disabled={busy} onClick={() => toggleLink(s.id, r.id)}>{r.name}</button>
                })}
              </div>
            </div>
          ))}
          <p className="muted small">Os serviços sem nada marcado não dependem de sala: contam só com a agenda de cada profissional. O intervalo depois de cada serviço muda-se em <Link to="/definicoes">Definições</Link>.</p>
        </>}
        {msg && <p className={msg.ok ? 'ok' : 'error'} role="status">{msg.text}</p>}
      </>}
    </main></div>
  )
}
