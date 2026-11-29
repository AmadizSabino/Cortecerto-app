import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import Icon, { WhatsAppIcon } from '../components/Icon'
import { euros, supabase, type Salon, type Service } from '../lib/supabase'
import { loadMySalon, type Role } from '../lib/mySalon'
import { can } from '../lib/access'
import { parseEuros } from '../lib/onboarding'
import { themeById, themeStyle } from '../lib/themes'
import { waLink } from '../lib/whatsapp'
import { publicOrigin } from '../lib/publicOrigin'
import {
  cleanCode, dateText, DEFAULT_SETTINGS, expired, paidMessage, showCode, voucherError, voucherLink, voucherWhat,
  type Voucher, type VoucherPay, type VoucherSettings,
} from '../lib/vouchers'
import HelpLink from '../HelpLink'

const money = (c: number) => (c / 100).toFixed(2).replace('.', ',')

/**
 * Mais > Vales-presente (migration 0042): the settings for the salon's page (managers), selling at
 * the counter, confirming payments of vouchers asked online and using a voucher at a visit (from Receção).
 */
export default function VouchersPage() {
  const [session, setSession] = useState<Session | null>()
  const [salon, setSalon] = useState<Salon | null>()
  const [role, setRole] = useState<Role>('dono')
  const [settings, setSettings] = useState<Omit<VoucherSettings, 'salon_id'>>(DEFAULT_SETTINGS)
  const [amountsText, setAmountsText] = useState('25, 50, 75')
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [missing, setMissing] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const [sale, setSale] = useState({ what: 'valor', amount: '', service: '', buyer: '', phone: '', to: '' })
  const [saleMsg, setSaleMsg] = useState<{ ok: boolean; text: string }>()
  const [find, setFind] = useState('')
  const [using, setUsing] = useState<{ id: string; amount: string; note: string; msg?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [showOld, setShowOld] = useState(false)
  const [on, setOn] = useState(false) // as saved: where the settings show

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session)) }, [])
  useEffect(() => {
    if (!session) return
    loadMySalon(session.user.id).then(r => { setRole(r.role); setSalon(r.salon) })
  }, [session])

  const load = useCallback(async () => {
    if (!salon) return
    const [st, v, sv] = await Promise.all([
      supabase.from('voucher_settings').select('*').eq('salon_id', salon.id).maybeSingle(),
      supabase.from('gift_vouchers').select('*').eq('salon_id', salon.id).order('created_at', { ascending: false }).limit(1000),
      supabase.from('services').select('*').eq('salon_id', salon.id).eq('active', true).order('name'),
    ])
    if (st.error || v.error) { setMissing(true); return }
    if (st.data) {
      const s = st.data as VoucherSettings
      setOn(s.active)
      setSettings({ active: s.active, amounts: s.amounts, services: s.services, months: s.months, pay: s.pay, note: s.note })
      setAmountsText(s.amounts.map(a => money(a).replace(/,00$/, '')).join(', '))
    }
    setVouchers((v.data ?? []) as Voucher[])
    setServices(((sv.data ?? []) as Service[]).filter(x => !x.packages_only))
  }, [salon])
  useEffect(() => { load() }, [load])

  const now = useMemo(() => new Date(), [vouchers]) // eslint-disable-line react-hooks/exhaustive-deps

  if (session === undefined) return <main className="page">A carregar…</main>
  if (!session) return <Navigate to="/painel" replace />
  if (salon === undefined) return <main className="page">A carregar…</main>
  if (salon === null) return <Navigate to="/registar" replace />
  if (!can(role, 'vales')) return <Navigate to="/painel" replace />

  const manager = can(role, 'valesDefinicoes')
  const origin = publicOrigin()
  const pageLink = `${origin}/s/${salon.slug}?vales=1`
  const waiting = vouchers.filter(v => v.status === 'pedido')
  const active = vouchers.filter(v => v.status === 'ativo' && !expired(v, now))
  const code = cleanCode(find)
  const found = code.length >= 4 ? vouchers.filter(v => v.code.includes(code) && v.status !== 'cancelado') : []
  const old = vouchers.filter(v => v.status === 'usado' || v.status === 'cancelado' || (v.status === 'ativo' && expired(v, now))).slice(0, 30)
  const owed = active.reduce((t, v) => t + v.balance_cents, 0)
  const soldMonth = vouchers.filter(v => v.paid_at && now.getTime() - new Date(v.paid_at).getTime() < 30 * 86_400_000).reduce((t, v) => t + v.amount_cents, 0)

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault(); setMsg(undefined)
    const amounts = amountsText.split(/[;\s]+|,(?=\s)/).map(x => x.trim()).filter(Boolean).map(parseEuros)
    if (!amounts.length || amounts.length > 6 || amounts.some(a => isNaN(a) || a < 100 || a > 100000)) {
      setMsg({ ok: false, text: 'Escreva de 1 a 6 valores entre 1 € e 1000 €, separados por vírgula e espaço. Ex.: 25, 50, 75' }); return
    }
    if (settings.pay === 'mbway' && !salon!.mbway_number) { setMsg({ ok: false, text: 'Para pedir MB WAY, ponha primeiro o número MB WAY do salão em Definições.' }); return }
    setBusy(true)
    const { error } = await supabase.from('voucher_settings').upsert({ salon_id: salon!.id, ...settings, amounts: [...new Set(amounts)].sort((a, b) => a - b), updated_at: new Date().toISOString() })
    setBusy(false)
    setMsg(error ? { ok: false, text: voucherError(error.message) } : { ok: true, text: settings.active ? 'Guardado. Os clientes já podem comprar vales na sua página.' : 'Guardado.' })
    if (!error) load()
  }

  async function sell(e: React.FormEvent) {
    e.preventDefault(); setSaleMsg(undefined)
    const svc = services.find(s => s.id === sale.service)
    const amount = sale.what === 'servico' ? svc?.price_cents ?? NaN : parseEuros(sale.amount)
    if (sale.what === 'servico' && !svc) { setSaleMsg({ ok: false, text: 'Escolha o serviço.' }); return }
    if (isNaN(amount) || amount < 100 || amount > 100000) { setSaleMsg({ ok: false, text: 'Indique um valor entre 1 € e 1000 €.' }); return }
    if (!sale.buyer.trim()) { setSaleMsg({ ok: false, text: 'Escreva o nome de quem compra.' }); return }
    const expires = new Date(); expires.setMonth(expires.getMonth() + settings.months)
    setBusy(true)
    const { data, error } = await supabase.from('gift_vouchers').insert({
      salon_id: salon!.id, kind: sale.what, service_id: svc?.id ?? null, service_name: sale.what === 'servico' ? svc!.name : null,
      amount_cents: amount, balance_cents: amount, buyer_name: sale.buyer.trim(), buyer_phone: sale.phone.trim(), to_name: sale.to.trim() || null,
      pay: 'salao', source: 'balcao', status: 'ativo', paid_at: new Date().toISOString(), expires_on: expires.toLocaleDateString('en-CA'),
    }).select('*').single()
    setBusy(false)
    if (error) { setSaleMsg({ ok: false, text: voucherError(error.message) }); return }
    const v = data as Voucher
    setVouchers(vs => [v, ...vs])
    setSale({ what: sale.what, amount: '', service: '', buyer: '', phone: '', to: '' })
    setSaleMsg({ ok: true, text: `Vale ${showCode(v.code)} de ${voucherWhat(v)} vendido. Válido até ${dateText(v.expires_on)}.` })
  }

  async function patch(v: Voucher, p: Partial<Voucher>) {
    const { data, error } = await supabase.from('gift_vouchers').update(p).eq('id', v.id).select('*').single()
    if (!error && data) setVouchers(vs => vs.map(x => x.id === v.id ? data as Voucher : x))
    return error
  }

  async function use(e: React.FormEvent) {
    e.preventDefault()
    if (!using) return
    const amount = parseEuros(using.amount)
    setBusy(true)
    const { error } = await supabase.rpc('use_voucher', { p_voucher: using.id, p_amount: amount, p_note: using.note || null })
    setBusy(false)
    if (error) { setUsing({ ...using, msg: voucherError(error.message) }); return }
    setUsing(null); setFind(''); load()
  }

  const card = (v: Voucher) => {
    const link = voucherLink(origin, salon!.slug, v.code)
    const isOld = expired(v, now)
    return (
      <li key={v.id} className="voucher-row">
        <div className="between">
          <span><b className="voucher-code">{showCode(v.code)}</b> · {voucherWhat(v)}{v.kind === 'valor' && v.balance_cents !== v.amount_cents && v.status === 'ativo' && <> · resta <b>{euros(v.balance_cents)}</b></>}</span>
          <span className={`tag ${v.status === 'ativo' && !isOld ? 'concluida' : v.status === 'pedido' ? 'pendente' : 'cancelada'}`}>
            {v.status === 'pedido' ? 'À espera de pagamento' : v.status === 'ativo' ? (isOld ? 'Expirado' : 'Ativo') : v.status === 'usado' ? 'Usado' : 'Cancelado'}
          </span>
        </div>
        <small className="muted">
          {v.buyer_name}{v.to_name ? ` → ${v.to_name}` : ''} · {v.source === 'balcao' ? 'balcão' : v.pay === 'mbway' ? 'online, MB WAY' : 'online, paga no salão'} · válido até {dateText(v.expires_on)}
        </small>
        {v.message && <small className="muted">“{v.message}”</small>}
        {v.status === 'pedido' && (
          <div className="row" style={{ justifyContent: 'flex-start', marginTop: 6 }}>
            <button className="sm" onClick={() => patch(v, { status: 'ativo', paid_at: new Date().toISOString() })}><Icon name="check" size={16} />Recebi o pagamento</button>
            <button className="sm ghost" onClick={() => patch(v, { status: 'cancelado' })}>Cancelar</button>
          </div>
        )}
        {v.status === 'ativo' && !isOld && (
          <div className="row" style={{ justifyContent: 'flex-start', marginTop: 6 }}>
            <button className="sm" onClick={() => setUsing({ id: v.id, amount: money(v.balance_cents), note: '' })}>Usar na visita</button>
            {v.buyer_phone && <a className="btn inline sm ghost" href={waLink(v.buyer_phone, paidMessage(v, salon!.name, link))} target="_blank" rel="noreferrer"><WhatsAppIcon size={16} />Enviar o vale a {v.buyer_name.split(' ')[0]}</a>}
            <button className="sm ghost" onClick={() => navigator.clipboard?.writeText(link)}><Icon name="copy" size={16} />Link</button>
          </div>
        )}
        {using?.id === v.id && (
          <form className="voucher-use" onSubmit={use}>
            <label>Valor a descontar (€)<input inputMode="decimal" value={using.amount} onChange={e => setUsing({ ...using, amount: e.target.value })} /></label>
            <label><span>Nota <span className="muted">(opcional)</span></span><input value={using.note} maxLength={200} placeholder="Ex.: Corte e barba" onChange={e => setUsing({ ...using, note: e.target.value })} /></label>
            {using.msg && <p className="error">{using.msg}</p>}
            <div className="row" style={{ justifyContent: 'flex-start' }}>
              <button className="btn inline sm" disabled={busy}>Descontar</button>
              <button type="button" className="sm ghost" onClick={() => setUsing(null)}>Fechar</button>
            </div>
          </form>
        )}
      </li>
    )
  }

  const settingsForm = manager && <>
          <h2>Na sua página</h2>
          <form className="card" onSubmit={saveSettings}>
            <label className="check"><input type="checkbox" checked={settings.active} onChange={e => setSettings({ ...settings, active: e.target.checked })} /> Os clientes podem comprar vales na página do salão</label>
            <label>Valores à escolha (€)<input value={amountsText} onChange={e => setAmountsText(e.target.value)} placeholder="25, 50, 75" /></label>
            <label className="check"><input type="checkbox" checked={settings.services} onChange={e => setSettings({ ...settings, services: e.target.checked })} /> Também podem oferecer um serviço, ao preço da lista</label>
            <label>Validade
              <select value={settings.months} onChange={e => setSettings({ ...settings, months: Number(e.target.value) })}>
                {[3, 6, 12, 18, 24].map(m => <option key={m} value={m}>{m} meses</option>)}
              </select>
            </label>
            <label>Como pagam
              <select value={settings.pay} onChange={e => setSettings({ ...settings, pay: e.target.value as VoucherPay })}>
                <option value="mbway">Por MB WAY para o salão, logo a seguir ao pedido</option>
                <option value="salao">No salão, antes de oferecer</option>
              </select>
            </label>
            {msg && <p className={msg.ok ? 'ok' : 'error'}>{msg.text}</p>}
            <button className="btn" disabled={busy}>Guardar</button>
            {settings.active && <div className="row" style={{ justifyContent: 'flex-start', marginTop: 10 }}>
              <button type="button" className="sm" onClick={() => navigator.clipboard?.writeText(pageLink)}><Icon name="copy" size={16} />Copiar o link dos vales</button>
            </div>}
          </form>
  </>

  return (
    <div className="themed" style={themeStyle(themeById(salon.theme))}><main className="page">
      <header className="row"><h1>Vales-presente<HelpLink /></h1><Link to="/mais">‹ Mais</Link></header>
      <p className="muted">Venda vales para oferecer: um valor ou um serviço. O cliente paga ao salão e mostra o código na visita. O dinheiro nunca passa pela CorteCerto.</p>
      {missing && <p className="card soft">Os vales-presente ainda não estão ligados. Falta correr a migração 0042 no Supabase.</p>}

      {!missing && <>
        {/* Before the salon switches vouchers on, the settings come first. */}
        {!on && settingsForm}
        <section className="card soft">
          <label>Procurar um vale pelo código
            <input value={find} onChange={e => setFind(e.target.value)} placeholder="Ex.: 7K3P-Q2MZ" autoCapitalize="characters" />
          </label>
          {code.length >= 4 && (found.length ? <ul className="voucher-list">{found.map(card)}</ul> : <p className="muted small">Nenhum vale com esse código.</p>)}
          <p className="small muted" style={{ marginBottom: 0 }}>{active.length} {active.length === 1 ? 'vale ativo' : 'vales ativos'} · {euros(owed)} por usar · {euros(soldMonth)} vendidos nos últimos 30 dias</p>
        </section>

        {waiting.length > 0 && <>
          <h2>À espera de pagamento</h2>
          <p className="muted small">Pedidos na sua página. Quando receber o dinheiro, toque em "Recebi o pagamento" e envie o vale a quem comprou.</p>
          <ul className="voucher-list card">{waiting.map(card)}</ul>
        </>}

        <h2>Vender ao balcão</h2>
        <form className="card" onSubmit={sell}>
          <div className="choices two">
            <button type="button" className={sale.what === 'valor' ? 'sel' : ''} onClick={() => setSale({ ...sale, what: 'valor' })}>Um valor</button>
            <button type="button" className={sale.what === 'servico' ? 'sel' : ''} onClick={() => setSale({ ...sale, what: 'servico' })}>Um serviço</button>
          </div>
          {sale.what === 'valor'
            ? <label>Valor (€)<input inputMode="decimal" value={sale.amount} placeholder="50" onChange={e => setSale({ ...sale, amount: e.target.value })} /></label>
            : <label>Serviço<select value={sale.service} onChange={e => setSale({ ...sale, service: e.target.value })}>
                <option value="">Escolha…</option>
                {services.map(s => <option key={s.id} value={s.id}>{s.name} · {euros(s.price_cents)}</option>)}
              </select></label>}
          <label>Quem compra<input value={sale.buyer} onChange={e => setSale({ ...sale, buyer: e.target.value })} /></label>
          <label><span>Telemóvel <span className="muted">(opcional, para lhe enviar o vale)</span></span><input inputMode="tel" value={sale.phone} onChange={e => setSale({ ...sale, phone: e.target.value })} /></label>
          <label><span>Para quem <span className="muted">(opcional)</span></span><input value={sale.to} onChange={e => setSale({ ...sale, to: e.target.value })} /></label>
          {saleMsg && <p className={saleMsg.ok ? 'ok' : 'error'}>{saleMsg.text}</p>}
          <button className="btn" disabled={busy}>Vender vale (pago)</button>
        </form>

        {active.length > 0 && <>
          <h2>Vales ativos</h2>
          <ul className="voucher-list card">{active.slice(0, 50).map(card)}</ul>
        </>}

        {old.length > 0 && <>
          <button className="link" onClick={() => setShowOld(s => !s)}>{showOld ? 'Esconder' : 'Ver'} usados, expirados e cancelados ({old.length})</button>
          {showOld && <ul className="voucher-list card">{old.map(card)}</ul>}
        </>}

        {on && settingsForm}
      </>}
    </main></div>
  )
}
