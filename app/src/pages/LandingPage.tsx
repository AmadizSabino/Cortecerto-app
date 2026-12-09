import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { euros, supabase } from '../lib/supabase'
import { COMPANY_DETAILS, LEGAL_DOCS } from '../lib/legal'
import { DEMO_SALONS, demoLink, PLAN } from '../lib/plan'
import { READ_ONLY_DAYS } from '../lib/billing'
import { emptyHoursCost, noShowCost, parseNumber } from '../lib/landing'
import { track } from '../lib/track'
import { FOUNDER, FOUNDERS, TESTIMONIALS } from '../lib/landingContent'
import { SITE_PAGES } from '../lib/sitePages'
import { INDUSTRIES, industryById, industryPath, saveSector, savedSector, signupFor, type Industry, type IndustryId, type Palette } from '../lib/industries'
import Icon, { WhatsAppIcon } from '../components/Icon'
import AskFounder from '../components/AskFounder'
import { MockAssistant, MockChat, Shot } from './landing/Mockups'
import ReminderDemo from './landing/ReminderDemo'
import PostDemo from './landing/PostDemo'
import WeekStory from './landing/WeekStory'
import { useCountUp, useReducedMotion } from './landing/motion'
import './landing/landing.css'

/** The sector's colours on the page: the landing CSS reads these variables (landing.css). */
function paletteStyle(p: Palette): React.CSSProperties {
  return { '--rust': p.accent, '--rust-dark': p.accentDark, '--rust-soft': p.soft, '--paper': p.paper, '--paper-2': p.paper2, '--line': p.line } as React.CSSProperties
}

/** The hero's "Nova marcação" card on the home page: one example per kind of business, in turn. */
const HOME_BOOKINGS = INDUSTRIES.filter(i => i.id !== 'varios-servicos').map(i => i.booking)

/** Before/after examples in the AI section: [file key, style as picked in the app]. Fictional people; the "after" is real app output (scripts in PR). */
const BEFORE_AFTER: [string, string][] = [['barba', 'Barba curta desenhada'], ['fade', 'Mid fade'], ['bob', 'Long bob']]


const TRUST: string[] = ['Sem cartão', 'Sem fidelização', 'Pronto em 15 minutos', 'Dados guardados na UE']

const STEPS: [string, string, string][] = [
  ['settings', 'Crie o seu espaço em 15 minutos', 'Serviços, preços, horários e a equipa. Se preferir, fazemos isso consigo.'],
  ['qr', 'Partilhe o seu link', 'Na bio do Instagram, no Google e no poster com QR que imprime para o balcão.'],
  ['calendar', 'Os clientes marcam sozinhos', 'A qualquer hora, sem ligar. Tudo aparece no ecrã Hoje, no seu telemóvel.'],
]

type Tour = { kicker: string; title: string; text: string; points: string[]; mock: React.ReactNode; demo?: true }
const TOUR: Tour[] = [
  {
    kicker: 'Para os seus clientes', title: 'Uma página de marcação com o nome e as cores do salão',
    text: 'O cliente escolhe o serviço, o profissional e a hora livre. Não instala nada e não precisa de conta.',
    points: ['Marcações às 23h, com o salão fechado e o telefone calado', 'Preços e duração de cada serviço à vista', 'Sinal por MB Way, direto para o salão, quando quiser pedir'],
    mock: <Shot src="marcacao-2" label="Página de marcação real de um salão, com os serviços e preços" />,
    demo: true,
  },
  {
    kicker: 'O seu dia', title: 'O dia inteiro num ecrã, no bolso',
    text: 'Abra o ecrã Hoje entre dois clientes: quem vem, a que horas, o que vai fazer e quanto vai faturar.',
    points: ['Confirmar, concluir e registar faltas com um toque', 'Marcações de telefone ou ao balcão em segundos', 'Horário, pausas e folgas de cada profissional'],
    mock: <Shot src="hoje" label="Ecrã Hoje da app: marcações do dia, lembretes e assistente" />,
  },
  {
    kicker: 'Menos faltas', title: 'Os lembretes de amanhã em dois minutos',
    text: 'Toque em cada cliente e o seu WhatsApp abre com a mensagem já escrita. É só carregar em enviar. Sai do seu número, por isso o cliente sabe quem é e responde.',
    points: ['Sem custo por mensagem: usa o WhatsApp do salão', 'O cliente muda a hora sozinho pelo link da mensagem', 'A vaga que fica livre pode ser oferecida a outro cliente'],
    mock: <Shot src="lembretes" label="Ecrã Lembretes da app: um toque por cliente" />,
  },
  {
    kicker: 'Clientes que voltam', title: 'Lembra-se de cada cliente, mesmo dos que vêm uma vez por mês',
    text: 'Cada marcação fica na ficha do cliente. Antes de começar, já sabe do que ele gosta.',
    points: ['Histórico de visitas e notas de cada serviço', 'Aniversários da semana e quem não vem há mais de 45 dias', 'Próxima visita sugerida ao fechar o serviço'],
    mock: <Shot src="cliente" label="Ficha de um cliente na app: visitas, notas e aniversário" />,
  },
]

const FEATURES: [string, string, string][] = [
  ['calendar', 'Página de marcação', 'Com o seu nome, cores e logótipo. Um link para a bio e o Google.'],
  ['bell', 'Lembretes por WhatsApp', 'Um toque por cliente, a partir do WhatsApp do salão.'],
  ['queue', 'Fila de espera', 'Quem entra sem marcação lê o QR e vê a sua vez.'],
  ['users', 'Ficha de cada cliente', 'Visitas, notas, aniversários e quem deixou de vir.'],
  ['euro', 'Sinal por MB Way', 'O dinheiro vai direto para o salão. Nunca passa por nós.'],
  ['week', 'Equipa e horários', 'Agenda de cada profissional, folgas, férias e preços próprios.'],
  ['chart', 'Números do mês', 'Faturado, valor médio, faltas e clientes novos.'],
  ['print', 'Poster com QR', 'Pronto a imprimir para o balcão e a montra.'],
  ['crown', 'Clube de clientes', 'Mensalidade com benefícios: receita certa todos os meses.'],
  ['gift', 'Pacotes e vales-presente', 'Combos, packs de sessões e vales para oferecer, com código e saldo.'],
  ['download', 'Os dados são seus', 'Exporte clientes e marcações para Excel quando quiser.'],
  ['shield', 'Seguro e legal', 'RGPD, servidores na União Europeia e acesso por conta.'],
]

/** "Um só sítio": what the salon stops juggling. Every line exists in the app today. */
const SWAP: [string, string][] = [
  ['Agenda de papel', 'Agenda e página de marcação'],
  ['Mensagens escritas à mão', 'Lembretes prontos, um toque cada'],
  ['Canva e falta de ideias', 'Posts e legendas feitos com IA'],
  ['Cartões de carimbos', 'Clube, packs e promoções com link'],
  ['Fila à porta', 'Fila de espera no telemóvel'],
  ['Folhas de Excel', 'Estatísticas e comissões da equipa'],
]

/** Tools the salon already uses, and how CorteCerto works with each. Only what is built. */
const WORKS: [string, string, string][] = [
  ['whatsapp', 'WhatsApp', 'Lembretes, confirmações e propostas saem do WhatsApp do salão, com a mensagem já escrita.'],
  ['image', 'Instagram e Facebook', 'Link de marcação na bio e posts prontos a publicar num toque, também no Estado do WhatsApp.'],
  ['euro', 'MB Way', 'Sinais, packs e mensalidades do Clube pagos diretamente para o MB Way do salão.'],
  ['star', 'Google', 'Link de marcação no perfil do Google e respostas às avaliações escritas pela IA.'],
  ['download', 'Contabilidade', 'Marcações com valores exportadas para Excel. A fatura ao cliente continua no seu programa certificado.'],
]

/** Announced but not built yet (Francisco chose to show them as "Em breve", 2026-11-24). Remove the badge when they ship. */
const SOON: [string, string, string][] = [
  ['card', 'Ligação ao seu programa de faturação', 'A marcação concluída passa para o seu programa de faturação certificado. Será um extra opcional.'],
  ['phone', 'Assistente de WhatsApp', 'Responde aos clientes a qualquer hora e marca, muda ou cancela na agenda real.'],
]

const AI_MORE: [string, string, string][] = [
  ['camera', 'Experimente antes de marcar', 'Na sua página, o cliente tira uma selfie e vê o estilo antes de escolher.'],
  ['scissors', 'Sugestões de corte', 'Ideias do seu catálogo para o cliente, com base no que procura.'],
  ['image', 'Notas a partir de uma foto', 'O cliente mostra a referência e a IA escreve as notas técnicas.'],
  ['star', 'Respostas a avaliações', 'Cole uma avaliação do Google e receba a resposta no tom do salão.'],
  ['chart', 'Relatório semanal', 'Três números, o que correu bem e uma ação para a semana.'],
  ['tag', 'Sugestões de preço', 'Intervalos indicativos para os seus serviços. O preço é sempre seu.'],
]

/** The questions that decide a sign-up come first; the first FAQ_OPEN are open. */
export const FAQ: [string, string][] = [
  ['E se não me trouxer marcações?', `Se no primeiro mês pago a sua página não receber pelo menos ${PLAN.guaranteeOnline} marcações online feitas pelos clientes (sem contar marcações de teste nem as que o salão regista), o segundo mês é grátis. Basta pedir por WhatsApp ou email no fim desse mês: confirmamos na agenda e acrescentamos 30 dias à assinatura.`],
  ['As mensagens de WhatsApp têm custo?', 'Não. As mensagens saem do WhatsApp do próprio salão, como se as escrevesse à mão. A CorteCerto não cobra nada por mensagem.'],
  ['Tenho de dar o cartão para experimentar?', `Não. Cria o salão só com o email. Ao fim dos ${PLAN.trialDays} dias decide se continua: nada é cobrado sozinho.`],
  ['Os meus clientes precisam de instalar alguma coisa?', 'Não. Marcam numa página web, a partir do link ou do QR, sem criar conta. Só o salão pode, se quiser, instalar a CorteCerto no telemóvel como uma app.'],
  ['E se eu quiser cancelar?', 'Cancela quando quiser, sem fidelização e sem multas. Antes disso descarrega os seus clientes e marcações em Excel. Ficam seus.'],
  ['A CorteCerto passa faturas aos meus clientes?', 'Não. Continue a usar o seu programa de faturação certificado. Hoje a CorteCerto exporta as marcações com valores para Excel; em breve vai poder ligá-la ao seu programa de faturação, como extra opcional.'],
  ['Os lembretes são enviados automaticamente?', 'Não, e é de propósito. A CorteCerto prepara a lista de amanhã e escreve cada mensagem. Toca em cada cliente, o WhatsApp do salão abre com o texto pronto e carrega em enviar. Para um dia normal são cerca de dois minutos, e o cliente recebe a mensagem do número que já conhece.'],
  ['Quanto custa depois dos 30 dias?', `${euros(PLAN.priceCents)} + IVA por mês, com tudo incluído: sem limites de marcações, clientes ou profissionais. Recebe a fatura todos os meses no painel e paga por MB Way ou transferência.`],
  ['Tenho mais do que um salão. Preciso de outra conta?', `Não. Na mesma conta acrescenta os outros salões, cada um com o seu link, agenda, equipa e clientes, e muda de um para o outro no painel. Cada salão extra custa ${euros(PLAN.extraPriceCents)} + IVA por mês, também com ${PLAN.trialDays} dias grátis.`],
  ['Preciso de computador?', 'Não. Tudo funciona no telemóvel, no tablet ou no computador do salão, ao mesmo tempo.'],
  ['Onde ficam os dados dos clientes?', 'Na União Europeia: a base de dados fica num centro de dados em Frankfurt, na Alemanha. Os dados são do salão. Pode exportá-los para Excel ou apagar os de um cliente que o peça, a qualquer momento. Cumprimos o RGPD e assinamos consigo o acordo de tratamento de dados.'],
  ['Já tenho clientes num caderno ou noutro programa.', 'Não precisa de passar tudo de uma vez. Cada cliente que marca online entra sozinho na lista, e os de telefone ou balcão adiciona em segundos. Ao fim de umas semanas tem os clientes habituais todos na app.'],
  ['A IA publica nas minhas redes sozinha?', 'Não. A IA dá as ideias, escreve a legenda e a app faz a imagem com o seu logótipo e as suas fotos. Revê e publica com um toque no Instagram, no Facebook ou no Estado do WhatsApp.'],
  ['A IA vê os dados dos meus clientes?', 'Só o necessário para responder a uma pergunta sua. Os telemóveis e emails nunca são enviados, os nomes são trocados por códigos antes de saírem da CorteCerto e as fotos não são guardadas. Os fornecedores de IA não usam estes dados para treinar modelos.'],
  ['A IA tem custo extra?', 'Não. As ferramentas de IA estão incluídas no preço, com um limite mensal por ferramenta que chega para o dia a dia de um salão.'],
  ['E se tiver uma dúvida?', 'Cada ecrã tem um "?" com a explicação passo a passo. E pode falar connosco por email ou pedir uma demonstração.'],
]
const FAQ_OPEN = 3

const WITH_VAT = Math.round(PLAN.priceCents * (1 + PLAN.vatRate))

/**
 * "Quanto lhe custam as cadeiras vazias?": two tabs, empty hours and no-shows. Sliders in, the month's
 * loss out, counting up to the new value (still for visitors who turn motion off).
 */
function CostCalculator({ signup, start, place }: { signup: string; start: { perWeek: number; avg: number }; place?: string }) {
  const [tab, setTab] = useState<'vazias' | 'faltas'>('vazias')
  const [pros, setPros] = useState('2')
  const [empty, setEmpty] = useState('6')
  const [hour, setHour] = useState(String(Math.max(10, start.avg + 5)))
  const [perWeek, setPerWeek] = useState(String(start.perWeek))
  const [avg, setAvg] = useState(String(start.avg))
  const reduce = useReducedMotion()
  const usedRef = useRef(false)
  const used = () => { if (!usedRef.current) { usedRef.current = true; track('calculadora', { page: 'site', key: 'calculadora' }) } }
  const e = emptyHoursCost(parseNumber(pros), parseNumber(empty), Math.round(parseNumber(hour) * 100), WITH_VAT)
  const n = noShowCost(parseNumber(perWeek), Math.round(parseNumber(avg) * 100), WITH_VAT)
  const lost = tab === 'vazias' ? e.lostCents : n.lostCents
  const back = tab === 'vazias' ? e.wonCents : n.savedCents
  const paysFor = tab === 'vazias' ? e.paysFor : n.paysFor
  const shown = useCountUp(lost, reduce)
  const slider = (label: string, value: string, set: (v: string) => void, min: number, max: number, unit = '') => (
    <label className="lp-slider"><span className="lp-slider-top">{label}<output>{value}{unit}</output></span>
      <input type="range" min={min} max={max} step={1} value={value} onChange={ev => { set(ev.target.value); used() }} /></label>
  )
  const pays = paysFor >= 2 ? `, ${Math.floor(paysFor)} vezes o que custa a CorteCerto (${euros(WITH_VAT)} com IVA).` : paysFor >= 1 ? `, mais do que o que custa a CorteCerto (${euros(WITH_VAT)} com IVA).` : '.'
  return (
    <>
      <div className="lp-calc-tabs" role="tablist" aria-label="O que calcular">
        <button type="button" role="tab" aria-selected={tab === 'vazias'} className={tab === 'vazias' ? 'sel' : ''} onClick={() => setTab('vazias')}>Horas vazias</button>
        <button type="button" role="tab" aria-selected={tab === 'faltas'} className={tab === 'faltas' ? 'sel' : ''} onClick={() => setTab('faltas')}>Faltas</button>
      </div>
      <div className="lp-calc">
        <div className="lp-calc-inputs">
          {tab === 'vazias' ? <>
            {slider('Profissionais', pros, setPros, 1, 8)}
            {slider(place ? `Horas com a ${place} vazia, por semana e por profissional` : 'Horas vazias por semana, por profissional', empty, setEmpty, 0, 20, ' h')}
            {slider('Quanto rende uma hora de trabalho', hour, setHour, 10, 80, ' €')}
          </> : <>
            {slider('Faltas por semana', perWeek, setPerWeek, 0, 15)}
            {slider('Preço médio de um serviço', avg, setAvg, 5, 80, ' €')}
          </>}
          <p className="lp-small-print">Arraste para os números do seu negócio. Fica só no seu ecrã, não guardamos nada.</p>
        </div>
        <div className="lp-calc-out" aria-live="polite">
          <p>{tab === 'vazias' ? 'Por mês, as horas vazias valem cerca de' : 'Por mês, as faltas custam-lhe cerca de'}</p>
          <p className="lp-calc-big huge">{euros(Math.round(shown))}</p>
          <p className="lp-calc-year">ou {euros(lost * 12)} por ano.</p>
          <p>{tab === 'vazias'
            ? <>Se as promoções para as horas calmas encherem uma em cada quatro, recupera <strong>{euros(back)}</strong> por mês{pays}</>
            : <>Se os lembretes e a troca de horário evitarem metade, recupera <strong>{euros(back)}</strong> por mês{pays}</>}</p>
          <Link to={signup} className="lp-cta" onClick={() => track('cta', { page: 'site', detail: tab === 'vazias' ? 'calculadora-vazias' : 'calculadora' })}>{tab === 'vazias' ? 'Quero encher essas horas' : 'Quero recuperar este dinheiro'}</Link>
        </div>
      </div>
    </>
  )
}

/** "Prefere que lhe mostremos?": a demo request that lands in /admin > Contactos. */
function DemoRequest() {
  const [f, setF] = useState({ salon: '', name: '', phone: '', city: '', website: '' })
  const [state, setState] = useState<{ ok: boolean; text: string } | 'a_enviar'>()
  async function send(e: React.FormEvent) {
    e.preventDefault()
    setState('a_enviar')
    const res = await fetch('/api/demo-request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }).catch(() => null)
    const out = await res?.json().catch(() => null) as { ok?: boolean; message?: string } | null
    setState(out?.ok ? { ok: true, text: 'Obrigado! Ligamos-lhe ou enviamos mensagem nas próximas 24 horas úteis para combinar.' }
      : { ok: false, text: out?.message ?? 'Não foi possível enviar. Tente daqui a pouco.' })
  }
  if (state && state !== 'a_enviar' && state.ok) return <p className="lp-demo-done">{state.text}</p>
  const field = (k: keyof typeof f, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <label>{label}<input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} /></label>
  return (
    <form className="lp-demo" onSubmit={send}>
      {field('name', 'O seu nome', { maxLength: 120, autoComplete: 'name' })}
      {field('phone', 'Telemóvel ou WhatsApp', { required: true, inputMode: 'tel', autoComplete: 'tel', placeholder: '912 345 678' })}
      {field('salon', 'Salão e localidade', { required: true, maxLength: 120, placeholder: 'Ex.: Barbearia Central, Setúbal' })}
      <label className="lp-hp" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={e => setF({ ...f, website: e.target.value })} /></label>
      <button className="lp-cta" disabled={state === 'a_enviar'}>{state === 'a_enviar' ? 'A enviar…' : 'Pedir demonstração'}</button>
      {state && state !== 'a_enviar' && !state.ok && <p className="lp-demo-error">{state.text}</p>}
      <p className="lp-small-print">Usamos estes dados só para combinar a demonstração.</p>
    </form>
  )
}

/** The sign-up, repeated after the sections that make people want it, not only at the end. */
function CtaBand({ signup, trial, where }: { signup: string; trial: string; where: string }) {
  return (
    <div className="lp-band">
      <p><b>Comece hoje. Os primeiros {PLAN.trialDays} dias são por nossa conta.</b><span>Sem cartão. Fazemos a configuração consigo, se preferir.</span></p>
      <Link to={signup} className="lp-cta" onClick={() => track('cta', { page: 'site', detail: where })}>{trial}</Link>
    </div>
  )
}

const Check = () => <span className="lp-tick"><Icon name="check" size={14} /></span>

/** The four app screens as tabs: one screen high instead of four. */
function TourTabs({ sector }: { sector?: string }) {
  const [i, setI] = useState(0)
  const t = TOUR[i]
  return (
    <section className="lp-section lp-tour-tabs" id="app">
      <div className="lp-head center">
        <p className="lp-kicker">A app por dentro</p>
        <h2>Ecrãs reais, como os vai usar</h2>
      </div>
      <div className="lp-tabs" role="tablist" aria-label="Ecrãs da app">
        {TOUR.map((x, n) => <button key={x.kicker} type="button" role="tab" aria-selected={n === i} className={n === i ? 'sel' : ''} onClick={() => setI(n)}>{x.kicker}</button>)}
      </div>
      <div className="lp-tour" role="tabpanel">
        <div className="lp-tour-copy">
          <h3 className="lp-tour-title">{t.title}</h3>
          <p className="lp-sub">{t.text}</p>
          <ul className="lp-points">{t.points.map(p => <li key={p}><Check />{p}</li>)}</ul>
          {t.demo && <>
            <a className="lp-cta" href={demoLink(sector)} target="_blank" rel="noreferrer" onClick={() => track('cta', { page: 'site', detail: 'demo-marcacao' })}>Experimentar uma marcação de demonstração</a>
            <p className="lp-small-print">Salão de demonstração: pode ir até ao fim, nada fica marcado e ninguém é avisado.</p>
          </>}
        </div>
        <div className="lp-tour-art"><div className="lp-blob" aria-hidden="true" />{t.mock}</div>
      </div>
    </section>
  )
}

/** The three AI tools salons ask about first, as tabs. */
function AiTabs({ styles }: { styles: boolean }) {
  const [i, setI] = useState(0)
  const all: [string, React.ReactNode][] = [
    ['Antes e depois', (
        <article className="lp-ai-card lp-ai-wide">
          <div>
            <span className="lp-ai-tag">Antes e depois</span>
            <h3>Mostre o resultado antes de pegar na tesoura</h3>
            <p>Tire uma foto ao cliente, escolha o estilo e em cerca de 10 segundos vê o novo visual ao lado da foto original. Fades, barba, cor ou unhas. Menos dúvidas, clientes mais seguros, e serviços extra que se vendem sozinhos.</p>
          </div>
          <div className="lp-ba">
            <ul>{BEFORE_AFTER.map(([k, style]) => (
              <li key={k}>
                <figure><img src={`/landing/ia-${k}-antes.webp`} alt={`Antes: ${style}`} width={400} height={500} loading="lazy" decoding="async" /><figcaption>Antes</figcaption></figure>
                <figure><img src={`/landing/ia-${k}-depois.webp`} alt={`Depois: ${style}, imagem feita pela app`} width={400} height={500} loading="lazy" decoding="async" /><figcaption>Depois</figcaption></figure>
                <p>{style}</p>
              </li>
            ))}</ul>
            <p className="lp-ba-note">Pessoas fictícias, criadas por IA. Cada "depois" foi feito pela funcionalidade da app, a partir da foto "antes" e do estilo indicado.</p>
          </div>
        </article>
    )],
    ['Posts da semana', (
          <article className="lp-ai-card">
            <div>
              <span className="lp-ai-tag">Social Media Manager</span>
              <h3>Os posts da semana, feitos consigo</h3>
              <p>A IA vê as horas calmas da agenda e as datas que aí vêm, sugere a promoção certa e escreve a legenda. A app faz a imagem com o seu logótipo e as suas fotos.</p>
              <ul className="lp-points"><li><Check />Três ideias de posts por semana</li><li><Check />Cada promoção tem link próprio e conta as marcações que trouxe</li><li><Check />Revê e publica num toque</li></ul>
            </div>
            <figure className="lp-post">
              <div className="lp-post-head"><span className="mk-av sm">BB</span>barbaebeer</div>
              <img src="/landing/post.webp" alt="Imagem de promoção feita pela app para o Instagram" width={720} height={900} loading="lazy" />
              <figcaption><b>barbaebeer</b>Terça de manhã com calma e 20% em corte + barba. Marque pelo link na bio ✂️</figcaption>
            </figure>
          </article>
    )],
    ['Assistente', (
          <article className="lp-ai-card">
            <div>
              <span className="lp-ai-tag">Assistente do salão</span>
              <h3>Pergunte como perguntaria a um gerente</h3>
              <p>"Tenho buracos amanhã?", "Quem não vem há dois meses?", "Como correu a semana?". A resposta vem da sua agenda real, em segundos.</p>
              <ul className="lp-points"><li><Check />Horas livres por profissional</li><li><Check />Clientes que deixaram de vir</li><li><Check />Os valores em euros só aparecem ao dono</li></ul>
            </div>
            <MockAssistant />
          </article>
    )],
  ]
  // "Antes e depois" is for hair, beards, nails and brows: other sectors start on the posts.
  const tabs = styles ? all : all.slice(1)
  return <>
    <div className="lp-tabs" role="tablist" aria-label="Ferramentas de IA">
      {tabs.map(([label], n) => <button key={label} type="button" role="tab" aria-selected={n === i} className={n === i ? 'sel' : ''} onClick={() => setI(n)}>{label}</button>)}
    </div>
    <div role="tabpanel">{tabs[i][1]}</div>
  </>
}

/** Short chip names where the full one is long. */
const SHORT: Partial<Record<IndustryId, string>> = { sobrancelhas: 'Sobrancelhas', 'varios-servicos': 'Vários serviços' }

/**
 * The business-type bar under the menu, on every page: floating photo cards, one tap to the page of
 * that kind of business (Francisco, 2026-11-28: "more prominent and easy to select"). Phones scroll it sideways.
 */
function SectorBar({ current }: { current?: IndustryId }) {
  // Phones: the row scrolls sideways, so bring the current sector into view.
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const ul = list.current, sel = ul?.querySelector<HTMLElement>('.sel')
    if (ul && sel && ul.scrollWidth > ul.clientWidth) ul.scrollLeft = sel.parentElement!.offsetLeft - ul.offsetLeft - 16
  }, [current])
  return (
    <nav className={`lp-sbar${current ? ' on-sector' : ''}`} id="negocio" aria-label="Escolha o seu tipo de negócio">
      <p className="lp-sbar-q">{current ? 'Ver para outro negócio' : <>Que tipo de negócio tem? <b>Toque no seu.</b></>}</p>
      <ul ref={list}>
        {current && <li><Link to="/" className="lp-scard all" onClick={() => window.scrollTo(0, 0)}><span className="lp-scard-ico"><Icon name="menu" size={20} /></span>Todos</Link></li>}
        {INDUSTRIES.map((i, n) => (
          <li key={i.id} style={{ '--d': `${n * 0.35}s` } as React.CSSProperties}>
            <Link to={industryPath(i.id)} className={`lp-scard${i.id === current ? ' sel' : ''}`} aria-current={i.id === current ? 'page' : undefined}
              onClick={() => { saveSector(i.id); if (!current) track('setor', { page: 'site', detail: i.id }); window.scrollTo(0, 0) }}>
              <img src={`/setores/${i.id}-xs.webp`} alt="" width={240} height={180} decoding="async" />
              {SHORT[i.id] ?? i.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Sector pages: three pains in the owner's words, the hook, then the three things that matter most. */
function SectorPains({ ind }: { ind: Industry }) {
  return (
    <section className="lp-section lp-pains">
      <div className="lp-head center">
        <p className="lp-kicker">Conhece isto?</p>
        <h2>Se isto lhe soa familiar, a CorteCerto foi feita para si.</h2>
      </div>
      <ul className="lp-pain-list">{ind.pains.map(p => <li key={p}>“{p}”</li>)}</ul>
      <p className="lp-hook">{ind.hook}</p>
      <ul className="lp-features lp-sector-features">
        {ind.features.map(([i, t, d]) => <li key={t}><span className="lp-ico"><Icon name={i} size={22} /></span><h3>{t}</h3><p>{d}</p></li>)}
      </ul>
    </section>
  )
}

/**
 * Public site: the home page ("/", every kind of business) and one page per sector (/unhas, /spa, ...,
 * lib/industries.ts). Same layout, price and sign-up; the sector changes the words, photo, colours and demo.
 */
export default function LandingPage({ industry }: { industry?: IndustryId }) {
  const ind = industryById(industry)
  const signup = signupFor(ind?.id)
  const price = euros(PLAN.priceCents).replace(/,00(?=\s?€)/, '')
  const perDay = euros(Math.round(WITH_VAT / 30))
  // A salon that is signed in goes straight to its panel.
  const [signedIn, setSignedIn] = useState(false)
  // Phones: the bottom "Experimentar" bar shows once the hero's own button has scrolled away.
  const [pastHero, setPastHero] = useState(false)
  // Home page: a visitor who picked a sector before gets a way back to it; the hero card shows each sector in turn.
  const [remembered, setRemembered] = useState<Industry | undefined>()
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const el = document.getElementById('lp-hero-cta')
    if (!el || !('IntersectionObserver' in window)) { setPastHero(true); return }
    const io = new IntersectionObserver(([e]) => setPastHero(!e.isIntersecting && e.boundingClientRect.top < 0))
    io.observe(el)
    return () => io.disconnect()
  }, [signedIn, industry])
  useEffect(() => {
    if (ind) saveSector(ind.id)
    else setRemembered(industryById(savedSector()))
    supabase.auth.getSession().then(({ data }) => { setSignedIn(Boolean(data.session)); if (!data.session) track('visita', { page: 'site', key: `site-${industry ?? 'inicio'}` }) })
  }, [industry, ind])
  useEffect(() => {
    if (ind || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setTick(n => n + 1), 3200)
    return () => clearInterval(t)
  }, [ind])
  // Signed-in owners see the site too (typing the address should land here); the menu takes them to their panel.
  // The installed app opens on /painel (manifest start_url), so it is not affected.
  const trial = `Experimentar ${PLAN.trialDays} dias grátis`
  const booking = ind?.booking ?? HOME_BOOKINGS[tick % HOME_BOOKINGS.length]
  // Try-on and cut suggestions are for hair, beards, nails and brows.
  const aiMore = ind && !ind.styles ? AI_MORE.filter(([i]) => i !== 'camera' && i !== 'scissors') : AI_MORE
  return (
    <div className="lp" style={ind ? paletteStyle(ind.palette) : undefined}>
      <header className="lp-nav-wrap">
        <div className="lp-nav">
          <Link to="/" className="lp-brand"><img src="/icon.svg" alt="" width={30} height={30} />CorteCerto</Link>
          <nav className="lp-nav-links" aria-label="Secções">
            <Link to="/marcacoes-online">Funcionalidades</Link>
            <Link to="/preco">Preço</Link>
            <Link to="/quem-somos">Quem somos</Link>
            <a href="#perguntas">Perguntas</a>
          </nav>
          <div className="lp-nav-actions">
            <Link to="/painel" className="lp-login">{signedIn ? 'O meu painel' : 'Entrar'}</Link>
            <Link to={signup} className="lp-cta sm lp-nav-cta" onClick={() => track('cta', { page: 'site', detail: 'menu' })}>Começar grátis</Link>
          </div>
        </div>
      </header>

      <SectorBar current={ind?.id} />

      <section className="lp-hero">
        {/* Atmosphere photo (AI-generated). Home: public/landing/hero-salao.webp; sectors: public/setores/<id>.webp */}
        <div className="lp-photo" aria-hidden="true" style={ind ? { backgroundImage: `url(/setores/${ind.id}.webp)` } : undefined} />
        <div className="lp-hero-copy">
          <p className="lp-pill"><span className="lp-flag" aria-hidden="true" />{ind ? ind.pill : 'Feito em Portugal'} · {PLAN.trialDays} dias grátis</p>
          {ind
            ? <h1>{ind.title[0]} <span>{ind.title[1]}</span></h1>
            : <h1>A agenda que trabalha <span>enquanto cuida dos seus clientes.</span></h1>}
          <p className="lp-lead">{ind ? ind.lead : 'Marcações online a qualquer hora, lembretes do WhatsApp do seu negócio e menos faltas. Para barbearias, cabeleireiros, unhas, estética, depilação, massagens, spas e clínicas de quiropraxia, osteopatia e fisioterapia.'}</p>
          <div className="lp-cta-row">
            <Link to={signup} className="lp-cta lg" id="lp-hero-cta" onClick={() => track('cta', { page: 'site', detail: 'hero' })}>{trial}</Link>
            {!ind ? <a href="#negocio" className="lp-ghost">Escolher o meu negócio ›</a>
              // Sectors with their own demo salon offer a trial booking; the rest see the reminder demo.
              : DEMO_SALONS[ind.id] ? <a href={demoLink(ind.id)} target="_blank" rel="noreferrer" className="lp-ghost" onClick={() => track('cta', { page: 'site', detail: 'demo-marcacao' })}>Experimentar uma marcação ›</a>
              : <a href="#experimentar" className="lp-ghost">Ver como funciona ›</a>}
          </div>
          <p className="lp-remembered lp-try"><Link to="/experimentar" onClick={() => track('cta', { page: 'site', detail: 'experimentar' })}>📷 Ou veja já o seu salão: tire uma foto à tabela de preços ›</Link></p>
          {remembered && <p className="lp-remembered"><Link to={industryPath(remembered.id)}>Continuar em {remembered.name} ›</Link></p>}
          <ul className="lp-trust">{TRUST.map(t => <li key={t}><Check />{t}</li>)}</ul>
        </div>
        {/* The booking-page screenshot is a barbershop: other pages show the reminder over their own photo. */}
        <div className={`lp-hero-art${ind?.id === 'barbearias' ? '' : ' solo'}`}>
          {ind?.id === 'barbearias' && <Shot src="marcacao" label="Página de marcação de um salão na CorteCerto" />}
          <MockChat sample={ind?.sample ?? ['Salão Central', 'Marta', 'Corte e brushing']} />
          <p className="lp-float f1" aria-hidden="true"><span className="lp-dot" />Nova marcação · 23:47<small>{booking}</small></p>
          <p className="lp-float f2" aria-hidden="true"><WhatsAppIcon size={16} />Lembrete enviado<small>do seu WhatsApp</small></p>
        </div>
      </section>

      {ind && <SectorPains ind={ind} />}

      <section className="lp-section lp-demo-try" id="post">
        <div className="lp-head">
          <p className="lp-kicker">Experimente aqui · o seu gestor de redes sociais</p>
          <h2>O seu post da semana, feito em segundos.</h2>
          <p className="lp-sub">Escolha o dia que costuma estar mais calmo. A CorteCerto escreve a promoção, faz a imagem com a cara do seu negócio e deixa-a pronta a publicar.</p>
        </div>
        <PostDemo initial={ind?.demo} signup={signup} />
      </section>

      <CtaBand signup={signup} trial={trial} where="depois-post" />

      <section className="lp-section lp-demo-try" id="experimentar">
        <div className="lp-head">
          <p className="lp-kicker">Experimente aqui</p>
          <h2>O lembrete sai do seu WhatsApp. Por isso o cliente responde.</h2>
          <p className="lp-sub">Escolha o tipo de negócio, o serviço e a hora. É este o texto que a CorteCerto escreve para cada cliente, com o link para mudar de hora. O salão só toca em enviar.</p>
        </div>
        <ReminderDemo initial={ind?.demo} />
      </section>

      <section className="lp-section lp-week" id="semana">
        <div className="lp-head">
          <p className="lp-kicker">Uma semana com a CorteCerto</p>
          <h2>Enquanto trabalha, a agenda trabalha consigo.</h2>
        </div>
        <WeekStory sample={ind?.sample ?? ['Salão Central', 'Marta', 'Corte e brushing']} img={ind && ind.id !== 'varios-servicos' ? ind.id : 'cabeleireiros'} />
      </section>

      <CtaBand signup={signup} trial={trial} where="depois-semana" />

      <section className="lp-section lp-problem">
        <div className="lp-head">
          <p className="lp-kicker">A conta que ninguém faz</p>
          <h2>Quanto lhe custam {ind && ind.place !== 'lugar' ? `as ${ind.place}s vazias` : 'as horas vazias'}?</h2>
          <p className="lp-sub">Uma hora vazia não se recupera, seja por falta de marcações ou por um cliente que não aparece. Ponha os seus números e veja o que perde por mês.</p>
        </div>
        <CostCalculator key={ind?.id ?? 'inicio'} signup={signup} start={ind?.calc ?? { perWeek: 3, avg: 20 }} place={ind && ind.place !== 'lugar' ? ind.place : undefined} />
      </section>

      <section className="lp-section" id="como-funciona">
        <div className="lp-head center">
          <p className="lp-kicker">Como funciona</p>
          <h2>Pronto hoje, sem complicações</h2>
        </div>
        <ol className="lp-steps">
          {STEPS.map(([i, t, d], n) => (
            <li key={t}><span className="lp-step-ico"><Icon name={i} size={22} /><b>{n + 1}</b></span><h3>{t}</h3><p>{d}</p></li>
          ))}
        </ol>
      </section>

      <TourTabs sector={ind?.id} />

      <section className="lp-section lp-ai" id="ia">
        <div className="lp-head">
          <p className="lp-kicker"><Icon name="spark" size={16} />Inteligência artificial incluída</p>
          <h2>Um assistente que conhece o seu negócio</h2>
          <p className="lp-sub">Dez ferramentas de IA em português, incluídas no preço. Estas são as que mais se usam.</p>
        </div>
        <AiTabs key={ind?.id ?? 'inicio'} styles={ind?.styles ?? true} />
        <details className="lp-more">
          <summary>Ver as outras {aiMore.length} ferramentas de IA</summary>
          <ul className="lp-ai-more">
            {aiMore.map(([i, t, d]) => <li key={t}><span className="lp-ico"><Icon name={i} size={20} /></span><h3>{t}</h3><p>{d}</p></li>)}
          </ul>
        </details>
        <p className="lp-ai-privacy"><Icon name="shield" size={18} />Os telemóveis e emails dos clientes nunca vão para a IA, os nomes são trocados por códigos e as fotos não são guardadas. Os dados não são usados para treinar modelos.</p>
      </section>

      <section className="lp-section" id="tudo">
        <div className="lp-head center">
          <p className="lp-kicker">Uma só app</p>
          <h2>Tudo o que o seu negócio precisa, de ponta a ponta</h2>
          <p className="lp-sub">Da marcação ao post no Instagram, do lembrete às contas do mês. Uma app, um login, um preço.</p>
        </div>
        <div className="lp-all">
          <div className="lp-swap">
            <h3>Deixa de precisar de</h3>
            <ul>{SWAP.map(([a, b]) => <li key={a}><span className="from">{a}</span><span className="arrow" aria-hidden="true">→</span><span className="to">{b}</span></li>)}</ul>
          </div>
          <div>
            <h3 className="lp-works-title">E funciona com o que já usa</h3>
            <ul className="lp-works-chips">
              {WORKS.map(([i, t]) => <li key={t}><span className={`lp-ico ${i === 'whatsapp' ? 'wa-ico' : ''}`}>{i === 'whatsapp' ? <WhatsAppIcon size={18} /> : <Icon name={i} size={18} />}</span>{t}</li>)}
            </ul>
          </div>
        </div>
        <details className="lp-more">
          <summary>Ver todas as funções e o que vem a seguir</summary>
          <ul className="lp-features">
            {FEATURES.map(([i, t, d]) => <li key={t}><span className="lp-ico"><Icon name={i} size={22} /></span><h3>{t}</h3><p>{d}</p></li>)}
          </ul>
          <ul className="lp-works">
            {WORKS.map(([i, t, d]) => <li key={t}><span className={`lp-ico ${i === 'whatsapp' ? 'wa-ico' : ''}`}>{i === 'whatsapp' ? <WhatsAppIcon size={20} /> : <Icon name={i} size={20} />}</span><span><b>{t}</b><span>{d}</span></span></li>)}
            {SOON.map(([i, t, d]) => <li key={t} className="soon"><span className="lp-ico"><Icon name={i} size={20} /></span><span><b>{t} <em className="lp-soon">Em breve</em></b><span>{d}</span></span></li>)}
          </ul>
        </details>
      </section>

      {TESTIMONIALS.length > 0 && (
        <section className="lp-section">
          <div className="lp-head center"><p className="lp-kicker">Quem já usa</p><h2>O que dizem os salões</h2></div>
          <ul className="lp-quotes">
            {TESTIMONIALS.map(q => (
              <li key={q.name + q.salon}>
                <p className="lp-stars" aria-label="5 estrelas">★★★★★</p>
                <blockquote>“{q.quote}”</blockquote>
                <p className="lp-quote-by">{q.photo ? <img src={q.photo} alt="" width={40} height={40} /> : <span className="lp-av">{q.name.slice(0, 1)}</span>}<span><b>{q.name}</b><small>{q.salon}, {q.city}</small></span></p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="lp-section lp-founders" id="connosco">
        <div className="lp-founders-card">
          <p className="lp-badge"><Icon name="spark" size={16} />Feita em Portugal, com os salões</p>
          <h2>Ajude-nos a criar a melhor app de marcações para os salões portugueses</h2>
          <p className="lp-sub">A CorteCerto é de origem 100% portuguesa e cresce com o que os salões nos dizem. Experimente, diga-nos o que falta e veja a sua ideia chegar à app.</p>
          <ul className="lp-perks">
            {FOUNDERS.perks.map(p => <li key={p.title}><span className="lp-ico"><Icon name={p.icon} size={20} /></span><span><b>{p.title}</b><small>{p.text}</small></span></li>)}
          </ul>
          <Link to={signup} className="lp-cta lg" onClick={() => track('cta', { page: 'site', detail: 'construir' })}>Quero construir convosco</Link>
        </div>
        <figure className="lp-promise">
          <blockquote>“{ind?.id === 'barbearias' ? FOUNDER.quote : FOUNDER.quoteAll}”</blockquote>
          <ul>{FOUNDER.promises.map(p => <li key={p}><Check />{p}</li>)}</ul>
          <figcaption><span className="lp-av lg">{FOUNDER.initials}</span><span><b>{FOUNDER.name}</b><small>{FOUNDER.role}</small></span></figcaption>
        </figure>
      </section>

      <section className="lp-section lp-price" id="preco">
        <div className="lp-head center">
          <p className="lp-kicker">Preço</p>
          <h2>Um preço para toda a equipa</h2>
          <p className="lp-sub">Cerca de {perDay} por dia, com IVA. Duas faltas evitadas por mês já pagam a CorteCerto.</p>
        </div>
        <div className="lp-price-box">
          <p className="lp-plan">CorteCerto</p>
          <p className="lp-amount"><strong>{price}</strong><span>+ IVA<br />por mês</span></p>
          <p className="lp-small">{euros(WITH_VAT)} por mês com IVA (taxa do continente). {PLAN.trialDays} dias grátis, sem cartão e sem cobrança automática. Fatura todos os meses no painel.</p>
          <ul className="lp-points">
            {['Marcações, clientes e profissionais sem limite', 'Página de marcação e poster com QR', 'Lembretes por WhatsApp sem custo por mensagem', 'Fila de espera, sinais por MB Way e estatísticas', '10 ferramentas de IA incluídas', 'Ajuda em português, por pessoas'].map(p => <li key={p}><Check />{p}</li>)}
          </ul>
          <Link to={signup} className="lp-cta lg block" onClick={() => track('cta', { page: 'site', detail: 'preco' })}>Criar o meu salão grátis</Link>
          <p className="lp-guarantee"><Icon name="shield" size={16} />Garantia: se no primeiro mês pago não receber pelo menos {PLAN.guaranteeOnline} marcações online, o segundo mês é grátis.</p>
          <p className="lp-guarantee"><Icon name="shield" size={16} />Sem fidelização. Cancela quando quiser e leva os seus dados.</p>
        </div>
        <div className="lp-price-side">
          <div className="lp-compare">
            <h3>Porque é diferente</h3>
            <table>
              <thead><tr><th></th><th>CorteCerto</th><th>Outras plataformas habituais</th></tr></thead>
              <tbody>
                <tr><th>1, 3 ou 5 profissionais</th><td>{price} + IVA, sempre</td><td>O preço sobe com cada pessoa</td></tr>
                <tr><th>Comissão sobre clientes novos</th><td>0%</td><td>Até 25% da primeira marcação</td></tr>
                <tr><th>Lembrete ao cliente</th><td>Do WhatsApp do salão, sem custo</td><td>Notificação ou SMS da plataforma</td></tr>
                <tr><th>Os clientes</th><td>São do salão. Exporta em Excel</td><td>Também ficam no marketplace</td></tr>
              </tbody>
            </table>
          </div>
          <div className="lp-after-trial">
            <h3>Ao fim dos {PLAN.trialDays} dias</h3>
            <ol>
              <li>Avisamos antes de acabar. Nada é cobrado sozinho, porque não pedimos cartão.</li>
              <li>Se quiser continuar, paga {price} + IVA por MB Way ou transferência e recebe a fatura no painel.</li>
              <li>Se não pagar, o painel fica só de leitura durante {READ_ONLY_DAYS} dias e depois em pausa. Os seus dados continuam lá e pode sempre exportá-los.</li>
            </ol>
          </div>
        </div>
      </section>

      <section className="lp-section lp-demo-section" id="demonstracao">
        <div>
          <p className="lp-kicker">Sem tempo para isto?</p>
          <h2>Prefere que lhe mostremos?</h2>
          <p className="lp-sub">Passamos pelo salão ou fazemos uma videochamada de 15 minutos, e deixamos tudo configurado consigo: serviços, horários e a página de marcação. Sem compromisso.</p>
          <ul className="lp-points"><li><Check />Respondemos em 24 horas úteis</li><li><Check />Em português, à sua hora</li></ul>
        </div>
        <DemoRequest />
      </section>

      <section className="lp-section" id="perguntas">
        <div className="lp-head center"><p className="lp-kicker">Perguntas frequentes</p><h2>Tudo o que costumam perguntar</h2></div>
        <div className="lp-faq">
          {[...(ind?.faq ?? []), ...FAQ].map(([q, a], i) => <details key={q} open={i < FAQ_OPEN}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
        <p className="center"><AskFounder page="site" where="faq" /></p>
      </section>

      <section className="lp-final">
        <h2>{ind?.final ?? 'A próxima hora vazia pode ser a última.'}</h2>
        <p>Crie o seu espaço em 15 minutos e partilhe o link ainda hoje.</p>
        <div className="lp-cta-row center">
          <Link to={signup} className="lp-cta lg light" onClick={() => track('cta', { page: 'site', detail: 'final' })}>{trial}</Link>
          <a href="#demonstracao" className="lp-ghost light">Pedir demonstração</a>
        </div>
        <p className="lp-final-note">Sem cartão · Sem fidelização · {price} + IVA por mês depois</p>
      </section>

      <AskFounder page="site" where="flutuante" floating />
      <div className={`lp-sticky ${pastHero ? 'show' : ''}`}><p className="lp-sticky-text">CorteCerto · {price} + IVA por mês · {PLAN.trialDays} dias grátis, sem cartão</p><Link to={signup} className="lp-cta block" onClick={() => track('cta', { page: 'site', detail: 'fixo' })}>{trial}</Link></div>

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
