import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { CTA_LABEL, funnelSteps, sectorRows, siteFunnels, SOURCE_LABEL, type FunnelStats, type SiteStats } from '../../lib/siteStats'
import { INDUSTRIES, industryById } from '../../lib/industries'
import { Bars } from './AdminDashboard'
import { HEARD_LABEL } from '../../lib/growth'

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '—')

function Funnel({ steps }: { steps: { label: string; count: number }[] }) {
  return (
    <ol className="funnel">
      {steps.map((s, i) => (
        <li key={s.label}>
          <span className="funnel-label">{s.label}</span>
          <span className="funnel-bar"><i style={{ width: `${steps[0].count ? (s.count / steps[0].count) * 100 : 0}%` }} /></span>
          <b>{s.count}</b>
          <small className="muted">{i > 0 ? pct(s.count, steps[i - 1].count) : ''}</small>
        </li>
      ))}
    </ol>
  )
}

/** /admin > Site: who visits, where they come from, and how many sign up or book. */
export function AdminSite({ onOpen }: { onOpen: (salonId: string) => void }) {
  const [days, setDays] = useState(30)
  const [s, setS] = useState<SiteStats | null>()
  const [funnel, setFunnel] = useState<FunnelStats | null>(null)
  // The funnel of one kind of business (migration 0038); '' = all.
  const [sector, setSector] = useState('')
  const [heard, setHeard] = useState<{ heard_from: string; salons: number; paying: number }[]>([])
  useEffect(() => { supabase.rpc('admin_heard_from').then(({ data }) => setHeard((data ?? []) as typeof heard)) }, [])
  useEffect(() => {
    setS(undefined)
    supabase.rpc('admin_site_stats', { p_days: days }).then(({ data, error }) => setS(error ? null : data as SiteStats))
    // Detailed funnel (migration 0037). Before it runs, the simpler funnel below stays.
    // Per sector needs migration 0038; before it, the call without a sector still works.
    const args = sector ? { p_days: days, p_sector: sector } : { p_days: days }
    supabase.rpc('admin_funnel', args).then(({ data, error }) => setFunnel(error ? null : data as FunnelStats))
  }, [days, sector])

  const chips = (
    <div className="chips">
      {[7, 30, 90].map(d => <button key={d} className={`chip${d === days ? ' on' : ''}`} onClick={() => setDays(d)}>{d} dias</button>)}
    </div>
  )
  if (s === undefined) return <>{chips}<p className="muted">A carregar…</p></>
  if (s === null) return <>{chips}<p className="card warn small">Precisa da migração 0027 (supabase/migrations/0027_admin_site_ops.sql).</p></>

  const f = siteFunnels(s)
  const t = (k: string) => Number(s.totals[k] ?? 0)
  const devices = Object.values(s.devices).reduce((a, b) => a + Number(b), 0)
  const empty = Object.keys(s.totals).length === 0
  return (
    <>
      {chips}
      {empty && <p className="card soft small">Ainda sem visitas registadas. A contagem começa quando esta versão estiver no ar: cada visita ao site e às páginas dos salões passa a aparecer aqui, sem cookies e sem dados pessoais.</p>}
      <div className="stats kpis">
        <div className="stat"><b>{s.visitors.site ?? 0}</b><span>Visitantes do site</span></div>
        <div className="stat"><b>{t('registo:conta_criada')}</b><span>Contas criadas</span></div>
        <div className="stat"><b>{t('registo:salao_criado')}</b><span>Salões criados</span></div>
        <div className="stat"><b>{s.visitors.salao ?? 0}</b><span>Visitantes nas páginas dos salões</span></div>
        <div className="stat"><b>{t('salao:marcacao_feita')}</b><span>Marcações online</span></div>
        <div className="stat"><b>{t('salao:whatsapp')}</b><span>Cliques no WhatsApp</span></div>
        <div className="stat"><b>{t('painel:instalar')}</b><span>Apps instaladas</span></div>
        <div className="stat"><b>{devices ? pct(Number(s.devices.telemovel ?? 0), devices) : '—'}</b><span>Visitantes no telemóvel</span></div>
      </div>

      {funnel ? (() => {
        const ff = funnelSteps(funnel)
        const ctas = Object.entries(funnel.cta).sort((a, b) => Number(b[1]) - Number(a[1]))
        const rows = sectorRows(funnel)
        return <>
          {funnel.sectors && (
            <section className="card">
              <h2>Por tipo de negócio</h2>
              {rows.length === 0 ? <p className="muted">Ainda ninguém escolheu um tipo de negócio neste período.</p> : (
                <table className="money-table">
                  <thead><tr><th>Negócio</th><th className="num">Visitas</th><th className="num">Escolheram</th><th className="num">Experimentar</th><th className="num">Contas</th><th className="num">No ar</th></tr></thead>
                  <tbody>{rows.map(r => (
                    <tr key={r.id}><td>{industryById(r.id)?.name ?? r.id}</td><td className="num">{r.visita}</td><td className="num">{r.escolheu}</td><td className="num">{r.cta}</td><td className="num">{r.conta_criada}</td><td className="num">{r.no_ar}</td></tr>
                  ))}</tbody>
                </table>
              )}
              <p className="muted small">"Escolheram" é quem tocou no cartão do negócio na página inicial. Cada linha conta visitantes únicos por dia. Escolha um negócio em baixo para ver o funil só dele.</p>
            </section>
          )}
          <section className="card">
            <h2>Do site ao salão no ar{funnel.sector ? ` · ${industryById(funnel.sector)?.name ?? funnel.sector}` : ''}</h2>
            {funnel.sectors && (
              <label className="small">Ver o funil de
                <select value={sector} onChange={e => setSector(e.target.value)}>
                  <option value="">Todos os negócios</option>
                  {INDUSTRIES.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </label>
            )}
            <Funnel steps={ff.signup} />
            <p className="muted small">Visitantes únicos por dia em cada passo. A percentagem compara com o passo anterior: onde cai mais é onde vale a pena mexer.</p>
          </section>
          <section className="card">
            <h2>Assistente do salão</h2>
            <Funnel steps={ff.wizard} />
            <p className="muted small">Quantos acabaram cada passo do registo do salão (nome e link, serviços, equipa e horário, sinal e termos). Uma conta que pára a meio vale um contacto.</p>
          </section>
          <section className="card">
            <h2>Botões que levam ao registo</h2>
            {ctas.length === 0 ? <p className="muted">Ainda sem cliques neste período.</p> : (
              <table className="money-table"><tbody>
                {ctas.map(([k, n]) => <tr key={k}><td>{CTA_LABEL[k] ?? k}</td><td className="num">{n}</td></tr>)}
              </tbody></table>
            )}
            <p className="muted small">Mexeram na calculadora das faltas: <b>{funnel.calculator}</b></p>
          </section>
        </>
      })() : (
      <section className="card">
        <h2>Do site ao salão criado</h2>
        <Funnel steps={f.signup} />
        <p className="muted small">Visitantes únicos por dia na página inicial. Uma conta criada que não chega a "salão criado" ficou a meio do registo: vale um contacto.</p>
      </section>)}

      <section className="card">
        <h2>Visitantes por dia</h2>
        <h3>Site</h3>
        <Bars daily data={s.daily.map(d => ({ x: d.day, y: Number(d.site) }))} label={`Visitantes do site por dia, últimos ${s.days} dias`} />
        <h3>Páginas dos salões</h3>
        <Bars daily data={s.daily.map(d => ({ x: d.day, y: Number(d.salao) }))} label={`Visitantes das páginas dos salões por dia, últimos ${s.days} dias`} />
      </section>

      <section className="card">
        <h2>De onde vêm</h2>
        {s.sources.length === 0 && <p className="muted">Sem visitas neste período.</p>}
        {s.sources.length > 0 && (
          <table className="money-table">
            <thead><tr><th>Origem</th><th>Visitas</th><th>Contas</th><th>Marcações</th></tr></thead>
            <tbody>
              {s.sources.map(r => (
                <tr key={`${r.source}-${r.campaign}`}>
                  <td>{SOURCE_LABEL[r.source] ?? r.source}{r.campaign && r.source !== 'cartaz' && <small className="muted"> · campanha</small>}</td>
                  <td>{r.visits}</td><td>{r.accounts}</td><td>{r.bookings}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted small">Para saber o que resulta, junte <code>?src=</code> aos links que partilha: por exemplo <code>/?src=instagram</code> na bio, <code>/?src=folheto</code> num folheto. O QR do cartaz de cada salão já leva <code>?src=cartaz</code>.</p>
      </section>

      {heard.length > 0 && (
        <section className="card">
          <h2>Como os salões conheceram a CorteCerto</h2>
          <table className="money-table">
            <thead><tr><th>Resposta no registo</th><th>Salões</th><th>A pagar</th></tr></thead>
            <tbody>{heard.map(h => <tr key={h.heard_from}><td>{HEARD_LABEL[h.heard_from] ?? h.heard_from}</td><td>{h.salons}</td><td>{h.paying}</td></tr>)}</tbody>
          </table>
          <p className="muted small">Perguntado no fim do registo, desde a migração 0028. Os salões de demonstração não contam.</p>
        </section>
      )}

      <section className="card">
        <h2>Das visitas às marcações</h2>
        <Funnel steps={f.booking} />
        {s.salons.length > 0 && (
          <table className="money-table">
            <thead><tr><th>Salão</th><th>Visitas</th><th>Começaram</th><th>Marcaram</th><th>WhatsApp</th></tr></thead>
            <tbody>
              {s.salons.map(r => (
                <tr key={r.id}>
                  <td><button className="link" style={{ marginTop: 0 }} onClick={() => onOpen(r.id)}>{r.name}</button></td>
                  <td>{r.visits}</td><td>{r.started}</td><td>{r.booked} <small className="muted">{pct(r.booked, r.visits)}</small></td><td>{r.whatsapp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted small">Muitas visitas e poucas marcações num salão costuma querer dizer poucos horários livres, preços em falta ou um serviço difícil de encontrar.</p>
      </section>
    </>
  )
}
