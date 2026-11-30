import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Salon } from '../lib/supabase'
import { loadMySalon, type Role } from '../lib/mySalon'
import { can } from '../lib/access'
import { canPickContacts, pickContacts } from '../lib/contacts'
import { fromFile, fromLines, type ImportResult } from '../lib/importClients'
import { themeById, themeStyle } from '../lib/themes'
import { formatPhone } from '../lib/whatsapp'
import HelpLink from '../HelpLink'

const SOURCES = [
  ['BUK', 'Clientes › Exportar (Excel ou CSV)'],
  ['Fresha', 'Clientes › Lista de clientes › Opções › Exportar CSV'],
  ['Booksy', 'Clientes › ⋯ › Exportar'],
  ['Treatwell', 'peça a lista de clientes ao apoio da Treatwell'],
  ['Excel ou caderno', 'uma coluna com o nome e outra com o telemóvel; guarde como CSV'],
] as const

/**
 * Clientes › Importar: brings the salon's existing clients in, from another system's export (CSV),
 * the phone's contacts (picker or .vcf file) or a pasted list. Clients already on the list are kept
 * as they are; only new phone numbers are added (salon_clients, migration 0018). Birthdays and notes
 * go to client_notes (migration 0003) when the person may write there (the owner).
 */
export default function ImportPage() {
  const [session, setSession] = useState<Session | null>()
  const [salon, setSalon] = useState<Salon | null>()
  const [role, setRole] = useState<Role>('dono')
  const [known, setKnown] = useState<Set<string> | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [paste, setPaste] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<number | null>(null)

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session)) }, [])
  useEffect(() => {
    if (!session) return
    loadMySalon(session.user.id).then(r => { setRole(r.role); setSalon(r.salon) })
  }, [session])
  useEffect(() => {
    if (!salon) return
    supabase.from('salon_clients').select('phone_key').eq('salon_id', salon.id).limit(10000)
      .then(({ data }) => setKnown(new Set((data ?? []).map(r => (r as { phone_key: string }).phone_key))))
  }, [salon, done])

  if (session === undefined) return <main className="page">A carregar…</main>
  if (!session) return <Navigate to="/painel" replace />
  if (salon === undefined) return <main className="page">A carregar…</main>
  if (salon === null) return <Navigate to="/registar" replace />
  if (!can(role, 'clientes')) return <Navigate to="/painel" replace />

  const fresh = result?.rows.filter(r => !known?.has(r.key)) ?? []
  const already = (result?.rows.length ?? 0) - fresh.length

  function show(r: ImportResult) {
    setDone(null)
    if (!r.rows.length) {
      setResult(null)
      return setError(r.columns.length && !r.columns.some(c => /tel|phone|mobile|móvel|movel/i.test(c))
        ? 'Não encontrámos uma coluna com o telemóvel. Confirme que a primeira linha tem os nomes das colunas (por exemplo "Nome" e "Telemóvel").'
        : 'Não encontrámos clientes com telemóvel neste ficheiro.')
    }
    setError(''); setResult(r)
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    if (/\.(xlsx?|numbers|ods)$/i.test(file.name)) return setError('Este ficheiro é do Excel. No Excel, use Ficheiro › Guardar como › CSV e escolha esse ficheiro aqui.')
    if (file.size > 5_000_000) return setError('O ficheiro é demasiado grande (máximo 5 MB).')
    show(fromFile(file.name, await file.text()))
  }

  async function fromPhone() {
    try {
      const list = await pickContacts()
      if (list.length) show(fromLines(list.map(p => `${p.name} ${p.phone}`).join('\n')))
    } catch { setError('Não foi possível abrir os contactos.') }
  }

  async function save() {
    if (!fresh.length) return
    setBusy(true); setError('')
    const now = new Date().toISOString()
    for (let i = 0; i < fresh.length; i += 200) {
      const chunk = fresh.slice(i, i + 200)
      const { error } = await supabase.from('salon_clients').upsert(
        chunk.map(r => ({ salon_id: salon!.id, phone_key: r.key, name: r.name, phone: r.phone, email: r.email, source: 'salao', updated_at: now })),
        { onConflict: 'salon_id,phone_key', ignoreDuplicates: true })
      if (error) { setBusy(false); return setError(`Não foi possível importar${i ? ` depois de ${i} clientes` : ''}. Tente de novo: os que já entraram não são repetidos.`) }
      // Birthdays and notes: only the owner can write them (client_notes). Best effort.
      const extra = chunk.filter(r => r.birthday_month || r.notes)
      if (extra.length) await supabase.from('client_notes').upsert(
        extra.map(r => ({ salon_id: salon!.id, phone_key: r.key, notes: r.notes, birthday_day: r.birthday_day, birthday_month: r.birthday_month, updated_at: now })),
        { onConflict: 'salon_id,phone_key', ignoreDuplicates: true }).then(() => {}, () => {})
    }
    setBusy(false); setDone(fresh.length); setResult(null); setPaste('')
  }

  return (
    <div className="themed" style={themeStyle(themeById(salon.theme))}><main className="page">
      <p className="muted"><Link to="/clientes">‹ Clientes</Link></p>
      <h1>Importar clientes<HelpLink /></h1>
      <p className="muted">Traga os clientes que já tem, de outro programa, do Excel ou dos contactos do telemóvel. Os que já estão na sua lista ficam como estão.</p>

      {done != null && (
        <div className="card raised" role="status">
          <h2 style={{ marginTop: 0 }}>{done === 1 ? '1 cliente importado' : `${done} clientes importados`} ✓</h2>
          <p className="muted">Agora pode convidá-los a marcar online, um a um por WhatsApp.</p>
          <div className="row" style={{ justifyContent: 'flex-start' }}>
            <Link className="btn inline" to="/convidar">Convidar a marcar online</Link>
            <Link className="btn ghost inline" to="/clientes">Ver clientes</Link>
          </div>
        </div>
      )}

      {result ? (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Encontrámos {result.rows.length} {result.rows.length === 1 ? 'cliente' : 'clientes'}</h2>
          <ul className="small import-summary">
            <li><b>{fresh.length}</b> {fresh.length === 1 ? 'novo' : 'novos'} para importar</li>
            {already > 0 && <li>{already} já {already === 1 ? 'está' : 'estão'} na sua lista e não {already === 1 ? 'muda' : 'mudam'}</li>}
            {result.repeated > 0 && <li>{result.repeated} {result.repeated === 1 ? 'repetido' : 'repetidos'} no ficheiro</li>}
            {result.skipped > 0 && <li>{result.skipped} sem telemóvel válido, {result.skipped === 1 ? 'ficou' : 'ficaram'} de fora</li>}
          </ul>
          <table className="import-table">
            <thead><tr><th>Nome</th><th>Telemóvel</th><th>Aniversário</th></tr></thead>
            <tbody>{fresh.slice(0, 8).map(r => (
              <tr key={r.key}><td>{r.name}</td><td>{formatPhone(r.phone)}</td><td>{r.birthday_month ? `${r.birthday_day}/${r.birthday_month}` : ''}</td></tr>
            ))}</tbody>
          </table>
          {fresh.length > 8 && <p className="muted small">E mais {fresh.length - 8}.</p>}
          <button className="btn" disabled={busy || !fresh.length} onClick={save}>{busy ? 'A importar…' : fresh.length ? `Importar ${fresh.length} ${fresh.length === 1 ? 'cliente' : 'clientes'}` : 'Nada de novo para importar'}</button>
          <button className="link" onClick={() => setResult(null)}>Escolher outro ficheiro</button>
        </div>
      ) : <>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>De outro programa ou do Excel</h2>
          <label className="btn inline">
            <input type="file" accept=".csv,.txt,.vcf,.xlsx,.xls,text/csv,text/vcard" hidden onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} />
            Escolher ficheiro (CSV ou contactos .vcf)
          </label>
          <details style={{ marginTop: 10 }}>
            <summary>Como tirar a lista de cada programa</summary>
            <ul className="small">{SOURCES.map(([n, how]) => <li key={n}><b>{n}:</b> {how}.</li>)}</ul>
            <p className="small muted">Se o programa não tiver esta opção, peça-lhes a lista: os dados dos clientes são do seu salão.</p>
          </details>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Dos contactos do telemóvel</h2>
          {canPickContacts()
            ? <button className="btn inline" onClick={fromPhone}>Escolher contactos</button>
            : <p className="small muted">Neste telemóvel, exporte os contactos dos clientes como ficheiro (.vcf) e escolha-o acima. No iPhone: Contactos › escolha a lista › Exportar.</p>}
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Colar uma lista</h2>
          <textarea rows={5} value={paste} onChange={e => setPaste(e.target.value)} placeholder={'Ana Silva 912 345 678\nRui Costa 913 000 111'} />
          <button className="btn inline" disabled={!paste.trim()} onClick={() => show(fromLines(paste))}>Ver a lista</button>
        </div>
      </>}

      {error && <p className="error" role="alert">{error}</p>}
      <p className="muted small">Importe só clientes do seu salão. Os dados ficam na sua conta e a CorteCerto não os usa para mais nada. Os clientes importados não recebem nenhuma mensagem: é o salão que decide se os convida.</p>
    </main></div>
  )
}
