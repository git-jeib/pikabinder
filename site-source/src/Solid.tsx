import { useEffect, useRef, useState } from 'react'
import type { Grade } from './saved'
import { pattern } from './foil'
import { holo } from './holo'
import { slow } from './slow'
import { FLY_MS, OUT_MS } from './settings'
import { drawBack } from './wear'
import { light as lighter, round, useCut } from './cut'
import { etch, foil as rainbow, gloss, type Light } from './gloss'

// the other side, with the marks of its condition
function Back({ id, grade, wait }: { id: string; grade?: Grade | null; wait: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let on = true
    const t = setTimeout(() => drawBack(canvas.current!, id, grade, () => on), wait) // when it has landed, so the flight stays smooth
    return () => { on = false; clearTimeout(t) }
  }, [id, grade]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} />
}

const CARD = 63 / 88, MOST = 4
// a card with real thickness: it leans to the pointer or finger, light slides over it and foil cards get their colors. Left alone it sways a little
export function Solid({ src: link, alt, foil, real, id, rear: behind, grade, over, away, like, onZoom, onSwipe, onError }: { onSwipe: () => void; onZoom: (in_: boolean) => void; src: string; alt: string; foil?: string; real?: string[]; id?: string; rear?: string; grade?: Grade | null; over: boolean; away: boolean; like: HTMLElement | null; onError: () => void }) {
  // the small picture that's already in the binder stands in until the sharp one is ready
  const quick = lighter(link, 0), [sharp, setSharp] = useState(quick === link)
  // slow phones: only the small one while it flies. The big one is loaded and unpacked after that, and then they swap
  const [landed, setLanded] = useState(() => quick === link || !slow())
  const whole = useCut(link), src = landed ? whole : quick, rear = useCut(behind)
  useEffect(() => {
    if (landed || !whole) return
    let on = true
    const go = () => { if (on) setLanded(true) }
    const t = setTimeout(() => { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.src = whole; i.decode().then(go, go) }, OUT_MS + FLY_MS + 250)
    return () => { on = false; clearTimeout(t) }
  }, [landed, whole])
  const [where, kind] = real ?? [], shine = useRef<HTMLDivElement>(null), light = useRef<ReturnType<typeof holo>>(null)
  // slow phones: just the card, its light and holo only come when it's touched
  const [lively, setLively] = useState(() => !slow()), awake = useRef(lively)
  awake.current = lively
  const solid = useRef<HTMLDivElement>(null), leaves = useRef(away)
  leaves.current = away
  // the light on both sides. It's only drawn on the side u see, or on both while the card turns
  const side = useRef({ over, at: -Infinity }), shape = useRef(CARD)
  if (side.current.over !== over) side.current = { over, at: performance.now() }
  // the picture in the binder is the same one, so its shape is known before this one is there
  const [ar, setAr] = useState(() => like instanceof HTMLImageElement && like.naturalWidth ? like.naturalWidth / like.naturalHeight : CARD)
  shape.current = ar
  const card = ar > 0.67 && ar < 0.76 // stickers and coins are no cards: no edge, no gloss

  useEffect(() => {
    if (!card || !kind || !lively) return
    const made = holo(shine.current!.appendChild(document.createElement('canvas')), where ?? '', kind)
    light.current = made
    return () => { light.current = null; made.end() }
  }, [card, where, kind, lively])

  useEffect(() => {
    const el = solid.current!, hold = el.parentElement!
    const quiet = matchMedia('(prefers-reduced-motion:reduce)').matches
    let aim: [number, number] | null = null, x = 0, y = 0, frame = 0
    // zoom: how much bigger, and how far it's moved; at: where it is now on its way there
    const zoom = { k: 1, x: 0, y: 0 }, at = { k: 1, x: 0, y: 0 }, room = hold.closest<HTMLElement>('.taken')!, fingers = new Map<number, PointerEvent>()
    let big = false
    const set = (k: number, px: number, py: number) => {
      k = Math.max(1, Math.min(MOST, k))
      if (k < 1.04) { k = 1; px = py = 0 }
      const mx = (hold.offsetWidth * k) / 2, my = (hold.offsetHeight * k) / 2 // the card never leaves the screen
      Object.assign(zoom, { k, x: Math.max(-mx, Math.min(mx, px)), y: Math.max(-my, Math.min(my, py)) })
      if (big !== k > 1) { big = k > 1; onZoom(big) }
    }
    // zoom in on one point, so what's under the pointer or between the fingers stays there
    const mid = () => { const r = hold.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }
    const into = (k: number, cx: number, cy: number) => { const [mx, my] = mid(), q = Math.max(1, Math.min(MOST, k)) / zoom.k; set(k, cx - mx - (cx - mx - zoom.x) * q, cy - my - (cy - my - zoom.y) * q) }
    const start = performance.now(), lights = new Map<HTMLCanvasElement, Light>()
    let last = start, wrote = '', drew = false
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick)
      // left alone it only sways very slowly: every second picture of the screen is enough, nobody can see the difference
      const still = !aim && zoom.k === 1 && Math.abs(at.k - 1) < 0.0005 && Math.hypot(at.x, at.y) < 0.05, dt = t - last
      if (still && !leaves.current && dt < 28) return
      const lazy = slow(), turns = t - side.current.at < 900
      if (lazy && still && !leaves.current && !turns && awake.current === drew && Math.hypot(x, y) < 0.004) return // nothing changes
      last = t
      const steps = Math.min(6, dt / 16.7), ease = (k: number) => 1 - (1 - k) ** steps // just as fast on a slow screen
      const s = (t - start) / 1000, soft = Math.min(1, s / 2) // still flat while it flies in
      const [ax, ay] = quiet || (lazy && !aim) ? [0, 0] : aim ?? [Math.sin(s * 0.8) * 0.3 * soft, Math.cos(s * 0.62) * 0.22 * soft]
      x += (ax - x) * ease(0.12); y += (ay - y) * ease(0.12)
      for (const [k, v] of [['--x', x], ['--y', y], ['--tilt', Math.min(1, Math.hypot(x, y))]] as const) el.style.setProperty(k, v.toFixed(4))
      drew = awake.current
      light.current?.draw(x, y)
      if (drew) for (const c of el.querySelectorAll<HTMLCanvasElement>('canvas.gloss,canvas.foil,canvas.pale')) {
        if (!turns && !!c.closest('.rearface') !== side.current.over) continue
        if (!lights.has(c)) lights.set(c, (c.matches('.gloss') ? gloss : c.matches('.foil') ? rainbow : etch)(c))
        lights.get(c)!(x, y, shape.current)
      }
      if (leaves.current && zoom.k > 1) set(1, 0, 0) // small again on its way back
      for (const p of ['k', 'x', 'y'] as const) at[p] += (zoom[p] - at[p]) * (quiet ? 1 : ease(0.3))
      const now = `${at.x.toFixed(2)}px ${at.y.toFixed(2)}px ${at.k.toFixed(4)}`
      if (now !== wrote) { wrote = now; el.style.setProperty('--lean', (1 / at.k).toFixed(3)); el.style.translate = `${at.x.toFixed(2)}px ${at.y.toFixed(2)}px`; el.style.scale = at.k.toFixed(4) }
    }
    frame = requestAnimationFrame(tick)
    const down = (e: PointerEvent) => { if (el.contains(e.target as Node)) setLively(true); if (!fingers.size) moved = 0; if ((e.target as HTMLElement).closest('.edit,.priced,button')) return; fingers.set(e.pointerId, e)
      if (fingers.size > 1) drop(); else if (e.pointerType !== 'mouse' && zoom.k === 1 && !leaves.current && !room.classList.contains('edits')) pull = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, speed: 0, at: e.timeStamp } }
    let moved = 0
    // a swipe down with one finger puts the card back: it comes along with the finger. Not when it's bigger, then the finger moves it around
    let pull: { id: number; x: number; y: number; on: boolean; speed: number; at: number } | null = null
    const drop = () => { if (pull?.on && zoom.k === 1) zoom.x = zoom.y = 0; pull = null }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !e.buttons) fingers.delete(e.pointerId) // let go outside the window
      const was = fingers.get(e.pointerId)
      if (was) {
        const dx = e.clientX - was.clientX, dy = e.clientY - was.clientY
        moved += Math.hypot(dx, dy)
        const other = [...fingers.values()].find(o => o.pointerId !== e.pointerId)
        fingers.set(e.pointerId, e)
        if (other) {
          const far = (a: PointerEvent) => Math.hypot(a.clientX - other.clientX, a.clientY - other.clientY)
          moved = 99; aim = null
          into(zoom.k * (far(e) / Math.max(1, far(was))), (e.clientX + other.clientX) / 2, (e.clientY + other.clientY) / 2)
          if (zoom.k > 1) set(zoom.k, zoom.x + dx / 2, zoom.y + dy / 2)
          return
        }
        if (zoom.k > 1) set(zoom.k, zoom.x + dx, zoom.y + dy)
        else if (pull?.id === e.pointerId) {
          const px = e.clientX - pull.x, py = e.clientY - pull.y
          if (!pull.on && Math.hypot(px, py) > 10) { if (py > Math.abs(px) * 1.2) pull.on = true; else pull = null } // sideways or up only tilts it
          if (pull?.on) {
            pull.speed = dy / Math.max(1, e.timeStamp - pull.at); aim = null
            zoom.x = px * 0.4; zoom.y = Math.max(0, py)
          }
          if (pull) pull.at = e.timeStamp
          if (pull?.on) return
        }
      }
      if (!hold.contains(e.target as Node)) { aim = null; return }
      const r = (zoom.k > 1 ? room : hold).getBoundingClientRect(), c = (v: number) => Math.max(-1, Math.min(1, v))
      aim = [c(((e.clientX - r.left) / r.width) * 2 - 1), c(((e.clientY - r.top) / r.height) * 2 - 1)]
    }
    const rest = () => { aim = null }
    const up = (e: PointerEvent) => {
      if (pull?.id === e.pointerId) {
        const far = e.clientY - pull.y, gone = pull.on && e.type === 'pointerup' && (far > 110 || (far > 40 && pull.speed > 0.5 && e.timeStamp - pull.at < 80))
        drop()
        if (gone) onSwipe()
      }
      fingers.delete(e.pointerId); if (e.pointerType !== 'mouse') rest()
    }
    // after dragging or pinching the finger comes up: that's not a click
    // zoomed in, two taps make it small again. So one tap waits a moment before it flips the card
    let tap = 0
    const click = (e: MouseEvent) => {
      const dragged = moved > 8; moved = 0
      if (!e.detail) return // from the keyboard, or the tap that waited
      const twice = zoom.k > 1 && !dragged && el.contains(e.target as Node)
      if (dragged || twice) { e.stopPropagation(); e.preventDefault() }
      if (!twice) return
      if (tap) { clearTimeout(tap); tap = 0; set(1, 0, 0) } else { const on = e.target as HTMLElement; tap = window.setTimeout(() => { tap = 0; on.click() }, 280) }
    }
    const wheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.edit,.priced')) return
      e.preventDefault()
      into(zoom.k * Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * (e.ctrlKey ? 0.012 : 0.0028)), e.clientX, e.clientY)
    }
    const on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up } as unknown as Record<string, EventListener>
    for (const k in on) room.addEventListener(k, on[k])
    room.addEventListener('pointerleave', rest); room.addEventListener('click', click, true); room.addEventListener('wheel', wheel, { passive: false })
    return () => { clearTimeout(tap); cancelAnimationFrame(frame); for (const k in on) room.removeEventListener(k, on[k]); room.removeEventListener('pointerleave', rest); room.removeEventListener('click', click, true); room.removeEventListener('wheel', wheel) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const part = foil && /reverse/i.test(foil) ? 'around' : ''
  return (
    <div ref={solid} className={`solid ${card ? 'card' : ''}`} style={{ aspectRatio: ar, ...(round.has(link) && { '--round': round.get(link) }), ...(ar >= CARD ? { width: '100%' } : { height: '100%' }) }}>
      {card && <i className="under" />}
      <div className={`turn ${over ? 'over' : ''}`}>
      {card && <><i className="edge" /><i className="edge" /><i className="edge" /></>}
      {behind ? <div className="face rearface" style={round.has(behind) ? { '--round': round.get(behind) } as React.CSSProperties : undefined}><img src={landed || over ? rear : undefined} alt="" referrerPolicy="no-referrer" draggable={false} />{card && lively && <canvas className="gloss" />}</div> : id && <div className="face rearface">{lively && <Back id={id} grade={grade} wait={slow() ? 0 : 950} />}{card && lively && <canvas className="gloss" />}</div>}
      <div className="face">
        <img src={src} alt={alt} referrerPolicy="no-referrer" draggable={false} decoding={quick === link ? 'sync' : 'async'} style={sharp ? undefined : { background: `url("${quick}") 0 0/100% 100%` }} onError={() => { if (landed) onError(); else setLanded(true) }}
          onLoad={e => { const i = e.currentTarget; setAr(i.naturalWidth / i.naturalHeight); if (!sharp && landed) i.decode().catch(() => {}).then(() => setSharp(true)) }} />
        {/* the real holo of this card: it only shines where the printed one does */}
        {card && kind && lively && <div ref={shine} className={`holo ${where ? '' : part}`} />}
        {card && foil && !kind && lively && <>
          <canvas className={`foil ${part}`} />
          {/* the texture of this very card: only the fine bright details of its picture are left over (its sparkles, lines and stars), and those catch the light */}
          <svg className="none" aria-hidden><filter id="fine" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0" result="gray" /><feGaussianBlur stdDeviation="4" />
            <feComponentTransfer result="soft"><feFuncR type="linear" slope="-1" intercept="1" /><feFuncG type="linear" slope="-1" intercept="1" /><feFuncB type="linear" slope="-1" intercept="1" /></feComponentTransfer>
            <feComposite in="gray" in2="soft" operator="arithmetic" k2=".5" k3=".5" />
            <feComponentTransfer><feFuncR type="linear" slope="7" intercept="-3.68" /><feFuncG type="linear" slope="7" intercept="-3.68" /><feFuncB type="linear" slope="7" intercept="-3.68" /></feComponentTransfer>
          </filter></svg>
          <div className={`etch ${part}`}><b><img src={src} alt="" referrerPolicy="no-referrer" draggable={false} /></b><canvas className="pale" /></div>
          {pattern(foil) && <div className={`print ${part}`}><b style={pattern(foil)}><canvas className="foil" /></b></div>}
        </>}
        {card && lively && <canvas className="gloss" />}
      </div>
      </div>
    </div>
  )
}
