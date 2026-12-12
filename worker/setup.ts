/**
 * POST /api/setup-draft { image?, text?, link?, sector?, device? } — "Veja o seu salão em 1 minuto".
 *
 * Anyone, without an account, sends a photo of their price list (or a screenshot of their Instagram,
 * Google or website), some pasted text, or a link. Claude reads it and answers a draft salon:
 * name, type, services with durations and the prices it could read, opening hours and team.
 * Nothing is saved here: the app shows the draft as a preview and, if the person signs up,
 * fills the sign-up wizard with it. Prices it could not read come back empty, because the salon
 * always sets its own prices.
 *
 * Answers { status: 'feito', draft } | { status: 'limite' | 'indisponivel' | 'erro', message }.
 * Limits (logged in ai_requests as 'salon-setup', no salon): 5 per phone and 15 per connection a day,
 * and 300 a day in total, to keep the AI bill small.
 */

import { clientKeys, count, DEFAULT_MODEL, log, overDaily, type AiEnv, type Usage } from './ai'
import { overBudget } from './budget'

export const SALON_TYPES = ['barbearia', 'cabeleireiro', 'unhas', 'depilacao', 'estetica', 'sobrancelhas', 'maquilhagem', 'massagem', 'spa', 'quiropraxia', 'osteopatia', 'fisioterapia'] as const
export type SalonType = typeof SALON_TYPES[number]

export interface DraftService { name: string; duration_min: number; price_cents: number | null }
export interface DraftHours { weekday: number; opens: string; closes: string }
export interface SetupDraft {
  name: string; type: SalonType; city: string; address: string; phone: string; about: string
  services: DraftService[]; hours: DraftHours[]; team: string[]
  /** What the AI could not read or had to guess, in a short sentence for the owner. */
  unclear: string
}

const FEATURE = 'salon-setup'
const PER_DEVICE = 5
const PER_DAY_TOTAL = 300

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
const str = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max) : ''
const IMAGE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/

export async function setupDraft(request: Request, env: AiEnv): Promise<Response> {
  if (request.method !== 'POST') return json({ status: 'erro', message: 'Method not allowed' }, 405)
  let body: Record<string, unknown> = {}
  try { body = await request.json() as Record<string, unknown> } catch { /* empty */ }
  const image = str(body.image, 4_000_000)
  const text = str(body.text, 6000)
  const link = str(body.link, 300)
  const sector = SALON_TYPES.includes(body.sector as SalonType) ? body.sector as SalonType : null
  if (image && !IMAGE.test(image)) return json({ status: 'erro', message: 'A imagem tem de ser uma foto (JPG, PNG ou WebP).' }, 400)
  if (!image && !text && !link) return json({ status: 'erro', message: 'Envie uma foto da tabela de preços, cole um texto ou indique um link.' }, 400)
  if (!env.ANTHROPIC_API_KEY) return json({ status: 'indisponivel', message: 'Esta funcionalidade ainda não está ligada. Pode criar o salão à mão em 3 minutos.' })

  const client = await clientKeys(env, request, body.device)
  const since = new Date(Date.now() - 86_400_000).toISOString()
  if (await overDaily(env, FEATURE, PER_DEVICE, client)
    || await count(env, `ai_requests?select=id&feature=eq.${FEATURE}&status=eq.feito&created_at=gte.${since}`) >= PER_DAY_TOTAL) {
    await log(env, '', FEATURE, 'limite', null, undefined, client)
    return json({ status: 'limite', message: 'Já fez várias tentativas hoje. Crie o salão à mão, ou tente de novo amanhã.' })
  }

  // Hard stop on the month's AI spending (worker/budget.ts, decision CC-D2): this is a public feature.
  if (await overBudget(env, 'public')) {
    await log(env, '', FEATURE, 'limite', null, undefined, client)
    return json({ status: 'limite', message: 'Esta funcionalidade está em pausa até ao início do próximo mês. Pode criar o salão à mão em 3 minutos.' })
  }

  let page = ''
  if (link) {
    page = await readLink(link)
    if (!page && !image && !text) {
      return json({ status: 'erro', message: /instagram\.com/i.test(link)
        ? 'O Instagram não deixa ler o perfil sem sessão iniciada. Tire uma captura do seu perfil ou da tabela de preços e envie a imagem.'
        : 'Não conseguimos abrir esse link. Envie uma foto da tabela de preços ou cole o texto.' })
    }
  }

  try {
    const { draft, usage } = await askForDraft(env, { image, text, link, page, sector })
    await log(env, '', FEATURE, 'feito', null, usage, client)
    return json({ status: 'feito', draft })
  } catch (e) {
    await log(env, '', FEATURE, 'erro', null, undefined, client)
    console.error('setup-draft', e instanceof Error ? e.message : e)
    return json({ status: 'erro', message: 'Não foi possível ler agora. Tente de novo, ou crie o salão à mão.' }, 502)
  }
}

/** The text of a public page: Instagram's preview tags, or a website's visible text. Empty when it can't be read. */
export async function readLink(raw: string): Promise<string> {
  let url: URL
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`) } catch { return '' }
  if (!/^https?:$/.test(url.protocol) || !/\.[a-z]{2,}$/i.test(url.hostname) || url.port) return ''
  try {
    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CorteCerto/1.0; +https://cortecerto.pt)', Accept: 'text/html' },
      redirect: 'follow', signal: AbortSignal.timeout(6000),
    })
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) return ''
    const html = (await res.text()).slice(0, 1_500_000)
    return pageText(html)
  } catch { return '' }
}

/** Title and description tags first (all Instagram gives without a session), then the visible text. */
export function pageText(html: string): string {
  const meta = [...html.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:title|og:description|description)["'][^>]*>/gi)]
    .map(m => /content=["']([^"']*)["']/i.exec(m[0])?.[1] ?? '').filter(Boolean)
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? ''
  const body = html
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  const text = [title, ...meta, body].join('\n')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&euro;/g, '€').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()
  // A page with only a login wall is not worth a request.
  return text.replace(/\s/g, '').length < 40 ? '' : text.slice(0, 12000)
}

const SYSTEM = `Ajudas a montar a página de marcações de um salão em Portugal (barbearia, cabeleireiro, unhas, estética, massagem, spa, quiropraxia, osteopatia, fisioterapia...).
Recebes uma foto (tabela de preços, cartão, montra, captura do Instagram, do Google ou do site), um texto, ou o texto de uma página.
Lê só o que lá está. Nunca inventes preços: se um preço não aparece, deixa-o a null. Podes estimar a duração de cada serviço pelo que é normal no setor.
Nomes de serviços curtos, em português de Portugal, com maiúscula só no início (ex.: "Corte + barba"). Junta serviços repetidos.
Horário: dias 0=domingo ... 6=sábado, horas HH:MM. Se não houver horário, devolve a lista vazia.
Equipa: só nomes próprios de profissionais que apareçam. Nunca inventes nomes.
Em "unclear" diz numa frase curta o que não conseguiste ler e o dono deve confirmar (vazio se estiver tudo claro).
Responde sempre com a ferramenta montar_salao.`

const TOOL = {
  name: 'montar_salao',
  description: 'Os dados do salão lidos da foto, do texto ou da página.',
  input_schema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Nome do salão, como aparece. Vazio se não aparecer.' },
      type: { type: 'string', enum: [...SALON_TYPES], description: 'O tipo principal de negócio.' },
      city: { type: 'string' },
      address: { type: 'string' },
      phone: { type: 'string', description: 'Telefone ou WhatsApp do salão, se aparecer.' },
      about: { type: 'string', description: 'Uma ou duas frases sobre o salão, só com o que lá está. Vazio se não houver.' },
      services: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            duration_min: { type: 'integer', description: 'Duração em minutos (estimada se não aparecer).' },
            price_eur: { type: ['number', 'null'], description: 'Preço em euros, só se aparecer. Se for "desde X", usa X.' },
          },
          required: ['name', 'duration_min', 'price_eur'],
        },
      },
      hours: {
        type: 'array',
        items: { type: 'object', properties: { weekday: { type: 'integer' }, opens: { type: 'string' }, closes: { type: 'string' } }, required: ['weekday', 'opens', 'closes'] },
      },
      team: { type: 'array', items: { type: 'string' } },
      unclear: { type: 'string' },
    },
    required: ['name', 'type', 'services', 'hours', 'team', 'unclear'],
  },
}

async function askForDraft(env: AiEnv, i: { image: string; text: string; link: string; page: string; sector: SalonType | null }): Promise<{ draft: SetupDraft; usage: Usage }> {
  const content: unknown[] = []
  const m = IMAGE.exec(i.image)
  if (m) content.push({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } })
  const parts = [
    i.sector ? `O dono disse que o negócio é: ${i.sector}.` : '',
    m ? 'A foto está em anexo.' : '',
    i.text ? `Texto do dono:\n${i.text}` : '',
    i.page ? `Texto da página ${i.link}:\n${i.page}` : '',
  ].filter(Boolean)
  content.push({ type: 'text', text: parts.join('\n\n') })
  const model = env.AI_MODEL || DEFAULT_MODEL
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model, max_tokens: 3000, thinking: { type: 'disabled' }, system: SYSTEM,
      tools: [TOOL], tool_choice: { type: 'tool', name: TOOL.name },
      messages: [{ role: 'user', content }],
    }),
  })
  if (!res.ok) throw new Error(`anthropic ${res.status} ${(await res.text()).slice(0, 200)}`)
  const data = await res.json() as { content?: { type: string; input?: unknown }[]; usage?: { input_tokens?: number; output_tokens?: number } }
  const call = (data.content ?? []).find(c => c.type === 'tool_use')
  if (!call?.input) throw new Error('anthropic: no tool call')
  return { draft: cleanDraft(call.input, i.sector), usage: { model, input_tokens: data.usage?.input_tokens, output_tokens: data.usage?.output_tokens } }
}

const HM = /^([01]?\d|2[0-3])[:h.]([0-5]\d)$/
const hm = (v: unknown): string | null => { const x = HM.exec(String(v ?? '').trim()); return x ? `${x[1].padStart(2, '0')}:${x[2]}` : null }

/** Whatever the model answered, made safe and within bounds for the preview and the sign-up wizard. */
export function cleanDraft(raw: unknown, sector: SalonType | null = null): SetupDraft {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const type = SALON_TYPES.includes(r.type as SalonType) ? r.type as SalonType : sector ?? 'barbearia'
  const seen = new Set<string>()
  const services: DraftService[] = []
  for (const s of Array.isArray(r.services) ? r.services : []) {
    const o = (s ?? {}) as Record<string, unknown>
    const name = str(o.name, 60)
    const key = name.toLowerCase()
    if (!name || seen.has(key)) continue
    seen.add(key)
    const d = Math.round(Number(o.duration_min))
    const p = typeof o.price_eur === 'number' && isFinite(o.price_eur) && o.price_eur >= 0 && o.price_eur <= 2000 ? Math.round(o.price_eur * 100) : null
    services.push({ name, duration_min: d >= 5 && d <= 480 ? Math.round(d / 5) * 5 : 30, price_cents: p })
    if (services.length === 40) break
  }
  const hours: DraftHours[] = []
  for (const h of Array.isArray(r.hours) ? r.hours : []) {
    const o = (h ?? {}) as Record<string, unknown>
    const weekday = Number(o.weekday), opens = hm(o.opens), closes = hm(o.closes)
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !opens || !closes || closes <= opens) continue
    if (!hours.some(x => x.weekday === weekday && x.opens === opens)) hours.push({ weekday, opens, closes })
  }
  hours.sort((a, b) => a.weekday - b.weekday || a.opens.localeCompare(b.opens))
  const team = [...new Set((Array.isArray(r.team) ? r.team : []).map(t => str(t, 40)).filter(Boolean))].slice(0, 15)
  return {
    name: str(r.name, 80), type, city: str(r.city, 60), address: str(r.address, 160),
    phone: str(r.phone, 30).replace(/[^\d+ ]/g, ''), about: str(r.about, 300),
    services, hours: hours.slice(0, 21), team, unclear: str(r.unclear, 300),
  }
}
