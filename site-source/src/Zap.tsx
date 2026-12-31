import { useEffect, useRef } from 'react'
import { calm, piece, rand, shape, strike, wire, type P, type Strike } from './bolts'

// electricity on the graph: in bursts it shoots over the line up to the dot
export function Current({ line, dot }: { line: P[]; dot: React.RefObject<SVGCircleElement | null> }) {
  const box = useRef<SVGGElement>(null)
  useEffect(() => {
    if (calm() || line.length < 2) return
    const w = wire(line, 3), run = box.current!
    const paint = (g: SVGGElement, d: (wide: number) => string, wide: number[]) => wide.forEach((n, i) => g.children[i].setAttribute('d', d(n)))
    let frame = 0, last = 0, next = performance.now() + 500, left = 0, now0 = 0, on: Strike | null = null
    const go = (now: number) => {
      frame = requestAnimationFrame(go)
      if (now - last < 33 || !dot.current || box.current!.closest('[inert]')) return
      last = now
      const x = +dot.current.getAttribute('cx')!
      // where the dot is on the line
      let end = w.length - 1
      if (x < w[end].at[0] - 1) { end = w.findIndex(p => p.at[0] >= x); if (end < 0) end = w.length - 1 }
      if (!on && now > next && end > 8) {
        if (!left) left = Math.floor(rand(1, 4))
        on = strike(w, Math.max(0, end - rand(120, 260)), end, 3.5); now0 = now
      }
      if (on) {
        const head = (now - now0) / 1000 * 1100 + 25, part = piece(on, head - 75, head)
        paint(run, n => shape(part, n * rand(0.8, 1.2), 0.3), [6, 2.6, 1.1]); run.style.opacity = '1'
        if (head > on.long + 40) { on = null; run.style.opacity = '0'; next = now + (--left ? rand(40, 130) : rand(700, 1500)) }
      }
    }
    frame = requestAnimationFrame(go)
    return () => cancelAnimationFrame(frame)
  }, [line, dot])
  return <g className="volts" ref={box} opacity="0"><path /><path /><path /></g>
}
