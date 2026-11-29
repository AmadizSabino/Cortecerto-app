import { useState } from 'react'
import Icon from './Icon'
import Camera from './Camera'
import { photoToDataUrl, runAi, type AiFeature } from '../lib/ai'
import { hasCamera } from '../lib/workPhotos'

/** How much a person may write to explain the style (worker/ai.ts STYLE_MAX). */
export const DESCRIBE_MAX = 600

/**
 * A simulation with AI: a photo, a style, and the AI's picture of the result side by side.
 * Used by the client on the booking page (try-on) and by the salon in Hoje, on a client's card
 * and in Estilos (before-after). Always labelled as an AI simulation, so nobody mistakes it for the
 * real before and after photos the professional takes at the appointment (WorkPhotos).
 * The photo stays in the browser and is sent only to the AI for this one request; nothing is saved.
 */
export default function AiTryOn({ feature, styles, salonId, title, intro, initialStyle }: {
  feature: Extract<AiFeature, 'try-on' | 'before-after'>
  styles: string[]; salonId?: string; title: string; intro: string
  /** The style to start on, e.g. the booking's service. */
  initialStyle?: string
}) {
  const [photo, setPhoto] = useState('')
  const [style, setStyle] = useState(initialStyle && styles.includes(initialStyle) ? initialStyle : styles[0] ?? '')
  const [other, setOther] = useState(styles.length === 0)
  const [details, setDetails] = useState('')
  const [result, setResult] = useState('')
  const [state, setState] = useState<'' | 'a-gerar' | 'mensagem'>('')
  const [message, setMessage] = useState('')
  const [camera, setCamera] = useState(false)
  const client = feature === 'try-on'

  async function choose(file: File | undefined) {
    if (!file) return
    setResult(''); setMessage(''); setState('')
    try { setPhoto(await photoToDataUrl(file)) } catch { setMessage('Não foi possível abrir essa foto.'); setState('mensagem') }
  }

  async function generate() {
    setState('a-gerar'); setMessage('')
    const r = await runAi(feature, { image: photo, style, ...(!other && details.trim() ? { details: details.trim() } : {}) }, salonId)
    if (r.status === 'feito' && r.image) { setResult(r.image); setState('') }
    else { setMessage(r.message ?? 'Não foi possível agora.'); setState('mensagem') }
  }

  return (
    <section className="card ai-card">
      <div className="row" style={{ justifyContent: 'flex-start', flexWrap: 'nowrap' }}>
        <Icon name="spark" size={20} /><strong>{title}</strong><span className="tag ai-tag">Simulação com IA</span>
      </div>
      <p className="muted small" style={{ margin: '6px 0 10px' }}>{intro}</p>
      {camera
        ? <Camera onShot={shot => { setCamera(false); setResult(''); setMessage(''); setState(''); setPhoto(shot) }}
            onFail={() => { setCamera(false); setMessage('Não foi possível abrir a câmara. Pode escolher uma foto do seu computador.'); setState('mensagem') }}
            onCancel={() => setCamera(false)} />
        : <div className="actions">
            {hasCamera() && <button type="button" className="btn ghost inline sm" onClick={() => setCamera(true)}><Icon name="camera" size={16} />{photo ? 'Tirar outra foto' : 'Tirar foto'}</button>}
            <label className="btn ghost inline sm" style={{ cursor: 'pointer' }}>
              <Icon name="image" size={16} />{photo ? 'Escolher outra' : 'Escolher foto'}
              <input type="file" accept="image/*" hidden onChange={e => choose(e.target.files?.[0])} />
            </label>
          </div>}
      {photo && !camera && <>
        {styles.length > 0 && <label>Estilo
          <select value={other ? OTHER : style} onChange={e => { const v = e.target.value; setResult(''); if (v === OTHER) { setOther(true); setStyle('') } else { setOther(false); setStyle(v) } }}>
            {styles.map(s => <option key={s}>{s}</option>)}
            <option value={OTHER}>Outro (descrever por palavras)…</option>
          </select>
        </label>}
        {other
          ? <Describe label={client ? 'Descreva o que quer' : 'Descreva o que o cliente quer'} value={style} autoFocus={styles.length > 0}
              placeholder="Ex.: degradé baixo dos lados, uns 4 cm em cima com textura, franja curta para a frente e a barba aparada rente."
              onChange={v => { setStyle(v); setResult('') }} />
          : <Describe label="Quer explicar melhor? (opcional)" value={details}
              placeholder="Ex.: mais curto dos lados, sem risca, manter o comprimento em cima."
              onChange={v => { setDetails(v); setResult('') }} />}
        <div className="ai-compare">
          <figure><img src={photo} alt="A sua foto" /><figcaption>Foto</figcaption></figure>
          <figure>{result ? <img src={result} alt={`Simulação com IA: ${style}`} /> : <div className="ai-empty">{state === 'a-gerar' ? 'A gerar…' : '?'}</div>}<figcaption><Icon name="spark" size={12} />Simulação</figcaption></figure>
        </div>
        <button type="button" className="btn" onClick={generate} disabled={state === 'a-gerar' || !style.trim()}><Icon name="spark" size={16} />{state === 'a-gerar' ? 'A gerar…' : 'Simular com IA'}</button>
      </>}
      {state === 'mensagem' && <p className="muted small" role="status">{message}</p>}
      <p className="muted small ai-disclaimer">
        <Icon name="spark" size={14} />A imagem é criada pela IA: é uma ideia de como pode ficar, não uma foto real. {client ? 'O resultado no salão depende do seu cabelo.' : 'As fotos reais do trabalho tiram-se em "Fotos reais".'} A foto não é guardada.
      </p>
    </section>
  )
}

/** A roomy text box to explain the style, with what is left to write. */
function Describe({ label, value, placeholder, autoFocus, onChange }: { label: string; value: string; placeholder: string; autoFocus?: boolean; onChange: (v: string) => void }) {
  return (
    <label className="ai-describe">{label}
      <textarea rows={6} value={value} maxLength={DESCRIBE_MAX} placeholder={placeholder} autoFocus={autoFocus}
        onChange={e => { onChange(e.target.value); grow(e.target) }} ref={el => { if (el) grow(el) }} />
      <small className="muted">{value.length}/{DESCRIBE_MAX}</small>
    </label>
  )
}

const OTHER = '__outro__'
/** The box grows with the text, so long descriptions stay readable without scrolling inside it. */
const grow = (el: HTMLTextAreaElement) => { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight + 2, 480)}px` }
