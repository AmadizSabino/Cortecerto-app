import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'

/** Takes the photo with the device's camera (the laptop's webcam, or the phone's front camera). */
export default function Camera({ onShot, onFail, onCancel, facing = 'user' }: {
  onShot: (dataUrl: string) => void; onFail: () => void; onCancel: () => void
  /** user: the selfie camera; environment: the back camera, for the professional photographing a client. */
  facing?: 'user' | 'environment'
}) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const fail = useRef(onFail)
  fail.current = onFail

  useEffect(() => {
    let off = false
    navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then(s => {
        if (off) { s.getTracks().forEach(t => t.stop()); return }
        stream.current = s
        if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}) }
      })
      .catch(() => { if (!off) fail.current() })
    return () => { off = true; stream.current?.getTracks().forEach(t => t.stop()) }
  }, [facing])

  function shoot() {
    const v = video.current
    if (!v || !v.videoWidth) return
    const k = Math.min(1, 1024 / Math.max(v.videoWidth, v.videoHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k)
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
    onShot(c.toDataURL('image/jpeg', 0.85))
  }

  return (
    <div className={`ai-camera${facing === 'user' ? '' : ' back'}`}>
      <video ref={video} playsInline muted onLoadedData={() => setReady(true)} aria-label="Imagem da câmara" />
      <div className="actions">
        <button type="button" className="btn inline sm" onClick={shoot} disabled={!ready}><Icon name="camera" size={16} />{ready ? 'Tirar a foto' : 'A abrir a câmara…'}</button>
        <button type="button" className="btn ghost inline sm" onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  )
}
