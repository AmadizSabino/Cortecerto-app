import { useEffect, useState } from 'react'
import { WhatsAppIcon } from '../../components/Icon'
import { useActiveStep, useReducedMotion } from './motion'

/** The salon's week, told by the visitor's scrolling. Only what the app does today. */
const STEPS: { when: string; title: string; text: string; phone: string; time: string }[] = [
  { when: 'Domingo, 23:47', title: 'Marcam enquanto dorme', text: 'O cliente vê o link no Instagram e marca para terça às 15:00. Sem telefonemas, sem mensagens para responder de manhã.', phone: 'Notificações', time: '23:47' },
  { when: 'Segunda, 18:00', title: 'O lembrete sai do seu WhatsApp', text: 'Na véspera, a CorteCerto prepara a mensagem com a hora e o link para mudar. Toca em enviar e o cliente responde-lhe a si, não a um robô.', phone: 'WhatsApp', time: 'seg 18:00' },
  { when: 'Domingo, 19:00', title: 'O post da semana já está feito', text: 'A terça à tarde costuma estar calma? A app mostra-lhe as horas vazias e prepara a promoção, com imagem e legenda, pronta a publicar num toque.', phone: 'Instagram', time: 'dom 19:00' },
  { when: 'Terça, 14:00', title: 'A tarde calma enche-se', text: 'As marcações da promoção entram na agenda, cada uma com o seu lembrete. As horas que estavam vazias passam a render.', phone: 'Agenda · terça', time: 'ter 14:00' },
]
// [hour, client, order in which the promotion fills it; null = booked before; no client = stays free]
const slots = (client: string): [string, string, number | null][] =>
  [['14:00', 'Joana', 0], ['15:00', client, null], ['16:00', 'Pedro', 1], ['17:00', 'Ana', 2], ['18:00', 'Miguel', 3], ['19:00', '', null]]

/**
 * "Uma semana com a CorteCerto": four steps on the left; on the right a phone that stays in view and
 * changes scene as each step reaches the middle of the screen. The dots and buttons do the same for
 * keyboard users and anyone who doesn't scroll.
 */
export default function WeekStory({ sample, img }: { sample: [string, string, string]; img: string }) {
  const [active, refFor, setActive] = useActiveStep(STEPS.length)
  const reduce = useReducedMotion()
  const [filled, setFilled] = useState(0)
  useEffect(() => {
    if (active !== 3) { setFilled(0); return }
    if (reduce) { setFilled(4); return }
    const id = setInterval(() => setFilled(n => { if (n >= 4) { clearInterval(id); return n } return n + 1 }), 450)
    return () => clearInterval(id)
  }, [active, reduce])
  const [salon, client, service] = sample
  const s = STEPS[active]
  return (
    <div className="ws">
      <ol className="ws-steps">
        {STEPS.map((x, i) => (
          <li key={x.title} ref={refFor(i)} className={i === active ? 'ws-on' : ''}>
            <p className="ws-when">{x.when}</p>
            <h3>{x.title}</h3>
            <p>{x.text}</p>
            <button type="button" className="ws-see" onClick={() => setActive(i)} aria-pressed={i === active}>Ver no telemóvel</button>
          </li>
        ))}
      </ol>
      <div className="ws-side">
        <div className="ws-phone" aria-live="polite">
          <div className="ws-screen">
            <p className="ws-bar"><span>{s.phone}</span><span>{s.time}</span></p>
            {active === 0 && <div key="s0" className="ws-scene">
              <div className="ws-card ws-in"><small className="ws-new">Nova marcação · 23:47</small><b>{client}</b><span>{service} · terça, 15:00</span><small>Marcou pelo link na bio enquanto o salão estava fechado.</small></div>
              <div className="ws-card ws-in d2">A hora fica reservada na agenda e o lembrete pronto para a véspera.</div>
            </div>}
            {active === 1 && <div key="s1" className="ws-scene ws-chat">
              <p className="ws-msg out ws-in">Olá {client}! Lembramos a sua marcação amanhã, terça, às 15:00: {service}. Para mudar de hora: cortecerto.pt/m/a1b2</p>
              <p className="ws-msg ws-in d2">Confirmo, até amanhã!</p>
              <p className="ws-note ws-in d3"><WhatsAppIcon size={14} />Enviado do WhatsApp do {salon}</p>
            </div>}
            {active === 2 && <div key="s2" className="ws-scene">
              <div className="ws-card ws-post ws-in"><div className="ws-post-pic" style={{ backgroundImage: `url(/setores/${img}.webp)` }}><span>-20%</span></div><p>Terça à tarde, -20% em {service.toLowerCase()}. Marque pelo link na bio.</p></div>
              <div className="ws-card dark ws-in d2">Pronto a publicar no Instagram, no Facebook ou no Estado do WhatsApp.</div>
            </div>}
            {active === 3 && <div key="s3" className="ws-scene">
              {slots(client).map(([h, who, order]) => {
                const taken = !!who && (order === null || order < filled)
                return <p key={h} className={`ws-slot${taken ? ' taken' : ''}`}><b>{h}</b>{taken ? `${who} · ${service}` : 'Livre'}</p>
              })}
              {filled >= 4 && <p className="ws-done ws-in">Terça à tarde: 5 de 6 horas ocupadas</p>}
            </div>}
          </div>
        </div>
        <div className="ws-dots">
          {STEPS.map((x, i) => <button key={x.title} type="button" aria-label={x.title} aria-pressed={i === active} className={i === active ? 'ws-on' : ''} onClick={() => setActive(i)} />)}
        </div>
      </div>
    </div>
  )
}
