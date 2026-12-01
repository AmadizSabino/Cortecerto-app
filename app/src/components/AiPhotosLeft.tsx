import { useEffect, useState } from 'react'
import Icon from './Icon'
import { aiLeft, type AiLeft } from '../lib/ai'

/**
 * Mais > Assistente IA: how many AI photos are left this month, for the salon (Antes e depois)
 * and for its clients on the booking page (Experimente antes de marcar). Hidden while the AI is off.
 */
export default function AiPhotosLeft({ salonId }: { salonId: string }) {
  const [rows, setRows] = useState<{ label: string; note: string; l: AiLeft }[] | null>(null)
  useEffect(() => {
    let on = true
    Promise.all([aiLeft('before-after'), aiLeft('try-on', salonId)]).then(([salon, client]) => {
      if (!on) return
      const out: { label: string; note: string; l: AiLeft }[] = []
      if (salon?.monthlyMax) out.push({ label: 'Antes e depois no salão', note: 'Em Hoje, nos Clientes e nos Estilos.', l: salon })
      if (client?.monthlyMax) out.push({ label: 'Clientes na página de marcação', note: `Cada pessoa pode gerar até ${client.dailyMax ?? 4} por dia.`, l: client })
      setRows(out)
    })
    return () => { on = false }
  }, [salonId])
  if (!rows?.length) return null
  return (
    <section className="card ai-quota" aria-label="Fotos com IA este mês">
      <strong><Icon name="camera" size={16} /> Fotos com IA este mês</strong>
      {rows.map(r => {
        const used = r.l.monthlyMax! - (r.l.month ?? 0)
        return (
          <div key={r.label}>
            <div className="row"><span>{r.label}</span><b>restam {r.l.month} de {r.l.monthlyMax}</b></div>
            <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={r.l.monthlyMax} aria-valuenow={used}>
              <span style={{ width: `${Math.min(100, (used / r.l.monthlyMax!) * 100)}%` }} />
            </div>
            <small className="muted">{r.note}</small>
          </div>
        )
      })}
      <small className="muted">No dia 1 de cada mês os contadores recomeçam.</small>
    </section>
  )
}
