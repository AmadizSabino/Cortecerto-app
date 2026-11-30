/**
 * "Emails da experiência" (migration 0045): one short tip by email on days 0, 1, 3, 7, 14, 21 and 27
 * of the free trial, sent each morning by the cron trigger. trial_emails_due() decides who gets what;
 * claim_trial_email() records each one before it goes, so none is sent twice.
 * GET /api/dicas-off?s=<salon>&t=<signature>: the "não quero receber" link in every email.
 */
import { priceText } from './reminders'

export interface TipsEnv {
  SUPABASE_URL: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  RESEND_API_KEY?: string
  EMAIL_FROM?: string
  APP_URL?: string
}

export interface TipClaim {
  owner_email: string; salon_name: string; slug: string; kind: string; trial_ends_at: string
  bookings: number; online: number; clients: number; services: number; push: boolean; price_cents: number | null
}

const TEST_SENDER = 'CorteCerto <onboarding@resend.dev>'
const LIVE_URL = 'https://cortecerto.pt'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-PT', { timeZone: 'Europe/Lisbon', day: 'numeric', month: 'long' })
const n = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`

interface Tip { subject: string; title: string; lines: string[]; list?: string[]; button: [string, string] }

/** The tip for one day of the trial, in European Portuguese. */
export function tipFor(r: TipClaim, appUrl: string): Tip {
  const link = `${appUrl}/s/${r.slug}`
  const numbers = `${n(r.bookings, 'marcação', 'marcações')}, ${n(r.online, 'feita', 'feitas')} online pelos clientes, e ${n(r.clients, 'cliente', 'clientes')} na sua lista`
  switch (r.kind) {
    case 'dia0': return {
      subject: `O ${r.salon_name} está no ar`, title: 'A sua página de marcações está no ar',
      lines: [`Os clientes já podem marcar no ${r.salon_name}, a qualquer hora, sem lhe ligar: ${link}`, 'Para começar bem, faça estas 5 coisas hoje. Estão também no separador Hoje do painel:'],
      list: ['Ligar os avisos no telemóvel', 'Fazer uma marcação de teste', 'Importar os clientes que já tem', 'Pôr o link no Instagram e no Google', 'Imprimir o poster com QR para o balcão'],
      button: ['Abrir o painel', `${appUrl}/painel`],
    }
    case 'dia1': return {
      subject: 'Traga os seus clientes em 2 minutos', title: 'Os seus clientes, já na app',
      lines: [
        r.clients > 0 ? `Já tem ${n(r.clients, 'cliente', 'clientes')} na lista. Se faltam os outros, importe-os de uma vez.` : 'A lista de clientes ainda está vazia. Não precisa de os escrever um a um.',
        'Em Clientes › Importar pode trazer a lista do programa que usava (BUK, Fresha, Booksy, Treatwell), de uma folha de Excel ou dos contactos do telemóvel. Ninguém recebe mensagens: depois decide quem convidar a marcar online.',
      ],
      button: ['Importar clientes', `${appUrl}/importar`],
    }
    case 'dia3': return {
      subject: r.online > 0 ? `Já tem ${n(r.online, 'marcação online', 'marcações online')}` : 'Onde os clientes novos o vão encontrar',
      title: r.online > 0 ? 'Está a funcionar' : 'Ponha o link onde os clientes procuram',
      lines: [
        r.online > 0 ? `Os clientes já marcaram ${r.online} ${r.online === 1 ? 'vez' : 'vezes'} sozinhos no ${r.salon_name}. Para chegarem mais, ponha o link onde o procuram:` : 'A maior parte dos clientes novos encontra um salão no Instagram ou no Google. Ponha lá o seu link de marcação:',
      ],
      list: ['Instagram: Editar perfil › Links › cole o link', 'Google: no seu Perfil da Empresa, Editar perfil › Contacto › Link de marcações', 'WhatsApp: no Estado e na mensagem de ausência', `O seu link: ${link}`],
      button: ['Ver o passo a passo', `${appUrl}/mais#divulgar`],
    }
    case 'dia7': return {
      subject: `A primeira semana do ${r.salon_name}`, title: 'A sua primeira semana',
      lines: [`Em 7 dias: ${numbers}.`, 'Uma dica para esta semana: na véspera, envie os lembretes com um toque em Lembretes. É o WhatsApp do salão a enviar, e ajuda a reduzir as faltas.'],
      button: ['Abrir os lembretes', `${appUrl}/lembretes`],
    }
    case 'dia14': return {
      subject: 'A meio da experiência: o que mais pode fazer', title: 'Mais formas de ganhar com a app',
      lines: [`Já leva duas semanas com a CorteCerto: ${numbers}.`, 'Estas funções estão incluídas no preço:'],
      list: ['Vales-presente para vender no Natal e nos aniversários', 'Loja: produtos para reservar e levar na visita', 'Clube: mensalidade com vantagens para os clientes fiéis', 'Pacotes e packs de sessões'],
      button: ['Ver tudo em Mais', `${appUrl}/mais`],
    }
    case 'dia21': return {
      subject: `Faltam 9 dias do período grátis do ${r.salon_name}`, title: 'Faltam 9 dias',
      lines: [`Até agora: ${numbers}.`, `O período grátis acaba a ${day(r.trial_ends_at)}. Se quiser continuar, a assinatura custa ${priceText(r.price_cents ?? undefined)} por mês, sem fidelização e sem comissões. Paga por MB WAY ou transferência e a fatura fica no painel. Nada é cobrado sozinho.`],
      button: ['Ver a assinatura', `${appUrl}/assinatura`],
    }
    default: return {
      subject: `Os 30 dias do ${r.salon_name} com a CorteCerto`, title: 'O seu mês com a CorteCerto',
      lines: [`Em quase 30 dias: ${numbers}.`, `O período grátis acaba a ${day(r.trial_ends_at)}. Para continuar sem interrupções, a assinatura custa ${priceText(r.price_cents ?? undefined)} por mês. Os dados de pagamento estão em Assinatura.`, 'Se alguma coisa não correu bem, responda a este email: queremos mesmo saber.'],
      button: ['Continuar com a CorteCerto', `${appUrl}/assinatura`],
    }
  }
}

export function tipEmail(r: TipClaim, appUrl: string, stopUrl: string): { subject: string; html: string; text: string } {
  const t = tipFor(r, appUrl)
  const foot = `Recebe este email porque está a experimentar a CorteCerto com o ${r.salon_name}. Não quer mais dicas? ${stopUrl}`
  return {
    subject: t.subject,
    text: `${t.title}\n\n${t.lines.join('\n\n')}${t.list ? '\n\n' + t.list.map(l => `- ${l}`).join('\n') : ''}\n\n${t.button[0]}: ${t.button[1]}\n\nFrancisco, CorteCerto\n\n${foot}`,
    html: `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;color:#1d1b18">
  <p style="color:#6b655c;margin:0 0 4px">${esc(r.salon_name)}</p>
  <h1 style="font-size:20px;margin:0 0 16px">${esc(t.title)}</h1>
  ${t.lines.map(l => `<p style="margin:0 0 10px">${esc(l)}</p>`).join('\n  ')}
  ${t.list ? `<ul style="margin:0 0 10px;padding-left:20px">${t.list.map(l => `<li style="margin:0 0 4px">${esc(l)}</li>`).join('')}</ul>` : ''}
  <p style="margin:20px 0"><a href="${esc(t.button[1])}" style="background:#b5462f;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">${esc(t.button[0])}</a></p>
  <p style="margin:0 0 20px">Francisco, CorteCerto</p>
  <p style="color:#6b655c;font-size:12px">Recebe este email porque está a experimentar a CorteCerto com o ${esc(r.salon_name)}. <a href="${esc(stopUrl)}" style="color:#6b655c">Não quero receber mais dicas</a>.</p>
</div>`,
  }
}

/** A short signature so only the email's own link can switch the tips off for a salon. */
export async function stopSignature(secret: string, salon: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`dicas:${salon}`)))
  return [...sig.slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('')
}

const rpc = (env: TipsEnv, name: string, body: unknown) => fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
  method: 'POST',
  headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** The morning run. Before migration 0045 the RPC is missing and nothing happens. */
export async function tipsScheduled(env: TipsEnv): Promise<void> {
  if (!env.RESEND_API_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return
  const appUrl = env.APP_URL || LIVE_URL
  const res = await rpc(env, 'trial_emails_due', {})
  if (!res.ok) { console.error('tips', res.status); return }
  const due = (await res.json()) as { salon_id: string; kind: string }[]
  for (const d of due.slice(0, 200)) {
    const c = await rpc(env, 'claim_trial_email', { p_salon: d.salon_id, p_kind: d.kind })
    const row = c.ok ? ((await c.json()) as TipClaim[])[0] : undefined
    if (!row) continue
    const stop = `${appUrl}/api/dicas-off?s=${d.salon_id}&t=${await stopSignature(env.SUPABASE_SERVICE_ROLE_KEY, d.salon_id)}`
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM || TEST_SENDER, to: [row.owner_email], headers: { 'List-Unsubscribe': `<${stop}>` }, ...tipEmail(row, appUrl, stop) }),
    })
    await rpc(env, 'trial_email_result', { p_salon: d.salon_id, p_kind: d.kind, p_ok: sent.ok }).catch(() => {})
    console.log('tip', d.kind, sent.ok ? 'enviado' : 'falhou')
  }
}

const page = (title: string, text: string, status = 200) => new Response(
  `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="font-family:system-ui,sans-serif;max-width:420px;margin:48px auto;padding:0 16px;color:#1d1b18;background:#faf7f2"><h1 style="font-size:22px">${esc(title)}</h1><p>${esc(text)}</p><p><a href="/painel" style="color:#b5462f">Abrir o painel</a></p></body></html>`,
  { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })

/** GET /api/dicas-off: the link at the bottom of every tip. */
export async function tipsOff(url: URL, env: TipsEnv): Promise<Response> {
  const salon = url.searchParams.get('s') ?? '', sig = url.searchParams.get('t') ?? ''
  if (!env.SUPABASE_SERVICE_ROLE_KEY || !UUID.test(salon) || sig !== await stopSignature(env.SUPABASE_SERVICE_ROLE_KEY, salon)) {
    return page('Link inválido', 'Este link não é válido. Se quiser deixar de receber as dicas, responda a um dos emails.', 400)
  }
  const r = await rpc(env, 'stop_trial_emails', { p_salon: salon })
  return r.ok ? page('Feito', 'Não vai receber mais dicas da CorteCerto por email. Os avisos de marcações e da assinatura continuam.')
    : page('Não foi possível agora', 'Tente de novo daqui a pouco.', 502)
}
