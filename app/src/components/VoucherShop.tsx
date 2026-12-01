import { useEffect, useState } from 'react'
import Icon, { WhatsAppIcon } from './Icon'
import { euros, supabase, type Salon, type Service } from '../lib/supabase'
import { formatPhone, waLink } from '../lib/whatsapp'
import { publicOrigin } from '../lib/publicOrigin'
import { dateText, giftMessage, showCode, voucherError, voucherLink, voucherWhat, type VoucherPay, type VoucherSettings, type VoucherView } from '../lib/vouchers'

interface Done { code: string; amount_cents: number; pay: VoucherPay; expires_on: string; what: string }

/**
 * "Oferecer um vale" on the salon's page (migration 0042): pick an amount or a service, say who it
 * is for, and pay the salon (MB WAY or in the salon). It works once the salon confirms the payment.
 */
export function VoucherShop({ salon, settings, services }: { salon: Salon; settings: VoucherSettings; services: Service[] }) {
  const [pick, setPick] = useState<{ amount?: number; service?: Service } | null>(null)
  const [f, setF] = useState({ to: '', message: '', name: '', phone: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Done | null>(null)
  const [copied, setCopied] = useState<'' | 'numero' | 'valor'>('')
  const offer = settings.services ? services.filter(s => !s.packages_only && s.price_cents >= 100) : []
  const mbway = salon.mbway_number ? formatPhone(salon.mbway_number).replace('+351 ', '') : null
  const price = pick?.service?.price_cents ?? pick?.amount ?? 0

  async function buy(e: React.FormEvent) {
    e.preventDefault()
    if (!pick) return
    setBusy(true); setError('')
    const { data, error } = await supabase.rpc('request_voucher', {
      p_salon: salon.id, p_amount: pick.amount ?? null, p_service: pick.service?.id ?? null,
      p_name: f.name, p_phone: f.phone, p_to: f.to || null, p_message: f.message || null,
    })
    setBusy(false)
    if (error) { setError(voucherError(error.message)); return }
    const row = (data ?? [])[0] as { id: string; code: string; amount_cents: number; pay: VoucherPay; expires_on: string } | undefined
    if (!row) { setError('Não foi possível. Tente de novo.'); return }
    // Where the link came from (?src=redes on the social media post, cartaz on the poster): best effort.
    const src = new URLSearchParams(location.search).get('src')
    if (src && /^[a-z0-9-]{1,40}$/.test(src)) supabase.rpc('set_voucher_src', { p_voucher: row.id, p_src: src }).then(() => {}, () => {})
    fetch('/api/notify-voucher', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: row.id }), keepalive: true }).catch(() => {})
    setDone({ ...row, what: pick.service ? pick.service.name : euros(row.amount_cents) })
    setPick(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (done) {
    const link = voucherLink(publicOrigin(), salon.slug, done.code)
    return (
      <section className="card raised voucher-done" aria-live="polite">
        <b><Icon name="check" size={18} /> Vale pedido: {done.what}</b>
        <p className="voucher-code big">{showCode(done.code)}</p>
        {done.pay === 'mbway' && mbway ? (
          <div className="mbway-pay">
            <h3>Falta pagar por MB WAY</h3>
            <ol className="small">
              <li>Abra a app MB WAY (ou a app do seu banco).</li>
              <li>Toque em <b>Enviar dinheiro</b>.</li>
              <li>Cole o número e o valor abaixo e confirme.</li>
            </ol>
            <div className="between">
              <span><small className="muted">Número</small><br /><b className="big-num">{mbway}</b></span>
              <button type="button" className="sm" onClick={() => { navigator.clipboard?.writeText(salon.mbway_number!.replace(/^\+?351/, '')); setCopied('numero') }}>
                <Icon name={copied === 'numero' ? 'check' : 'copy'} size={16} />{copied === 'numero' ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <div className="between">
              <span><small className="muted">Valor</small><br /><b className="big-num">{euros(done.amount_cents)}</b></span>
              <button type="button" className="sm" onClick={() => { navigator.clipboard?.writeText((done.amount_cents / 100).toFixed(2).replace('.', ',')); setCopied('valor') }}>
                <Icon name={copied === 'valor' ? 'check' : 'copy'} size={16} />{copied === 'valor' ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <p className="small muted" style={{ margin: 0 }}>O vale fica ativo quando o {salon.name} receber o pagamento.</p>
          </div>
        ) : <p className="small" style={{ margin: 0 }}>Pague <b>{euros(done.amount_cents)}</b> no {salon.name}. O vale fica ativo quando o salão receber.</p>}
        <p className="small muted">Válido até {dateText(done.expires_on)}. O salão envia-lhe o vale por WhatsApp quando receber o pagamento. Também o pode ver aqui:</p>
        <div className="row" style={{ justifyContent: 'flex-start' }}>
          <a className="btn inline sm" href={link}>Ver o vale</a>
          {salon.whatsapp && <a className="btn ghost inline sm" href={waLink(salon.whatsapp, `Olá! Pedi um vale-presente de ${done.what} (código ${showCode(done.code)}). Nome: ${f.name}.`)} target="_blank" rel="noreferrer"><WhatsAppIcon size={16} />Avisar o salão</a>}
        </div>
      </section>
    )
  }

  return (
    <section aria-label="Vales-presente">
      <div className="step-title"><h2>Oferecer um vale</h2></div>
      <p className="muted small" style={{ margin: '-4px 0 10px' }}>Um presente para usar no {salon.name}. Escolha um valor{offer.length ? ' ou um serviço' : ''}. Quem recebe mostra o código na visita.</p>
      <div className="voucher-grid">
        {settings.amounts.map(a => (
          <button key={a} className={`voucher-pick${pick?.amount === a ? ' sel' : ''}`} aria-pressed={pick?.amount === a} onClick={() => setPick({ amount: a })}>
            <Icon name="gift" size={20} /><b>{euros(a).replace(/,00(?=\s?€)/, '')}</b><small>Para gastar no que quiser</small>
          </button>
        ))}
      </div>
      {offer.length > 0 && <>
        <h3 className="small muted" style={{ margin: '14px 0 6px' }}>Ou um serviço</h3>
        <div className="voucher-services">
          {offer.map(s => (
            <button key={s.id} className={`svc${pick?.service?.id === s.id ? ' sel' : ''}`} aria-pressed={pick?.service?.id === s.id} onClick={() => setPick({ service: s })}>
              <span>{s.name}</span><b>{euros(s.price_cents)}</b>
            </button>
          ))}
        </div>
      </>}
      {pick && (
        <form className="card" style={{ marginTop: 14 }} onSubmit={buy}>
          <h3 style={{ marginTop: 0 }}>Vale de {pick.service ? pick.service.name : euros(price)}</h3>
          <label><span>Para quem <span className="muted">(opcional)</span></span><input value={f.to} maxLength={80} onChange={e => setF({ ...f, to: e.target.value })} placeholder="Ex.: Mãe" /></label>
          <label><span>Mensagem <span className="muted">(opcional)</span></span><textarea rows={2} value={f.message} maxLength={300} onChange={e => setF({ ...f, message: e.target.value })} placeholder="Ex.: Feliz aniversário! Merece um dia só para si." /></label>
          <label>O seu nome<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required autoComplete="name" /></label>
          <label>O seu telemóvel<input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} required inputMode="tel" autoComplete="tel" placeholder="912 345 678" /></label>
          <p className="pay-note small">
            <Icon name={settings.pay === 'mbway' && mbway ? 'phone' : 'bag'} size={16} />
            <span>{settings.pay === 'mbway' && mbway
              ? <>Paga <b>por MB WAY</b> ao salão, a seguir ao pedido. Válido {settings.months} meses.</>
              : <>Paga <b>no salão</b>. Válido {settings.months} meses.</>}</span>
          </p>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'A pedir…' : settings.pay === 'mbway' && mbway ? `Pedir e pagar por MB WAY · ${euros(price)}` : `Pedir o vale · ${euros(price)}`}</button>
          <p className="muted small" style={{ textAlign: 'center', margin: '8px 0 0' }}>Os seus dados servem só para o salão confirmar o pagamento e enviar-lhe o vale. <a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a></p>
        </form>
      )}
    </section>
  )
}

/** The voucher itself, for whoever has the link (/s/<salon>?vale=<code>). */
export function VoucherCard({ salon, code, onBook }: { salon: Salon; code: string; onBook: () => void }) {
  const [v, setV] = useState<VoucherView | null>()
  useEffect(() => {
    supabase.rpc('voucher_view', { p_salon: salon.id, p_code: code }).then(({ data, error }) => setV(error ? null : ((data ?? [])[0] as VoucherView | undefined) ?? null))
  }, [salon.id, code])
  if (v === undefined) return null
  if (v === null) return <p className="card soft small">Não encontrámos o vale {showCode(code.toUpperCase())}. Confirme o código com o salão.</p>
  const link = voucherLink(publicOrigin(), salon.slug, v.code)
  const state = {
    pedido: 'À espera de pagamento: fica ativo quando o salão receber.',
    ativo: v.kind === 'valor' && v.balance_cents !== v.amount_cents ? `Ainda tem ${euros(v.balance_cents)} para usar.` : 'Pronto a usar. Mostre o código na visita.',
    usado: 'Este vale já foi usado. Obrigado!',
    expirado: 'Este vale já passou a validade. Fale com o salão.',
    cancelado: '',
  }[v.status]
  return (
    <section className={`voucher-card${v.status === 'ativo' ? '' : ' off'}`} aria-label="Vale-presente">
      <p className="eyebrow">{v.source === 'oferta' ? 'Oferta' : 'Vale-presente'} · {salon.name}</p>
      {v.title && <p className="voucher-title">{v.title}</p>}
      <h2>{v.to_name ? `Para ${v.to_name}` : 'Um presente para si'}</h2>
      <p className="voucher-what">{voucherWhat(v)}</p>
      {v.message && <p className="voucher-msg">“{v.message}”<small> · {v.source === 'oferta' ? salon.name : v.buyer_name}</small></p>}
      <p className="voucher-code big">{showCode(v.code)}</p>
      <p className="small">{state}</p>
      <p className="small muted">Válido até {dateText(v.expires_on)}.</p>
      <div className="row" style={{ justifyContent: 'flex-start' }}>
        {v.status === 'ativo' && <button className="btn inline sm" onClick={onBook}><Icon name="calendar" size={16} />Marcar com este vale</button>}
        {v.status !== 'usado' && <a className="btn ghost inline sm" href={`https://wa.me/?text=${encodeURIComponent(giftMessage(v, salon.name, link))}`} target="_blank" rel="noreferrer"><WhatsAppIcon size={16} />Enviar a quem vai receber</a>}
      </div>
    </section>
  )
}
