/**
 * POST /api/demo-request { salon, name, phone, city, website?, kind?, question? }: "Pedir demonstração" on the
 * landing page, and (kind 'ligar') "Dúvidas? Peça que lhe liguemos" on the site, Experimentar and sign-up.
 * Francisco calls back: his own number is never shown to anyone.
 *
 * Kinds pergunta (written question, answered by phone or email) and sugestao (a suggestion) go the same way.
 * Adds the salon to /admin > Contactos (prospects, migration 0028) as "Por contactar", to call
 * back today, and emails the admin. `website` is a hidden field people never fill: bots do.
 */

export interface DemoEnv {
  SUPABASE_URL: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  RESEND_API_KEY?: string
  EMAIL_FROM?: string
  APP_URL?: string
}

const TEST_SENDER = 'CorteCerto <onboarding@resend.dev>'
const cut = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n) : '')
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let windowStart = 0
let count = 0
const LIMIT_PER_HOUR = 30

export type ContactKind = 'demo' | 'ligar' | 'pergunta' | 'sugestao'
const KIND_LABEL: Record<ContactKind, { source: string; title: string; did: string; text: string }> = {
  demo: { source: 'Site: pediu demonstração', title: 'Pedido de demonstração', did: 'Pediu uma demonstração no site', text: '' },
  ligar: { source: 'Site: pediu que ligassem', title: 'Pedido para ligar', did: 'Pediu que lhe ligassem', text: 'Dúvida' },
  pergunta: { source: 'Site: escreveu uma pergunta', title: 'Pergunta', did: 'Escreveu uma pergunta', text: 'Pergunta' },
  sugestao: { source: 'Sugestão', title: 'Sugestão', did: 'Deixou uma sugestão', text: 'Sugestão' },
}
export const contactLabel = (k: ContactKind) => KIND_LABEL[k]

/**
 * The request, cleaned, or what is wrong with it. Pure, for the tests.
 * demo: salon + phone. ligar: phone. pergunta: the question + a phone or email to answer. sugestao: the text only.
 */
export function readDemoRequest(b: Record<string, unknown>): { ok: true; kind: ContactKind; salon: string; name: string; phone: string; email: string; city: string; question: string; where: string } | { ok: false; message: string } {
  const kind: ContactKind = b.kind === 'ligar' || b.kind === 'pergunta' || b.kind === 'sugestao' ? b.kind : 'demo'
  const name = cut(b.name, 120), city = cut(b.city, 80), question = cut(b.question, 1500), where = cut(b.where, 40)
  const email = cut(b.email, 120).toLowerCase()
  const fallback = kind === 'sugestao' ? 'Sugestão' : kind === 'pergunta' ? 'Pergunta' : 'Pedido de contacto'
  const salon = cut(b.salon, 120) || (kind === 'demo' ? '' : name ? `${fallback}: ${name}`.slice(0, 120) : fallback)
  const phone = cut(b.phone, 30).replace(/[^\d+ ]/g, '')
  const phoneOk = phone.replace(/\D/g, '').length >= 9
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
  if (email && !emailOk) return { ok: false, message: 'O email não parece certo.' }
  if (!salon) return { ok: false, message: 'Escreva o nome do salão.' }
  if ((kind === 'pergunta' || kind === 'sugestao') && question.length < 3) return { ok: false, message: kind === 'sugestao' ? 'Escreva a sua sugestão.' : 'Escreva a sua pergunta.' }
  if (kind === 'pergunta' && !phoneOk && !emailOk) return { ok: false, message: 'Deixe um telemóvel ou um email para lhe respondermos.' }
  if ((kind === 'demo' || kind === 'ligar') && !phoneOk) return { ok: false, message: 'Escreva um telemóvel com 9 dígitos.' }
  if (phone && !phoneOk) return { ok: false, message: 'Escreva um telemóvel com 9 dígitos.' }
  return { ok: true, kind, salon, name, phone, email, city, question, where }
}

export async function demoRequest(request: Request, env: DemoEnv, origin: string): Promise<Response> {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const now = Date.now()
  if (now - windowStart > 3_600_000) { windowStart = now; count = 0 }
  if (++count > LIMIT_PER_HOUR) return json({ ok: false, message: 'Muitos pedidos agora. Tente daqui a pouco.' }, 429)

  let b: Record<string, unknown> = {}
  try { b = (await request.json()) as Record<string, unknown> } catch { return json({ ok: false, message: 'Pedido inválido.' }, 400) }
  if (cut(b.website, 200)) return json({ ok: true }) // honeypot: pretend it worked
  const r = readDemoRequest(b)
  if (!r.ok) return json(r, 400)
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return json({ ok: false, message: 'De momento não foi possível. Escreva-nos por email.' }, 503)

  const label = contactLabel(r.kind)
  const headers = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' }
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' })
  const saved = await fetch(`${env.SUPABASE_URL}/rest/v1/prospects`, {
    method: 'POST', headers: { ...headers, Prefer: 'return=minimal' },
    body: JSON.stringify({
      name: r.salon, contact_name: r.name || null, phone: r.phone || null, email: r.email || null, city: r.city || null,
      source: label.source, status: 'por_contactar', next_on: today,
      notes: `${label.did} a ${today}${r.where ? ` (${r.where})` : ''}.${r.question ? ` ${label.text}: ${r.question}` : ''}`,
    }),
  }).catch(() => null)

  // Email the admin (same address as the alerts: /admin > Sistema > Emails para si).
  let emailed = false
  if (env.RESEND_API_KEY) {
    const st = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/ops_status`, { method: 'POST', headers, body: '{}' }).catch(() => null)
    const to = st && st.ok ? ((await st.json()) as { email?: string | null }).email : null
    if (to) {
      const lines = [`Salão: ${r.salon}`, r.name && `Pessoa: ${r.name}`, r.phone && `Telemóvel: ${r.phone}`, r.email && `Email: ${r.email}`, r.city && `Localidade: ${r.city}`, r.where && `Onde: ${r.where}`, r.question && `${label.text}: ${r.question}`].filter(Boolean) as string[]
      const title = label.title
      const admin = `${env.APP_URL || origin}/admin`
      const sent = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.EMAIL_FROM || TEST_SENDER, to: [to], subject: `${title}: ${r.salon}`,
          text: `${lines.join('\n')}\n\nEstá em Contactos, para falar hoje: ${admin}`,
          html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;color:#1d1b18"><h1 style="font-size:18px">${esc(title)}</h1>${lines.map(l => `<p style="margin:0 0 6px">${esc(l)}</p>`).join('')}<p style="margin:16px 0"><a href="${esc(admin)}" style="background:#b5462f;color:#fff;padding:9px 14px;border-radius:8px;text-decoration:none">Abrir Contactos</a></p></div>`,
        }),
      }).catch(() => null)
      emailed = !!sent?.ok
    }
  }
  if (!saved?.ok && !emailed) return json({ ok: false, message: 'De momento não foi possível. Tente daqui a pouco.' }, 502)
  return json({ ok: true })
}
