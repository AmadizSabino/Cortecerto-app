import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { euros, supabase, type Salon } from '../lib/supabase'
import { loadMySalon, type Role } from '../lib/mySalon'
import { billingState, pauseState, READ_ONLY_DAYS, type BillingFields } from '../lib/billing'
import { PLAN } from '../lib/plan'
import { listInvoices, openInvoice, type Invoice } from '../lib/invoices'
import { themeById, themeStyle } from '../lib/themes'
import HelpLink from '../HelpLink'
import { valueSummary, type ValueBooking, type ValueSummary } from '../lib/valueSummary'
import { COMPANY_DETAILS } from '../lib/legal'
import { track } from '../lib/track'

const fmt = (iso: string) => new Date(iso).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })

/** The salon's plan: trial days left, paid until, and how to pay (gateway still to connect). */
export default function BillingPage() {
  const [session, setSession] = useState<Session | null>()
  const [salon, setSalon] = useState<(Salon & BillingFields) | null>()
  const [role, setRole] = useState<Role>('dono')
  const [invoices, setInvoices] = useState<Invoice[] | null>()
  const [openError, setOpenError] = useState('')
  // This salon's price (migration 0040): 9,90 € when the account has an older salon. Before 0040: the plan price.
  const [price, setPrice] = useState(PLAN.priceCents)
  // What the app did since the salon started (owner only: money).
  const [value, setValue] = useState<ValueSummary | null>(null)
  const [plan, setPlan] = useState<'mensal' | 'anual'>('mensal')

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session)) }, [])
  useEffect(() => {
    if (!session) return
    loadMySalon(session.user.id).then(r => {
      setRole(r.role); setSalon(r.salon)
      if (r.salon && r.role === 'dono') listInvoices(r.salon.id).then(setInvoices)
      if (r.salon && r.role === 'dono') {
        const s = r.salon
        Promise.all([
          supabase.from('bookings').select('created_at,starts_at,status,source,client_name,client_phone,price_cents,reminder_sent_at').eq('salon_id', s.id).limit(5000),
          supabase.from('opening_hours').select('weekday,opens,closes').eq('salon_id', s.id),
        ]).then(([bk, h]) => { if (!bk.error) setValue(valueSummary((bk.data ?? []) as ValueBooking[], h.data ?? [], s.timezone)) })
      }
      if (r.salon) supabase.rpc('salon_price_cents', { p_salon: r.salon.id }).then(({ data, error }) => { if (!error && typeof data === 'number') setPrice(data) })
    })
  }, [session])

  if (session === undefined) return <main className="page">A carregar…</main>
  if (!session) return <Navigate to="/painel" replace />
  if (salon === undefined) return <main className="page">A carregar…</main>
  if (salon === null) return <Navigate to="/registar" replace />
  if (role !== 'dono') return <Navigate to="/painel" replace />

  const b = billingState(salon)
  const status = {
    sem_dados: 'Período grátis',
    experimental: b.kind === 'experimental' ? `Período grátis: ${b.daysLeft === 1 ? 'falta 1 dia' : `faltam ${b.daysLeft} dias`}` : '',
    ativa: 'Assinatura ativa',
    terminou: 'O período grátis terminou',
    em_atraso: 'Pagamento em atraso',
    cancelada: 'Assinatura cancelada',
  }[b.kind]

  const days = Math.max(1, Math.round((Date.now() - new Date((salon as Salon & { created_at?: string }).created_at ?? Date.now()).getTime()) / 86_400_000))
  // The yearly plan is offered quietly: near the end of the trial or after it, to salons that use the app.
  const endingSoon = b.kind === 'terminou' || b.kind === 'ativa' || b.kind === 'em_atraso' || (b.kind === 'experimental' && b.daysLeft <= 10)
  const offerAnnual = endingSoon && (value?.online ?? 0) >= 5
  const yearCents = price * PLAN.annualMonths
  const continueText = `Olá Francisco! Quero continuar com o ${salon.name} na CorteCerto, no plano ${plan === 'anual' ? `anual (${euros(yearCents)} + IVA por ano)` : `mensal (${euros(price)} + IVA por mês)`}.`
  const continueHref = `mailto:${COMPANY_DETAILS.email}?subject=${encodeURIComponent(`Continuar: ${salon.name}`)}&body=${encodeURIComponent(continueText)}`

  return (
    <div className="themed" style={themeStyle(themeById(salon.theme))}><main className="page">
      <header className="row"><h1>Assinatura<HelpLink /></h1><Link to="/mais">‹ Mais</Link></header>
      {value && value.bookings > 0 && (
        <section className="card value-card">
          <strong>O que a CorteCerto fez pelo {salon.name}</strong>
          <p className="muted small" style={{ marginTop: 2 }}>{days < 45 ? `Nos primeiros ${days} ${days === 1 ? 'dia' : 'dias'}` : 'Desde que começou'}</p>
          <div className="stats kpis">
            <div className="stat"><b>{value.online}</b><span>{value.online === 1 ? 'marcação feita' : 'marcações feitas'} online pelos clientes</span></div>
            {value.outOfHours > 0 && <div className="stat"><b>{value.outOfHours}</b><span>feitas com o salão fechado</span></div>}
            <div className="stat"><b>{euros(value.onlineCents)}</b><span>em serviços marcados online</span></div>
            {value.reminders > 0 && <div className="stat"><b>{value.reminders}</b><span>{value.reminders === 1 ? 'lembrete enviado' : 'lembretes enviados'} com um toque</span></div>}
          </div>
          {value.onlineCents > 0 && <p className="small" style={{ marginBottom: 0 }}>A assinatura custa {euros(Math.round(price * (1 + PLAN.vatRate)))} por mês com IVA.</p>}
        </section>
      )}
      {pauseState(salon).paused && (
        <section className="card billing-notice locked">
          <span>A conta está em pausa: as marcações online estão desligadas e o painel só abre esta página e a exportação dos dados. Tudo volta como estava assim que o pagamento for registado.</span>
        </section>
      )}
      <section className="card">
        <strong>{status}</strong>
        {b.kind === 'experimental' && salon.trial_ends_at && <p className="muted">Até {fmt(salon.trial_ends_at)}. Até lá pode usar tudo, sem pagar nada.</p>}
        {(b.kind === 'experimental' || b.kind === 'terminou') && salon.trial_ends_at && (
          <p className="small"><b>Sem cobrança automática:</b> não pedimos cartão, por isso nada é cobrado sozinho. Para continuar, paga a fatura que aparece aqui. Sem pagamento, a partir de {fmt(salon.trial_ends_at)} o painel fica só de leitura e a sua página deixa de aceitar marcações online; a {fmt(new Date(new Date(salon.trial_ends_at).getTime() + READ_ONLY_DAYS * 86400000).toISOString())} a conta fica em pausa e só abre esta página e a exportação dos dados (em Definições). Os dados ficam guardados e pode sempre exportá-los.</p>
        )}
        {b.kind === 'ativa' && b.until && <p className="muted">Pago até {fmt(b.until)}.</p>}
        <p>{PLAN.name}: {euros(price)} + IVA por mês ({euros(Math.round(price * (1 + PLAN.vatRate)))} com IVA), com tudo incluído e sem limites de marcações, clientes ou profissionais.</p>
        {price < PLAN.priceCents && <p className="small muted">É o preço de um salão extra: esta conta tem outro salão a {euros(PLAN.priceCents)} + IVA.</p>}
      </section>
      {endingSoon && (
        <section className="card">
          <strong>Continuar com a CorteCerto</strong>
          {offerAnnual && (
            <div className="choices two plan-choice" role="radiogroup" aria-label="Plano">
              <button type="button" role="radio" aria-checked={plan === 'mensal'} className={plan === 'mensal' ? 'choice on' : 'choice'} onClick={() => setPlan('mensal')}>
                <span><span className="t">Mensal</span><small>{euros(price)} + IVA por mês</small></span>
              </button>
              <button type="button" role="radio" aria-checked={plan === 'anual'} className={plan === 'anual' ? 'choice on' : 'choice'} onClick={() => setPlan('anual')}>
                <span><span className="t">Anual</span><small>{euros(yearCents)} + IVA por ano: 12 meses pelo preço de {PLAN.annualMonths}</small></span>
              </button>
            </div>
          )}
          <a className="btn" href={continueHref} target="_blank" rel="noreferrer" onClick={() => track('cta', { page: 'painel', detail: `continuar-${plan}`, salon: salon.id })}>Quero continuar</a>
          <p className="muted small" style={{ marginBottom: 0 }}>Enviamos a fatura para pagar por MB WAY ou transferência. Nada é cobrado sozinho e pode cancelar quando quiser.</p>
          <p className="small" style={{ marginBottom: 0 }}><b>Garantia:</b> se no primeiro mês pago não receber pelo menos {PLAN.guaranteeOnline} marcações online dos clientes, o segundo mês é grátis. Peça-nos no fim desse mês.</p>
        </section>
      )}
      <section className="card">
        <strong>Como pagar</strong>
        <p className="muted">Todos os meses recebe aqui a fatura, com os dados para pagamento. Avisamos antes de o período grátis terminar.</p>
      </section>
      <h2>Faturas</h2>
      {invoices === undefined && <p className="muted">A carregar…</p>}
      {invoices === null && <p className="muted">As faturas ainda não estão disponíveis.</p>}
      {invoices && invoices.length === 0 && <p className="muted">Ainda não há faturas. A primeira aparece aqui quando terminar o período grátis.</p>}
      {invoices && invoices.length > 0 && (
        <div className="card menu">
          {invoices.map(inv => (
            <button key={inv.id} onClick={async () => { setOpenError(''); if (!await openInvoice(inv)) setOpenError('Não foi possível abrir a fatura. Tente de novo.') }}>
              <span>{inv.kind === 'pedido' ? 'Pedido de pagamento ' : ''}{inv.number}{inv.period && ` · ${inv.period}`}<small>{new Date(inv.issued_on + 'T12:00:00Z').toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })} · {euros(inv.amount_cents)}{inv.status === 'paga' ? ' · paga' : inv.status === 'por_pagar' && inv.due_on ? ` · por pagar, vence ${new Date(inv.due_on + 'T12:00:00Z').toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}` : inv.status === 'anulada' ? ' · anulada' : ''}</small></span>
              <span className="chev">Descarregar</span>
            </button>
          ))}
        </div>
      )}
      {openError && <p className="error" role="alert">{openError}</p>}
      <p className="muted small">Pode cancelar quando quiser, sem fidelização. Antes disso, exporte os seus dados em <Link to="/definicoes">Definições</Link>.</p>
    </main></div>
  )
}
