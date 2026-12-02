import { useEffect, useState } from 'react'
import { euros, supabase } from '../../lib/supabase'
import { parseAmount } from '../../lib/invoices'
import { publicOrigin } from '../../lib/publicOrigin'
import { waLink } from '../../lib/whatsapp'
import {
  cleanPartnerIban, cleanPhone, DEFAULT_TERMS, isPaying, partnerLink, partnerStatement, partnerWelcome, PAYOUT_METHOD, suggestCode, validCode,
  type Partner, type PartnerSalon, type Payout, type PayoutMethod,
} from '../../lib/partners'

/** /admin › Parceiros (migration 0053): partners with a personal code, the salons they brought, what they earned and were paid. */

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' })
const ptDate = (iso?: string | null) => iso ? new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso).toLocaleDateString('pt-PT') : '—'
const METHOD = Object.fromEntries(PAYOUT_METHOD) as Record<PayoutMethod, string>
const cents = (n: number | string) => Number(n) || 0

type Form = { name: string; code: string; email: string; phone: string; nif: string; iban: string; percent: string; months: string; active: boolean; note: string }

function PartnerForm({ initial, onSaved, onCancel }: { initial?: Partner; onSaved: () => void; onCancel: () => void }) {
  const [f, setF] = useState<Form>({
    name: initial?.name ?? '', code: initial?.code ?? '', email: initial?.email ?? '', phone: initial?.phone ?? '', nif: initial?.nif ?? '',
    iban: initial?.iban ?? '', percent: String(initial?.percent ?? DEFAULT_TERMS.percent), months: String(initial?.months ?? DEFAULT_TERMS.months),
    active: initial?.active ?? true, note: initial?.note ?? '',
  })
  const [codeTouched, setCodeTouched] = useState(!!initial)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<Form>) => setF(x => ({ ...x, ...patch }))

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg('')
    const code = f.code.trim().toLowerCase()
    const percent = Number(f.percent.replace(',', '.')), months = Number(f.months)
    const phone = cleanPhone(f.phone), iban = cleanPartnerIban(f.iban)
    if (!f.name.trim()) return setMsg('Escreva o nome do parceiro.')
    if (!validCode(code)) return setMsg('O código tem de ter 3 a 30 letras minúsculas, números ou hífens.')
    if (!(percent > 0 && percent <= 100)) return setMsg('A percentagem tem de estar entre 1 e 100.')
    if (!(Number.isInteger(months) && months >= 1 && months <= 120)) return setMsg('Os meses têm de estar entre 1 e 120.')
    if (phone === null) return setMsg('Telefone inválido.')
    if (f.nif.trim() && !/^\d{9}$/.test(f.nif.replace(/\s/g, ''))) return setMsg('O NIF tem 9 dígitos.')
    if (iban === null) return setMsg('IBAN inválido.')
    // A partner code is checked before salon links at sign-up: don't take a salon's link.
    const clash = await supabase.from('salons').select('id').eq('slug', code).maybeSingle()
    if (clash.data) return setMsg('Esse código já é o link de um salão. Escolha outro.')
    const row = {
      name: f.name.trim(), code, email: f.email.trim() || null, phone: phone || null, nif: f.nif.replace(/\s/g, '') || null, iban: iban || null,
      percent, months, active: f.active, note: f.note.trim() || null,
    }
    setBusy(true)
    const { error } = initial ? await supabase.from('partners').update(row).eq('id', initial.id) : await supabase.from('partners').insert(row)
    setBusy(false)
    if (error) return setMsg(/partners_code_key|duplicate/.test(error.message) ? 'Já há um parceiro com esse código.' : /email/.test(error.message) ? 'Email inválido.' : 'Não foi possível guardar.')
    onSaved()
  }

  return (
    <form onSubmit={save} className="card soft">
      <strong>{initial ? 'Editar parceiro' : 'Novo parceiro'}</strong>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="grow">Nome<input value={f.name} autoFocus={!initial} placeholder="Ex.: Ana Martins (quiroprática)" onChange={e => set({ name: e.target.value, ...(codeTouched ? {} : { code: suggestCode(e.target.value) }) })} /></label>
        <label className="grow">Código<input value={f.code} autoCapitalize="none" spellCheck={false} onChange={e => { setCodeTouched(true); set({ code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }) }} /></label>
      </div>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="grow">Percentagem (%)<input inputMode="decimal" value={f.percent} onChange={e => set({ percent: e.target.value })} /></label>
        <label className="grow">Durante (meses)<input inputMode="numeric" value={f.months} onChange={e => set({ months: e.target.value })} /></label>
      </div>
      <p className="muted small">Conta a partir do primeiro pagamento de cada negócio, sem IVA. Mudar estes valores só vale para os negócios que aderirem depois.</p>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="grow">Telefone ou WhatsApp<input inputMode="tel" value={f.phone} onChange={e => set({ phone: e.target.value })} /></label>
        <label className="grow">Email<input type="email" value={f.email} onChange={e => set({ email: e.target.value })} /></label>
      </div>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="grow">NIF (para o recibo)<input inputMode="numeric" value={f.nif} onChange={e => set({ nif: e.target.value })} /></label>
        <label className="grow">IBAN (para lhe pagar)<input value={f.iban} onChange={e => set({ iban: e.target.value })} /></label>
      </div>
      <label>Notas<textarea rows={2} maxLength={1000} value={f.note} onChange={e => set({ note: e.target.value })} /></label>
      <label className="check"><input type="checkbox" checked={f.active} onChange={e => set({ active: e.target.checked })} />Ativo (o código funciona no registo)</label>
      {msg && <p className="error">{msg}</p>}
      <div className="row">
        <button className="btn" disabled={busy}>{busy ? 'A guardar…' : 'Guardar'}</button>
        <button type="button" className="link" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  )
}

function PayoutForm({ partner, onSaved }: { partner: Partner; onSaved: () => void }) {
  const [f, setF] = useState({ amount: (Math.max(0, cents(partner.owed_cents)) / 100).toFixed(2).replace('.', ','), date: today(), method: 'transferencia' as PayoutMethod, receipt: '', note: '' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg('')
    const amount = parseAmount(f.amount)
    if (isNaN(amount) || amount <= 0) return setMsg('Valor inválido.')
    setBusy(true)
    const { error } = await supabase.from('partner_payouts').insert({
      partner_id: partner.id, amount_cents: amount, paid_on: f.date, method: f.method, receipt: f.receipt.trim() || null, note: f.note.trim() || null,
    })
    setBusy(false)
    if (error) return setMsg('Não foi possível guardar.')
    onSaved()
  }
  return (
    <form onSubmit={save} className="card soft">
      <strong>Registar pagamento ao parceiro</strong>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="grow">Valor (€)<input inputMode="decimal" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></label>
        <label className="grow">Pago a<input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></label>
      </div>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="grow">Forma
          <select value={f.method} onChange={e => setF({ ...f, method: e.target.value as PayoutMethod })}>
            {PAYOUT_METHOD.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="grow">N.º do recibo<input value={f.receipt} maxLength={60} placeholder="Ex.: FR 1/2026" onChange={e => setF({ ...f, receipt: e.target.value })} /></label>
      </div>
      <label>Nota<input value={f.note} maxLength={500} onChange={e => setF({ ...f, note: e.target.value })} /></label>
      {msg && <p className="error">{msg}</p>}
      <button className="btn" disabled={busy}>{busy ? 'A guardar…' : 'Registar pagamento'}</button>
    </form>
  )
}

function PartnerDetail({ p, rows, payouts, salons, linked, onOpen, onChanged }: {
  p: Partner; rows: PartnerSalon[]; payouts: Payout[]; salons: { id: string; name: string }[]; linked: Set<string>
  onOpen: (id: string) => void; onChanged: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [pick, setPick] = useState('')
  const [msg, setMsg] = useState('')
  const link = partnerLink(publicOrigin(), p.code)

  async function linkSalon() {
    if (!pick) return
    setMsg('')
    const { error } = await supabase.rpc('admin_link_partner', { p_salon: pick, p_partner: p.id })
    if (error) return setMsg(error.message.includes('ja_convidado') ? 'Esse salão já veio por convite de outro salão.' : 'Não foi possível ligar o salão.')
    setPick(''); onChanged()
  }
  async function unlink(r: PartnerSalon) {
    setMsg('')
    const { error } = await supabase.rpc('admin_link_partner', { p_salon: r.salon_id, p_partner: null })
    if (error) return setMsg('Não foi possível tirar o salão.')
    onChanged()
  }
  async function removePayout(x: Payout) {
    const { error } = await supabase.from('partner_payouts').delete().eq('id', x.id)
    if (error) return setMsg('Não foi possível apagar.')
    onChanged()
  }

  if (editing) return <PartnerForm initial={p} onSaved={() => { setEditing(false); onChanged() }} onCancel={() => setEditing(false)} />
  return (
    <div className="client-body">
      <p className="small"><b>Link:</b> <code>{link}</code></p>
      <div className="actions">
        <button className="btn-inline small-btn" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true) }}>{copied ? 'Copiado' : 'Copiar link'}</button>
        <a className="wa" href={waLink(p.phone ?? '', partnerWelcome(p, link))} target="_blank" rel="noreferrer">Enviar o código</a>
        <a className="wa" href={waLink(p.phone ?? '', partnerStatement(p, rows))} target="_blank" rel="noreferrer">Enviar o resumo</a>
        <button className="link" onClick={() => setEditing(true)}>Editar</button>
      </div>
      <p className="muted small">
        {p.percent}% durante {p.months} meses{p.email && ` · ${p.email}`}{p.nif && ` · NIF ${p.nif}`}{p.iban && ` · IBAN ${p.iban}`}
        {p.note && <><br />{p.note}</>}
      </p>

      <h3 style={{ marginTop: 16 }}>Negócios que trouxe</h3>
      {rows.length === 0 && <p className="muted">Ainda nenhum. Quando alguém criar conta com o código, aparece aqui.</p>}
      {rows.length > 0 && (
        <ul className="history">
          {rows.map(r => (
            <li key={r.salon_id} className="partner-row">
              <span><button className="link" onClick={() => onOpen(r.salon_id)}>{r.salon_name}</button>
                <small className="muted"><br />Aderiu a {ptDate(r.joined_at)}{r.source === 'admin' && ' (ligado à mão)'} · {r.percent}% durante {r.months} meses</small></span>
              <span className="small">{r.first_paid_on
                ? <>Pagou {euros(cents(r.paid_net_cents))} sem IVA · conta até {ptDate(r.counts_until)}<br /><b>Comissão {euros(cents(r.commission_cents))}</b></>
                : <span className="muted">Ainda não pagou</span>}</span>
              <span className="row" style={{ gap: 10 }}>
                <span className={`tag ${isPaying(r) ? 'concluida' : 'pendente'}`}>{isPaying(r) ? 'A pagar' : r.subscription === 'experimental' ? 'Grátis' : 'Não paga'}</span>
                <button className="link danger-link" style={{ marginTop: 0 }} onClick={() => unlink(r)}>Tirar</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="grow">Ligar um salão que se esqueceu do código
          <select value={pick} onChange={e => setPick(e.target.value)}>
            <option value="">Escolher salão…</option>
            {salons.filter(s => !linked.has(s.id)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <button className="btn-inline small-btn" disabled={!pick} onClick={linkSalon}>Ligar</button>
      </div>

      <h3 style={{ marginTop: 16 }}>Pagamentos ao parceiro</h3>
      {payouts.length === 0 && <p className="muted">Ainda nenhum pagamento.</p>}
      {payouts.length > 0 && (
        <ul className="history">
          {payouts.map(x => (
            <li key={x.id} className="partner-row">
              <span>{ptDate(x.paid_on)}</span>
              <span><b>{euros(x.amount_cents)}</b> · {METHOD[x.method]}{x.receipt && ` · recibo ${x.receipt}`}{x.note && <small className="muted"><br />{x.note}</small>}</span>
              <button className="link danger-link" style={{ marginTop: 0 }} onClick={() => removePayout(x)}>Apagar</button>
            </li>
          ))}
        </ul>
      )}
      {paying
        ? <PayoutForm partner={p} onSaved={() => { setPaying(false); onChanged() }} />
        : <button className="btn" onClick={() => setPaying(true)}>Registar pagamento{cents(p.owed_cents) > 0 && ` (${euros(cents(p.owed_cents))} por pagar)`}</button>}
      {msg && <p className="error">{msg}</p>}
    </div>
  )
}

export function AdminPartners({ salons, onOpen }: { salons: { id: string; name: string }[]; onOpen: (id: string) => void }) {
  const [partners, setPartners] = useState<Partner[] | null>(null)
  const [rows, setRows] = useState<PartnerSalon[]>([])
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [missing, setMissing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState<string | null>(null)

  async function load() {
    const [p, s, o] = await Promise.all([
      supabase.rpc('admin_partners'), supabase.rpc('admin_partner_salons'),
      supabase.from('partner_payouts').select('id,partner_id,amount_cents,paid_on,method,receipt,note').order('paid_on', { ascending: false }),
    ])
    if (p.error) { setMissing(true); setPartners([]); return }
    setPartners((p.data ?? []) as Partner[]); setRows((s.data ?? []) as PartnerSalon[]); setPayouts((o.data ?? []) as Payout[])
  }
  useEffect(() => { load() }, [])

  if (!partners) return <p className="muted">A carregar…</p>
  const linked = new Set(rows.map(r => r.salon_id))
  const owed = partners.reduce((t, p) => t + Math.max(0, cents(p.owed_cents)), 0)
  const brought = rows.length, paying = rows.filter(r => isPaying(r)).length

  return (
    <>
      {missing && <p className="card warn small">Falta correr a migração 0053 (supabase/migrations/0053_partner_referrals.sql) no Supabase › SQL Editor.</p>}
      {!missing && <div className="stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <div className="stat"><b>{partners.filter(p => p.active).length}</b><span>Parceiros ativos</span></div>
        <div className="stat"><b>{brought}</b><span>Negócios trazidos{brought > 0 && ` · ${paying} a pagar`}</span></div>
        <div className="stat"><b>{euros(owed)}</b><span>Por pagar a parceiros</span></div>
      </div>}
      {!missing && (adding
        ? <PartnerForm onSaved={() => { setAdding(false); load() }} onCancel={() => setAdding(false)} />
        : <button className="btn" onClick={() => setAdding(true)}>+ Novo parceiro</button>)}
      {!missing && partners.length === 0 && !adding && <p className="muted">Ainda não há parceiros. Crie um e envie-lhe o código.</p>}
      {partners.map(p => (
        <section key={p.id} className="card">
          <button className="client-head" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
            <span><b>{p.name}</b><small className="muted">Código {p.code} · {p.salons} {p.salons === 1 ? 'negócio' : 'negócios'}, {p.paying} a pagar{p.last_payout_on && ` · último pagamento ${ptDate(p.last_payout_on)}`}</small></span>
            <span className="tags">
              {!p.active && <span className="tag cancelada">Inativo</span>}
              {cents(p.owed_cents) > 0
                ? <span className="tag faltou">{euros(cents(p.owed_cents))} por pagar</span>
                : <span className="tag concluida">Em dia</span>}
            </span>
          </button>
          {open === p.id && <PartnerDetail p={p} rows={rows.filter(r => r.partner_id === p.id)} payouts={payouts.filter(x => x.partner_id === p.id)}
            salons={salons} linked={linked} onOpen={onOpen} onChanged={load} />}
        </section>
      ))}
    </>
  )
}
