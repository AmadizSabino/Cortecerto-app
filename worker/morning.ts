/**
 * "O seu dia" (migration 0051): one short email to each salon owner every morning, sent by the daily
 * cron trigger after the trial tips. morning_emails_due() picks who (within the day's email cap),
 * claim_morning_email() records it and returns the salon's data, and app/src/lib/morningBrief.ts
 * turns that into the email by rules (no AI, no cost). Days with nothing worth saying send nothing.
 * GET /api/manha-off?s=<salon>&t=<signature>: the "não quero receber" link in every email.
 * POST /api/admin/morning-sample { salon? }: the admin's "Enviar um exemplo para mim", to the admin's own email.
 */
import { buildBrief, type Brief, type MorningData } from '../app/src/lib/morningBrief'
import { page, stopSignature, type TipsEnv } from './tips'

const TEST_SENDER = 'CorteCerto <onboarding@resend.dev>'
const LIVE_URL = 'https://cortecerto.pt'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

export function morningEmail(b: Brief, salon: string, stopUrl: string): { subject: string; html: string; text: string } {
  const foot = `Recebe este email por gerir o ${salon} na CorteCerto. Pode desligá-lo em Mais › Definições, ou aqui: ${stopUrl}`
  const text = [b.intro, ...b.sections.map(s => [s.title.toUpperCase(), ...s.lines, ...(s.list ?? []).map(l => `- ${l}`), ...(s.after ?? []), ...(s.button ? [`${s.button[0]}: ${s.button[1]}`] : [])].join('\n'))].join('\n\n')
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;color:#1d1b18">
  <p style="color:#6b655c;margin:0 0 4px">${esc(salon)}</p>
  <h1 style="font-size:20px;margin:0 0 16px">${esc(b.intro)}</h1>
  ${b.sections.map(s => `<div style="border-top:1px solid #e8e2d8;padding:14px 0">
    <h2 style="font-size:16px;margin:0 0 8px">${esc(s.title)}</h2>
    ${s.lines.map(l => `<p style="margin:0 0 8px">${esc(l)}</p>`).join('')}
    ${s.list ? `<ul style="margin:0 0 8px;padding-left:20px">${s.list.map(l => `<li style="margin:0 0 3px">${esc(l)}</li>`).join('')}</ul>` : ''}
    ${(s.after ?? []).map(l => `<p style="margin:0 0 8px">${esc(l)}</p>`).join('')}
    ${s.button ? `<p style="margin:12px 0 0"><a href="${esc(s.button[1])}" style="background:#b5462f;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none;display:inline-block">${esc(s.button[0])}</a></p>` : ''}
  </div>`).join('\n  ')}
  <p style="color:#6b655c;font-size:12px;border-top:1px solid #e8e2d8;padding-top:12px">Recebe este email por gerir o ${esc(salon)} na CorteCerto. Pode desligá-lo em Mais › Definições, ou <a href="${esc(stopUrl)}" style="color:#6b655c">não quero receber este email</a>.</p>
</div>`
  return { subject: b.subject, html, text: `${text}\n\n${foot}` }
}

const rpc = (env: TipsEnv, name: string, body: unknown) => fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
  method: 'POST',
  headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** The morning run. Before migration 0051 the RPC is missing and nothing happens. */
export async function morningScheduled(env: TipsEnv, now = new Date()): Promise<void> {
  if (!env.RESEND_API_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return
  const appUrl = env.APP_URL || LIVE_URL
  const res = await rpc(env, 'morning_emails_due', {})
  if (!res.ok) { console.error('manha', res.status); return }
  const due = (await res.json()) as { salon_id: string }[]
  for (const { salon_id } of due.slice(0, 100)) {
    const c = await rpc(env, 'claim_morning_email', { p_salon: salon_id })
    const data = c.ok ? (await c.json()) as MorningData | null : null
    if (!data) continue
    let brief: Brief | null = null
    try { brief = buildBrief(data, appUrl, now) } catch (e) { console.error('manha', e instanceof Error ? e.message : e) }
    if (!brief) { await rpc(env, 'morning_email_result', { p_salon: salon_id, p_status: 'sem_nada' }).catch(() => {}); continue }
    const stop = `${appUrl}/api/manha-off?s=${salon_id}&t=${await stopSignature(env.SUPABASE_SERVICE_ROLE_KEY, salon_id, 'manha')}`
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM || TEST_SENDER, to: [data.owner_email], headers: { 'List-Unsubscribe': `<${stop}>` }, ...morningEmail(brief, data.name, stop) }),
    })
    await rpc(env, 'morning_email_result', { p_salon: salon_id, p_status: sent.ok ? 'enviado' : 'falhou' }).catch(() => {})
    console.log('manha', sent.ok ? 'enviado' : 'falhou')
  }
}

/** GET /api/manha-off: the link at the bottom of every morning email. */
export async function morningOff(url: URL, env: TipsEnv): Promise<Response> {
  const salon = url.searchParams.get('s') ?? '', sig = url.searchParams.get('t') ?? ''
  if (!env.SUPABASE_SERVICE_ROLE_KEY || !UUID.test(salon) || sig !== await stopSignature(env.SUPABASE_SERVICE_ROLE_KEY, salon, 'manha')) {
    return page('Link inválido', 'Este link não é válido. Pode desligar o email da manhã em Mais › Definições.', 400)
  }
  const r = await rpc(env, 'stop_morning_emails', { p_salon: salon })
  return r.ok ? page('Feito', 'Não vai receber mais o email da manhã. Pode voltar a ligá-lo em Mais › Definições. Os avisos de marcações continuam.')
    : page('Não foi possível agora', 'Tente de novo daqui a pouco.', 502)
}

const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json' } })

/** POST /api/admin/morning-sample: today's email of one salon, sent to the signed-in admin (morning_email_sample checks it). */
export async function morningSample(request: Request, env: TipsEnv): Promise<Response> {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!env.RESEND_API_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ status: 'sem_email', message: 'O envio de emails ainda não está ligado.' }, 503)
  const auth = request.headers.get('Authorization') ?? ''
  if (!/^Bearer [\w.-]+$/.test(auth)) return json({ status: 'erro', message: 'Inicie sessão.' }, 401)
  let body: { salon?: unknown } = {}
  try { body = await request.json() } catch { /* no body: the busiest salon */ }
  const salon = body.salon && UUID.test(String(body.salon)) ? String(body.salon) : null
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/morning_email_sample`, {
    method: 'POST', headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_salon: salon }),
  })
  if (!r.ok) return json({ status: 'erro', message: r.status === 404 ? 'Falta a migração 0051.' : 'Só o administrador pode pedir um exemplo.' }, r.status === 404 ? 503 : 403)
  const data = (await r.json()) as (MorningData & { salon_id: string }) | null
  if (!data?.owner_email) return json({ status: 'erro', message: 'Não há salões.' }, 404)
  const appUrl = env.APP_URL || LIVE_URL
  const brief = buildBrief(data, appUrl, new Date(), true)
  if (!brief) return json({ status: 'fechado', message: `O ${data.name} está fechado hoje: nesses dias o email não sai.` })
  const stop = `${appUrl}/api/manha-off?s=${data.salon_id}&t=${await stopSignature(env.SUPABASE_SERVICE_ROLE_KEY, data.salon_id, 'manha')}`
  const e = morningEmail(brief, data.name, stop)
  const sent = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM || TEST_SENDER, to: [data.owner_email], ...e, subject: `[Exemplo] ${e.subject}` }),
  })
  return sent.ok ? json({ status: 'enviado', message: `Exemplo do ${data.name} enviado para ${data.owner_email}.` }) : json({ status: 'falhou', message: 'O email não saiu. Tente de novo.' }, 502)
}
