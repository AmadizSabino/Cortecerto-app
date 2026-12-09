import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { COMPANY_DETAILS, LEGAL_DOCS } from '../lib/legal'
import { demoLink, PLAN } from '../lib/plan'
import { INDUSTRIES, signupFor } from '../lib/industries'
import { euros } from '../lib/supabase'
import { track } from '../lib/track'
import { FOUNDER } from '../lib/landingContent'
import { COMPETITORS, SITE_PAGES, type SitePage as Page } from '../lib/sitePages'
import Icon from '../components/Icon'
import AskFounder from '../components/AskFounder'
import './landing/landing.css'

const Check = () => <span className="lp-tick"><Icon name="check" size={14} /></span>

/** The public site's feature, price and "who we are" pages (lib/sitePages.ts), in the landing page's look. */
export default function SitePage({ page }: { page: Page }) {
  const trial = `Experimentar ${PLAN.trialDays} dias grátis`
  const signup = signupFor()
  useEffect(() => { document.title = page.meta.title; track('visita', { page: 'site', key: `site-${page.id}` }) }, [page])
  return (
    <div className="lp">
      <header className="lp-nav-wrap">
        <div className="lp-nav">
          <Link to="/" className="lp-brand"><img src="/icon.svg" alt="" width={30} height={30} />CorteCerto</Link>
          <nav className="lp-nav-links" aria-label="Páginas">
            <Link to="/marcacoes-online">Funcionalidades</Link>
            <Link to="/preco">Preço</Link>
            <Link to="/quem-somos">Quem somos</Link>
          </nav>
          <div className="lp-nav-actions">
            <Link to="/painel" className="lp-login">Entrar</Link>
            <Link to={signup} className="lp-cta sm lp-nav-cta" onClick={() => track('cta', { page: 'site', detail: `menu-${page.id}` })}>Começar grátis</Link>
          </div>
        </div>
      </header>

      <section className="lp-section">
        <div className="lp-head">
          <p className="lp-kicker">{page.kicker}</p>
          <h1 style={{ fontSize: 'clamp(2rem, 6vw, 3.2rem)', lineHeight: 1.08, margin: '8px 0 14px' }}>{page.h1}</h1>
          <p className="lp-sub" style={{ maxWidth: 680 }}>{page.lead}</p>
          <div className="lp-cta-row" style={{ marginTop: 22 }}>
            <Link to={signup} className="lp-cta lg" onClick={() => track('cta', { page: 'site', detail: `hero-${page.id}` })}>{trial}</Link>
            <a href={demoLink()} target="_blank" rel="noreferrer" className="lp-ghost" onClick={() => track('cta', { page: 'site', detail: `demo-${page.id}` })}>Fazer uma marcação de teste ›</a>
          </div>
          <p className="lp-small" style={{ marginTop: 10 }}>Sem cartão · Sem comissões · {euros(PLAN.priceCents)} + IVA por mês para toda a equipa</p>
        </div>
      </section>

      {page.id === 'quem-somos' && (
        <section className="lp-section">
          <figure className="lp-promise" style={{ margin: 0 }}>
            <blockquote>“{FOUNDER.quote}”</blockquote>
            <ul>{FOUNDER.promises.map(p => <li key={p}><Check />{p}</li>)}</ul>
            <figcaption><span className="lp-av lg">{FOUNDER.initials}</span><span><b>{FOUNDER.name}</b><small>{FOUNDER.role}</small></span></figcaption>
          </figure>
        </section>
      )}

      {page.blocks.map(b => (
        <section key={b.title} className="lp-section">
          <div className="lp-head"><h2>{b.title}</h2></div>
          {b.text?.map(t => <p key={t} className="lp-sub" style={{ maxWidth: 720 }}>{t}</p>)}
          {b.steps && <ol style={{ maxWidth: 720, paddingLeft: 22, lineHeight: 1.6 }}>{b.steps.map(s => <li key={s} style={{ marginBottom: 8 }}>{s}</li>)}</ol>}
          {b.points && <ul className="lp-points" style={{ maxWidth: 720 }}>{b.points.map(p => <li key={p}><Check />{p}</li>)}</ul>}
        </section>
      ))}

      {page.id === 'preco' && (
        <section className="lp-section">
          <div className="lp-head"><h2>Compare com as plataformas mais conhecidas</h2>
            <p className="lp-sub">Com base nas páginas de preços de cada plataforma, consultadas em dezembro de 2026. Os preços e as condições podem mudar: confirme sempre na página de cada uma.</p></div>
          <div className="lp-compare" style={{ overflowX: 'auto' }}>
            <table>
              <thead><tr><th></th><th>O preço sobe com a equipa?</th><th>Comissão sobre clientes</th><th>Lembretes</th></tr></thead>
              <tbody>
                <tr><th>CorteCerto</th><td>Não: um preço por salão</td><td>Nunca</td><td>Do WhatsApp do salão, sem custo</td></tr>
                {COMPETITORS.map(c => <tr key={c.name}><th><a href={c.source} target="_blank" rel="noreferrer">{c.name}</a></th><td>{c.perPerson}</td><td>{c.commission}</td><td>{c.reminders}</td></tr>)}
              </tbody>
            </table>
          </div>
          <p className="lp-small">O que essas plataformas têm e a CorteCerto não: um marketplace que mostra o salão a clientes novos, que é o que a comissão paga. A CorteCerto enche a agenda com os seus clientes e com o seu Instagram, e os clientes ficam seus.</p>
        </section>
      )}

      <section className="lp-section">
        <div className="lp-head"><h2>Perguntas</h2></div>
        <div className="lp-faq">{page.faq.map(([q, a]) => <details key={q} open><summary>{q}</summary><p>{a}</p></details>)}</div>
        <p><AskFounder page="site" where={page.id} /></p>
      </section>

      <section className="lp-section">
        <div className="lp-head"><h2>Veja também</h2></div>
        <ul className="lp-points">
          {SITE_PAGES.filter(p => p.id !== page.id).map(p => <li key={p.id}><Check /><Link to={`/${p.id}`}>{p.label}</Link></li>)}
          <li><Check /><Link to="/">Página inicial</Link></li>
        </ul>
        <div className="lp-head" style={{ marginTop: 28 }}><h2>Para o seu tipo de negócio</h2></div>
        <ul className="lp-points">
          {INDUSTRIES.map(i => <li key={i.id}><Check /><Link to={`/${i.id}`}>{i.name}</Link></li>)}
        </ul>
      </section>

      <section className="lp-final">
        <h2>{page.final}</h2>
        <p>Crie o seu espaço em 15 minutos e partilhe o link ainda hoje.</p>
        <div className="lp-cta-row center">
          <Link to={signup} className="lp-cta lg light" onClick={() => track('cta', { page: 'site', detail: `final-${page.id}` })}>{trial}</Link>
          <Link to="/#demonstracao" className="lp-ghost light">Pedir demonstração</Link>
        </div>
      </section>

      <footer className="lp-foot">
        <div>
          <span className="lp-brand"><img src="/icon.svg" alt="" width={24} height={24} />CorteCerto</span>
          <small>{COMPANY_DETAILS.name} · NIPC {COMPANY_DETAILS.nipc} · {COMPANY_DETAILS.city}, Portugal</small>
        </div>
        <nav>{SITE_PAGES.map(p => <Link key={p.id} to={`/${p.id}`}>{p.label}</Link>)}<Link to="/app">Instalar a app</Link>{LEGAL_DOCS.map(d => <Link key={d.id} to={d.path}>{d.title}</Link>)}</nav>
      </footer>
    </div>
  )
}
