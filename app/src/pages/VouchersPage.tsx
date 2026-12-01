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
  dateText, DEFAULT_SETTINGS, expired, filterVouchers, offerMessage, paidMessage, showCode, sourceText, STATE_LABEL, voucherError, voucherLink,
  vouchersCaption, voucherState, voucherWhat, type Voucher, type VoucherPay, type VoucherSettings, type VoucherState,
} from '../lib/vouchers'
import { downloadBlob, promoImage, sharePost } from '../lib/promoImage'
import { mediaUrl } from '../lib/brand'
import { daysUntilBirthday } from '../lib/clients'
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
  const [state, setState] = useState<VoucherState | ''>('')
  const [cancelling, setCancelling] = useState<string | null>(null)
  // "Oferta do salão" (migration 0049): a voucher the salon gives away.
  const [gift, setGift] = useState({ open: false, title: 'Parabéns!', what: 'valor', amount: '20', service: '', to: '', phone: '', message: '' })
  const [giftMsg, setGiftMsg] = useState<{ ok: boolean; text: string }>()
  const [birthdays, setBirthdays] = useState<{ name: string; phone: string; days: number }[]>([])
  const [offerTitle, setOfferTitle] = useState(false) // migration 0049 is in
  const [desk, setDesk] = useState<{ url: string; blob: Blob; caption: string } | null>(null)
  const [postNote, setPostNote] = useState('')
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
    setOfferTitle(Boolean(v.data?.length ? 'title' in v.data[0] : (await supabase.from('gift_vouchers').select('title').limit(1)).error === null))
    setServices(((sv.data ?? []) as Service[]).filter(x => !x.packages_only))
    // Birthdays in the next 30 days (client notes, migration 0003), for "Oferecer um vale". Only who accepted messages.
    const [notes, people] = await Promise.all([
      supabase.from('client_notes').select('phone_key,birthday_day,birthday_month').eq('salon_id', salon.id).not('birthday_day', 'is', null),
      supabase.from('salon_clients').select('phone_key,name,phone,consent_messages').eq('salon_id', salon.id).limit(5000),
    ])
    const today = new Date().toLocaleDateString('en-CA', { timeZone: salon.timezone })
    const who = new Map(((people.data ?? []) as { phone_key: string; name: string; phone: string; consent_messages?: boolean | null }[]).map(p => [p.phone_key, p]))
    setBirthdays(((notes.data ?? []) as { phone_key: string; birthday_day: number; birthday_month: number }[])
      .flatMap(n => {
        const p = who.get(n.phone_key)
        const days = daysUntilBirthday(n.birthday_day, n.birthday_month, today)
        return p && p.consent_messages !== false && days <= 30 ? [{ name: p.name, phone: p.phone, days }] : []
      }).sort((a, b) => a.days - b.days).slice(0, 12))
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
  const shown = filterVouchers(vouchers, state, find, now)
  const counts = vouchers.reduce((m, v) => { const k = voucherState(v, now); m[k] = (m[k] ?? 0) + 1; return m }, {} as Partial<Record<VoucherState, number>>)
  const owed = active.reduce((t, v) => t + v.balance_cents, 0)
  // Gifts from the salon are not sales.
  const soldMonth = vouchers.filter(v => v.source !== 'oferta' && v.paid_at && now.getTime() - new Date(v.paid_at).getTime() < 30 * 86_400_000).reduce((t, v) => t + v.amount_cents, 0)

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

  async function giveAway(e: React.FormEvent) {
    e.preventDefault(); setGiftMsg(undefined)
    const svc = services.find(x => x.id === gift.service)
    const amount = gift.what === 'servico' ? svc?.price_cents ?? NaN : parseEuros(gift.amount)
    if (gift.what === 'servico' && !svc) { setGiftMsg({ ok: false, text: 'Escolha o serviço.' }); return }
    if (isNaN(amount) || amount < 100 || amount > 100000) { setGiftMsg({ ok: false, text: 'Indique um valor entre 1 € e 1000 €.' }); return }
    if (!gift.to.trim()) { setGiftMsg({ ok: false, text: 'Escreva para quem é.' }); return }
    const expires = new Date(); expires.setMonth(expires.getMonth() + settings.months)
    setBusy(true)
    const { data, error } = await supabase.from('gift_vouchers').insert({
      salon_id: salon!.id, kind: gift.what, service_id: svc?.id ?? null, service_name: gift.what === 'servico' ? svc!.name : null,
      amount_cents: amount, balance_cents: amount, buyer_name: gift.to.trim(), buyer_phone: gift.phone.trim(), to_name: gift.to.trim(),
      title: gift.title.trim() || null, message: gift.message.trim() || null,
      pay: 'salao', source: 'oferta', status: 'ativo', paid_at: new Date().toISOString(), expires_on: expires.toLocaleDateString('en-CA'),
    }).select('*').single()
    setBusy(false)
    if (error) { setGiftMsg({ ok: false, text: voucherError(error.message) }); return }
    const v = data as Voucher
    setVouchers(vs => [v, ...vs])
    setGift({ ...gift, open: false, to: '', phone: '', message: '' })
    setGiftMsg({ ok: true, text: `Vale ${showCode(v.code)} criado para ${v.to_name}. Envie-o por WhatsApp na lista abaixo.` })
    setState(''); setFind(v.code)
  }

  async function post() {
    setBusy(true); setPostNote('')
    const link = `${pageLink}&src=redes`
    const values = settings.amounts.map(a => euros(a).replace(/,00(?=\s?€)/, ''))
    try {
      const img = await promoImage({
        theme: themeById(salon!.theme), salonName: salon!.name, title: 'Ofereça um vale-presente',
        offer: values.length ? values.join(' · ') : 'Vales', when: settings.services ? 'Um valor ou um serviço à escolha. Peça no link.' : 'Para gastar no que quiser. Peça no link.',
        link, photo: mediaUrl(salon!.cover_path ?? null), logo: mediaUrl(salon!.logo_path ?? null), cta: 'Ofereça online',
      })
      const caption = vouchersCaption(salon!.name, settings.amounts, settings.services, link)
      await navigator.clipboard?.writeText(caption).catch(() => {})
      if (!window.matchMedia?.('(pointer: coarse)').matches) {
        if (desk) URL.revokeObjectURL(desk.url)
        setDesk({ url: URL.createObjectURL(img), blob: img, caption })
      } else {
        const how = await sharePost(img, caption, 'vales')
        setPostNote(how === 'descarregado' ? 'Imagem descarregada e legenda copiada: cole-a no Instagram ou no Facebook.' : how === 'partilhado' ? 'Legenda copiada: se a app não a mostrar, cole-a no post.' : '')
      }
    } catch { setPostNote('Não foi possível criar a imagem.') }
    setBusy(false)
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
    const st = voucherState(v, now)
    return (
      <li key={v.id} className="voucher-row">
        <div className="between">
          <span><b className="voucher-code">{showCode(v.code)}</b> · {v.title ? <b>{v.title} </b> : null}{voucherWhat(v)}{v.kind === 'valor' && v.balance_cents !== v.amount_cents && v.status === 'ativo' && <> · resta <b>{euros(v.balance_cents)}</b></>}</span>
          <span className={`tag ${st === 'ativo' ? 'concluida' : st === 'pedido' ? 'pendente' : 'cancelada'}`}>{STATE_LABEL[st]}</span>
        </div>
        <small className="muted">
          {v.source === 'oferta' ? `Para ${v.to_name ?? v.buyer_name}` : <>{v.buyer_name}{v.to_name ? ` → ${v.to_name}` : ''}</>} · {sourceText(v)} · válido até {dateText(v.expires_on)}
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
            {v.buyer_phone && <a className="btn inline sm ghost" href={waLink(v.buyer_phone, v.source === 'oferta' ? offerMessage(v, salon!.name, link) : paidMessage(v, salon!.name, link))} target="_blank" rel="noreferrer"><WhatsAppIcon size={16} />Enviar o vale a {v.buyer_name.split(' ')[0]}</a>}
            <button className="sm ghost" onClick={() => navigator.clipboard?.writeText(link)}><Icon name="copy" size={16} />Link</button>
            {manager && cancelling !== v.id && <button className="link danger-link" onClick={() => setCancelling(v.id)}>Cancelar vale</button>}
          </div>
        )}
        {cancelling === v.id && (
          <div className="row" style={{ justifyContent: 'flex-start', marginTop: 6 }}>
            <span className="small">Cancelar o vale {showCode(v.code)}? {v.source !== 'oferta' && 'Combine a devolução com quem pagou.'}</span>
            <button className="sm" onClick={async () => { await patch(v, { status: 'cancelado' }); setCancelling(null) }}>Sim, cancelar</button>
            <button className="sm ghost" onClick={() => setCancelling(null)}>Não</button>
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
        <p className="small muted">{active.length} {active.length === 1 ? 'vale ativo' : 'vales ativos'} · {euros(owed)} por usar · {euros(soldMonth)} vendidos nos últimos 30 dias</p>

        {waiting.length > 0 && <>
          <h2>À espera de pagamento</h2>
          <p className="muted small">Pedidos na sua página. Quando receber o dinheiro, toque em "Recebi o pagamento" e envie o vale a quem comprou.</p>
          <ul className="voucher-list card">{waiting.map(card)}</ul>
        </>}

        {manager && offerTitle && <>
          <h2>Oferecer um vale</h2>
          {!gift.open ? (
            <section className="card soft">
              <p className="small" style={{ marginTop: 0 }}>Uma oferta do salão: um aniversário, um pedido de desculpa, um prémio de sorteio. Fica ativo logo e não conta como venda.</p>
              {birthdays.length > 0 && <>
                <p className="small muted" style={{ margin: '0 0 6px' }}>Fazem anos nos próximos 30 dias:</p>
                <div className="chips">
                  {birthdays.map(b => <button key={b.phone} className="chip" onClick={() => setGift({ ...gift, open: true, title: 'Parabéns!', to: b.name, phone: b.phone })}>
                    {b.name.split(' ')[0]} · {b.days === 0 ? 'hoje' : b.days === 1 ? 'amanhã' : `em ${b.days} dias`}</button>)}
                </div>
              </>}
              {giftMsg?.ok && <p className="ok small">{giftMsg.text}</p>}
              <button className="btn inline sm" onClick={() => { setGift({ ...gift, open: true }); setGiftMsg(undefined) }}><Icon name="gift" size={16} />Criar um vale de oferta</button>
            </section>
          ) : (
            <form className="card" onSubmit={giveAway}>
              <label>Título
                <input value={gift.title} maxLength={40} onChange={e => setGift({ ...gift, title: e.target.value })} />
              </label>
              <div className="chips">
                {['Parabéns!', 'Obrigado!', 'Feliz Natal!', 'Desculpe o incómodo', 'Prémio'].map(t => <button type="button" key={t} className={gift.title === t ? 'chip on' : 'chip'} onClick={() => setGift({ ...gift, title: t })}>{t}</button>)}
              </div>
              <div className="choices two">
                <button type="button" className={gift.what === 'valor' ? 'sel' : ''} onClick={() => setGift({ ...gift, what: 'valor' })}>Um valor</button>
                <button type="button" className={gift.what === 'servico' ? 'sel' : ''} onClick={() => setGift({ ...gift, what: 'servico' })}>Um serviço</button>
              </div>
              {gift.what === 'valor'
                ? <label>Valor (€)<input inputMode="decimal" value={gift.amount} onChange={e => setGift({ ...gift, amount: e.target.value })} /></label>
                : <label>Serviço<select value={gift.service} onChange={e => setGift({ ...gift, service: e.target.value })}>
                    <option value="">Escolha…</option>
                    {services.map(x => <option key={x.id} value={x.id}>{x.name} · {euros(x.price_cents)}</option>)}
                  </select></label>}
              <label>Para quem<input value={gift.to} maxLength={80} onChange={e => setGift({ ...gift, to: e.target.value })} /></label>
              <label><span>Telemóvel <span className="muted">(para lhe enviar o vale por WhatsApp)</span></span><input inputMode="tel" value={gift.phone} onChange={e => setGift({ ...gift, phone: e.target.value })} /></label>
              <label><span>Mensagem <span className="muted">(opcional)</span></span><textarea rows={2} maxLength={300} value={gift.message} placeholder="Ex.: Um miminho nosso. Até breve!" onChange={e => setGift({ ...gift, message: e.target.value })} /></label>
              <p className="small muted" style={{ margin: 0 }}>Válido {settings.months} meses. Não conta como venda.</p>
              {giftMsg && !giftMsg.ok && <p className="error">{giftMsg.text}</p>}
              <div className="actions">
                <button className="btn" disabled={busy}>Criar o vale</button>
                <button type="button" className="link" onClick={() => setGift({ ...gift, open: false })}>Cancelar</button>
              </div>
            </form>
          )}
        </>}

        {manager && on && <>
          <h2>Divulgar nas redes</h2>
          <section className="card soft">
            <p className="small" style={{ marginTop: 0 }}>Uma imagem pronta a publicar, com os valores e o link dos vales, e a legenda já escrita. Quem compra por este link aparece na lista como "pelas redes sociais".</p>
            <div className="actions">
              <button className="btn-inline" disabled={busy} onClick={post}><Icon name="download" size={16} />{busy ? 'A criar…' : 'Publicar nas redes'}</button>
              <button onClick={() => { navigator.clipboard?.writeText(`${pageLink}&src=redes`); setPostNote('Link copiado: cole-o na bio do Instagram.') }}><Icon name="copy" size={16} />Link para a bio</button>
              <Link className="btn ghost inline sm" to="/poster?vales=1">Poster com QR</Link>
            </div>
            {postNote && <p className="ok small">{postNote}</p>}
            {desk && (
              <div className="next-visit post-desk">
                <img src={desk.url} alt="Imagem do post dos vales" />
                <div>
                  <p className="small" style={{ marginTop: 0 }}><b>1.</b> Descarregue a imagem. <b>2.</b> Abra a rede e crie um post com ela. <b>3.</b> Cole a legenda (já está copiada).</p>
                  <div className="actions">
                    <button className="btn-inline" onClick={() => downloadBlob(desk.blob, 'vales.jpg')}><Icon name="download" size={16} />Descarregar imagem</button>
                    <button onClick={() => { navigator.clipboard?.writeText(desk.caption); setPostNote('Legenda copiada.') }}>Copiar legenda</button>
                  </div>
                  <div className="actions">
                    <a className="btn-social" href="https://www.instagram.com/" target="_blank" rel="noreferrer">Instagram</a>
                    <a className="btn-social" href="https://business.facebook.com/latest/composer" target="_blank" rel="noreferrer">Facebook</a>
                    <a className="btn-social" href="https://www.tiktok.com/tiktokstudio/upload" target="_blank" rel="noreferrer">TikTok</a>
                  </div>
                  <button className="link" onClick={() => { URL.revokeObjectURL(desk.url); setDesk(null) }}>Fechar</button>
                </div>
              </div>
            )}
          </section>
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

        <h2 id="todos">Todos os vales</h2>
        <section className="card">
          <label>Procurar pelo código ou pelo nome
            <input value={find} onChange={e => setFind(e.target.value)} placeholder="Ex.: 7K3P-Q2MZ ou Ana" />
          </label>
          <div className="chips" role="group" aria-label="Estado">
            <button className={state === '' ? 'chip on' : 'chip'} aria-pressed={state === ''} onClick={() => setState('')}>Todos · {vouchers.length}</button>
            {(Object.keys(STATE_LABEL) as VoucherState[]).filter(k => counts[k]).map(k => (
              <button key={k} className={state === k ? 'chip on' : 'chip'} aria-pressed={state === k} onClick={() => setState(k)}>{k === 'pedido' ? 'À espera' : STATE_LABEL[k]} · {counts[k]}</button>
            ))}
          </div>
          {shown.length ? <ul className="voucher-list">{shown.slice(0, 100).map(card)}</ul>
            : <p className="muted small">{vouchers.length ? 'Nenhum vale com estes filtros.' : 'Ainda não há vales.'}</p>}
          {shown.length > 100 && <p className="muted small">A mostrar os 100 mais recentes. Procure pelo código ou pelo nome.</p>}
        </section>

        {on && settingsForm}
      </>}
    </main></div>
  )
}
