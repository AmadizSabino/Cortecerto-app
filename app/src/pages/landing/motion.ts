import { useEffect, useRef, useState } from 'react'

/** True when the visitor asked their device for less motion: animations then show the end state at once. */
export function useReducedMotion(): boolean {
  const [q] = useState(() => typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null)
  const [reduce, setReduce] = useState(!!q?.matches)
  useEffect(() => {
    if (!q) return
    const on = () => setReduce(q.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [q])
  return reduce
}

/** `text` typed out letter by letter each time `key` changes. */
export function useTyped(text: string, key: string, reduce: boolean, msPerChar = 40): string {
  const [n, setN] = useState(text.length)
  useEffect(() => {
    if (reduce) { setN(text.length); return }
    setN(0)
    const id = setInterval(() => setN(v => { if (v >= text.length) { clearInterval(id); return v } return v + 1 }), msPerChar)
    return () => clearInterval(id)
  }, [key, text, reduce, msPerChar])
  return text.slice(0, n)
}

/** A number that eases to `value` when it changes. */
export function useCountUp(value: number, reduce: boolean, ms = 500): number {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    if (reduce) { from.current = value; setShown(value); return }
    const start = from.current, t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      const v = start + (value - start) * (1 - Math.pow(1 - p, 3))
      from.current = v; setShown(v)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, reduce, ms])
  return shown
}

/** Index of the element in `refs` closest to the middle of the screen, while the visitor scrolls. */
export function useActiveStep(count: number): [number, (i: number) => (el: HTMLElement | null) => void, (i: number) => void] {
  const [active, setActive] = useState(0)
  const els = useRef<(HTMLElement | null)[]>([])
  useEffect(() => {
    if (typeof IntersectionObserver !== 'function') return
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { const i = els.current.indexOf(e.target as HTMLElement); if (i >= 0) setActive(i) }
    }, { rootMargin: '-45% 0px -45% 0px' })
    els.current.slice(0, count).forEach(el => el && io.observe(el))
    return () => io.disconnect()
  }, [count])
  return [active, (i: number) => (el: HTMLElement | null) => { els.current[i] = el }, setActive]
}
