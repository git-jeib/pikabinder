import { Current } from './Zap'
import type { P } from './bolts'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Pick } from './Edit'
import { Eye, EyeOff } from 'lucide-react'
import { Slide } from './Slide'
import { cost, masked, MONEY, type Money } from './saved'
import type { Point } from './market'

const RANGES = [['1M', 1, 'in the last month'], ['3M', 3, 'in the last 3 months'], ['6M', 6, 'in the last 6 months'], ['1Y', 12, 'in the last year'], ['All', 0, '']] as const
// above the line there's room for Pikachu, and at the end of it too
const TOP = 30, LOW = 26, SIDE = 16
const at = (day: string) => Date.parse(day) // days are counted in UTC, so none is longer than another
const week = (day: string) => Math.floor(at(day) / 6048e5) // Thursday to Wednesday
const date = (day: string, year = true) => new Date(at(day)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(year && { year: 'numeric' }) })
const back = (day: string, months: number) => { const d = new Date(at(day)), n = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - months); d.setUTCDate(Math.min(n, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString().slice(0, 10) }

// round amounts between the lowest and the highest, for the side of the graph
function rounds(low: number, high: number, most: number) {
  const least = (high - low) / most, ten = 10 ** Math.floor(Math.log10(least)), step = [1, 2, 2.5, 5, 10].map(n => n * ten).find(n => n >= least)!
  const out: number[] = []
  for (let n = Math.ceil(low / step); n * step <= high; n++) out.push(n * step)
  return out.map(n => [n, n.toLocaleString('en-US', { maximumFractionDigits: step < 1 ? 2 : step % 1 ? 1 : 0 })] as const)
}

// how steep a line through all points is at each of them, so it never goes higher or lower than they do
const bends = (p: number[][]) => {
  const s = p.slice(1).map((b, i) => (b[1] - p[i][1]) / (b[0] - p[i][0]))
  return p.map((_, i) => i === 0 ? s[0] : i === s.length ? s[i - 1] : s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]))
}
// the space between the line and the bottom
const under = (d: string, p: number[][], H: number) => `${d}V${H - 1}H${p[0][0]}Z`

// how high that line is at one place
function level(p: number[][], m: number[], x: number) {
  let i = 1
  while (i < p.length - 1 && p[i][0] < x) i++
  const [a, b] = p[i - 1], [c, d] = p[i], h = c - a, t = Math.max(0, Math.min(1, (x - a) / h)), u = 1 - t
  return b * u * u * (1 + 2 * t) + m[i - 1] * h * t * u * u + d * t * t * (3 - 2 * t) - m[i] * h * t * t * u
}
// like a chart in a terminal: every column of COL wide has one height, and heights go in rows of ROW
const COL = 9, ROW = 8, snap = (y: number) => Math.round(y / ROW) * ROW
type Steps = { from: number; wide: number; y: number[] }
function steps(p: number[][]): Steps {
  const m = bends(p), from = p[0][0], all = p.at(-1)![0] - from, n = Math.max(2, Math.round(all / COL)), wide = all / n
  return { from, wide, y: Array.from({ length: n }, (_, i) => snap(level(p, m, i === n - 1 ? from + all : from + wide * (i + 0.5)))) }
}
const stepAt = ({ from, wide, y }: Steps, x: number) => y[Math.max(0, Math.min(y.length - 1, Math.floor((x - from) / wide)))]
// the line through them, with small round corners like ╭ and ╯
const stairs = ({ from, wide }: Steps, y: number[]) => y.reduce((d, b, i) => {
  const a = y[i - 1], x = from + wide * i
  if (!i) return `M${from} ${b}`
  if (a === b) return d
  const r = Math.min(3, Math.abs(b - a) / 2) * Math.sign(b - a), k = Math.abs(r)
  return `${d}H${x - k}Q${x} ${a} ${x} ${a + r}V${b - r}Q${x} ${b} ${x + k} ${b}`
}, '') + `H${from + wide * y.length}`

// the fill under the line is shaded like ▓▒░ in a terminal: square pixels, with less of them in every band further down
const PIX = 4, FADE = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const pixels = (H: number) => Array.from({ length: Math.ceil(H / PIX) }, (_, row) => {
  const left = Math.ceil((1 - (row * PIX - TOP) / (H - TOP)) * 6) / 6 - 0.08
  return [0, 1, 2, 3].filter(col => left * 1.05 > (FADE[(row % 4) * 4 + col] + 1) / 16).map(col => `M${col * PIX} ${row * PIX}h${PIX}v${PIX}h-${PIX}z`).join('')
}).join('')

// what all my cards are worth together, day by day. It lies above the binder
// veiled: the prices are hidden. onVeil: the switch for it, only on my own devices
export function Worth({ veiled, onVeil, out, tall, box: free, below, points, money, onMoney, onClose }: { veiled?: boolean; onVeil?: () => Promise<boolean>; out: boolean; tall: number; box?: [number, number]; below?: number; points: Point[]; money: Money; onMoney: (m: Money) => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false), [stuck, setStuck] = useState(false)
  const [range, setRange] = useState(0), [on, setOn] = useState<number | null>(null), [w, setW] = useState(0), box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(box.current!); return () => o.disconnect() }, [])
  // the binder lies below, its top still shows: scroll or swipe to get there
  // phones: it fits between the logo and the buttons, which stay around the binder (free: from where, how high)
  const H = free ? Math.max(110, Math.min(420, free[1] - 178)) : Math.max(100, Math.min(560, tall - (below ?? 66) - 264)) // below: where the menu ends
  const page = useRef<HTMLElement>(null), pull = useRef(0)
  useEffect(() => {
    if (!out) return
    const el = page.current!, now = getComputedStyle(el), away = pull.current > 0 ? 200 : -Math.max(260, innerHeight * 0.45)
    const slide = el.animate([{ transform: now.transform, opacity: now.opacity }, { transform: `translateY(${away}px)`, opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' })
    return () => slide.cancel()
  }, [out])
  useEffect(() => {
    if (out) return
    const el = page.current!, desk = document.querySelector<HTMLElement>('.desk')!, area = desk.querySelector<HTMLElement>('.area')!, menu = () => document.querySelector('[role=menu]')
    let from: PointerEvent | null = null, roll = 0, rolled = 0
    pull.current = 0
    // the graph follows the finger, and going up so does the binder
    const move = (y: number) => {
      pull.current = y
      el.style.transform = y ? `translateY(${y}px)` : ''; el.style.opacity = y ? String(Math.max(0.15, 1 - Math.abs(y) / 420)) : ''
      // straight on the binder, not as a variable: then the browser would look at every card again at each step
      area.style.translate = y ? `0 ${Math.min(0, y)}px` : ''; if (desk.hasAttribute('data-drag') !== !!y) desk.toggleAttribute('data-drag', !!y)
    }
    const free = () => { area.style.translate = ''; desk.removeAttribute('data-drag') }
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || menu() || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      if (e.timeStamp - rolled > 200 || e.deltaY < 0) roll = 0
      rolled = e.timeStamp
      if ((roll += Math.max(0, e.deltaY)) > 40) onClose()
    }
    const down = (e: PointerEvent) => { from = e.pointerType !== 'mouse' && e.isPrimary && !menu() ? e : null }
    const drag = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.pointerId) return
      const x = e.clientX - from.clientX, y = e.clientY - from.clientY
      if (!pull.current) {
        if (Math.abs(x) > 12 && Math.abs(x) >= Math.abs(y)) from = null // along the graph: that reads the days
        if (Math.abs(y) < 12 || Math.abs(y) < Math.abs(x) * 1.3) return
        setOn(null)
      }
      move(y || 1)
    }
    const up = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.pointerId) return
      const y = pull.current, fast = Math.abs(y) / Math.max(1, e.timeStamp - from.timeStamp)
      from = null
      if (!y) return
      free()
      if (e.type === 'pointerup' && (Math.abs(y) > 80 || (Math.abs(y) > 30 && fast > 0.4))) return onClose()
      el.animate([{ transform: `translateY(${y}px)`, opacity: el.style.opacity }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' })
      move(0)
    }
    addEventListener('wheel', wheel, { passive: true }); addEventListener('pointerdown', down); addEventListener('pointermove', drag); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    return () => { free(); removeEventListener('wheel', wheel); removeEventListener('pointerdown', down); removeEventListener('pointermove', drag); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }
  }, [onClose, out])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role=menu],[role=dialog]')) onClose() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
  const [, months, words] = RANGES[range], last = points.at(-1)!, begin = months ? back(last.day, months) : ''
  // up to 3 months go by day, longer by week: where it starts, the last day of each week, and today
  const long = !months || months > 3
  const seen = useMemo(() => points.filter(p => p.day >= begin).filter((p, i, all) => !long || !i || i === all.length - 1 || week(p.day) !== week(all[i + 1].day)), [points, begin, long]), first = seen[0], many = seen.length > 1 && !veiled
  const { xy, lines, left } = useMemo(() => {
    const v = seen.map(p => p.value), low = Math.min(...v), high = Math.max(...v), a = at(seen[0].day), all = at(seen.at(-1)!.day) - a
    const y = (n: number) => high > low ? TOP + (high - n) / (high - low) * (H - TOP - LOW) : H / 2
    const lines = high > low ? rounds(low, high, Math.max(2, Math.floor(H / 74))).map(([n, text]) => ({ y: y(n), text })) : []
    const left = lines.length ? 12 + 6.8 * Math.max(...lines.map(l => l.text.length)) : 0
    return { lines, left, xy: seen.map(p => [all ? left + (at(p.day) - a) / all * (w - SIDE - left) : w - SIDE, y(p.value)]) }
  }, [seen, w, H])
  // the yellow dot on the line, with its glow
  const ball = useRef<SVGCircleElement>(null), glow = useRef<SVGCircleElement>(null), sliding = useRef(false)
  const place = useCallback((x: number, y: number) => { for (const c of [ball, glow]) { c.current?.setAttribute('cx', String(x)); c.current?.setAttribute('cy', String(y)) } }, [])
  // another time or currency: the line turns into the new one, 150ms ease in
  const dust = useMemo(() => pixels(H), [H])
  const track = useMemo(() => xy.length > 1 ? steps(xy) : null, [xy]), drawn = track ? stairs(track, track.y) : ''
  const wave = useRef<SVGPathElement>(null), fill = useRef<SVGPathElement>(null), was = useRef<{ w: number; H: number; y: number[] } | null>(null)
  useLayoutEffect(() => {
    const old = was.current, line = wave.current
    if (!line || !track) { was.current = null; return }
    const to = track.y, end = xy.at(-1)!, top = to.length - 1
    was.current = { w, H, y: to }
    if (!old || old.w !== w || old.H !== H || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0, start = 0
    const draw = (now: number) => {
      start ||= now
      const t = Math.min(1, (now - start) / 150), k = t * t
      const y = t < 1 ? to.map((v, i) => { const o = old.y[Math.round(i / top * (old.y.length - 1))]; return snap(o + (v - o) * k) }) : to
      was.current = { w, H, y }
      const d = stairs(track, y)
      line.setAttribute('d', d); fill.current?.setAttribute('d', under(d, xy, H))
      sliding.current = t < 1
      if (ball.current?.dataset.end) place(end[0], y[top])
      if (t < 1) frame = requestAnimationFrame(draw)
    }
    draw(performance.now())
    return () => { sliding.current = false; cancelAnimationFrame(frame) }
  }, [xy, track, w, H, place])
  const here = on === null ? null : Math.min(on, seen.length - 1), dot = xy[here ?? xy.length - 1]
  // the dot glides along the line to where I point, the fill and the box go with it
  const hair = useRef<SVGPathElement>(null), sofar = useRef<SVGRectElement>(null), tag = useRef<HTMLDivElement>(null), spot = useRef<{ x: number; off: number; xy: number[][] } | null>(null)
  const shown = useRef<number | null>(null)
  if (here !== null) shown.current = here
  const told = shown.current === null ? null : Math.min(shown.current, seen.length - 1), aim = dot[0]
  useLayoutEffect(() => {
    if (!track || !w) { spot.current = null; return }
    const box = tag.current?.offsetWidth ?? 0, off = aim > w - 190 ? -box - 34 : 34, old = spot.current
    const now = old && old.xy === xy && !matchMedia('(prefers-reduced-motion: reduce)').matches ? old : { x: aim, off, xy }
    // the box starts on its own side when it comes up
    if (tag.current && !tag.current.style.left) now.off = off
    spot.current = now
    const put = () => {
      const y = stepAt(track, now.x), rest = here === null && now.x === aim
      if (!(rest && sliding.current)) place(now.x, y)
      hair.current?.setAttribute('d', `M${now.x} 1V${H - 1}`)
      sofar.current?.setAttribute('width', String(rest ? w : now.x))
      if (tag.current) { tag.current.style.left = `${now.x + now.off}px`; tag.current.style.top = `${Math.max(0, Math.min(H - 62, y + 6))}px` }
    }
    let frame = 0, last = performance.now()
    const go = (time: number) => {
      const past = Math.min(50, Math.max(0, time - last)), k = 1 - Math.exp(-past / 45)
      last = time
      now.x += (aim - now.x) * k; now.off += (off - now.off) * k
      if (Math.abs(aim - now.x) < 0.3 && Math.abs(off - now.off) < 0.3) { now.x = aim; now.off = off }
      frame = now.x === aim && now.off === off ? 0 : requestAnimationFrame(go)
      put()
    }
    put()
    if (now.x !== aim || now.off !== off) frame = requestAnimationFrame(go)
    return () => cancelAnimationFrame(frame)
  }, [here, aim, xy, track, w, H, place])
  // the line as points, for the electricity on it
  const wired = useMemo((): P[] => track ? track.y.flatMap((y, i): P[] => { const x = track.from + track.wide * i, a = track.y[i - 1] ?? y, n = Math.floor(Math.abs(y - a) / ROW); return [...Array.from({ length: n }, (_, k): P => [x, a + (y - a) * k / n]), [x, y], [x + track.wide / 2, y]] }) : [], [track])
  const say = (n: number) => cost(Math.round(n * (money === 'JPY' ? 1 : 100)) / (money === 'JPY' ? 1 : 100), money)
  const by = last.value - first.value, sign = by < 0 ? '−' : '+'
  // a shorter history than the chosen time says since when
  const since = months && points[0].day <= begin ? words : `since ${date(first.day)}`
  const point = (e: React.PointerEvent) => { const x = e.clientX - box.current!.getBoundingClientRect().left; let n = 0; xy.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(xy[n][0] - x)) n = i }); setOn(n) }
  return (
    <section ref={page} className="sum" style={free ? { top: free[0], bottom: tall - free[0] - free[1] } : below ? { top: below } : undefined} inert={out} aria-label="What the caught cards are worth">
          <div className="big"><b>{veiled ? masked(money) : say(here === null ? last.value : seen[here].value)}</b>{!veiled && <Pick label="Currency" value={money} all={MONEY} onPick={onMoney} />}
            {onVeil && <button className="eye" aria-label="Hide prices" aria-pressed={!!veiled} title={veiled ? 'Show prices' : 'Hide prices for everyone'} disabled={busy} onClick={() => { setBusy(true); setStuck(false); setOn(null); onVeil().then(ok => { setBusy(false); setStuck(!ok) }) }}>{veiled ? <EyeOff /> : <Eye />}</button>}</div>
          <p className="change-by" key={range}>{stuck ? 'Didn’t work, try again' : veiled ? 'Prices are hidden' : here !== null ? date(seen[here].day) : many ? <><b className={by < 0 ? 'down' : ''}>{sign}{say(Math.abs(by))}{first.value > 0 && ` (${sign}${Math.abs(by / first.value * 100).toFixed(1)}%)`}</b> {since}</> : null}</p>
          <div className="plot" ref={box} role="slider" tabIndex={many ? 0 : -1} aria-label={`Value by ${long ? 'week' : 'day'}`} aria-valuemin={0} aria-valuemax={seen.length - 1} aria-valuenow={here ?? seen.length - 1} aria-valuetext={veiled ? 'Hidden' : `${date(seen[here ?? seen.length - 1].day)}: ${say((here === null ? last : seen[here]).value)}`}
            onPointerDown={e => { if (many) point(e) }} onPointerMove={e => { if (many && !pull.current) point(e) }} onPointerLeave={() => setOn(null)} onPointerCancel={() => setOn(null)} onBlur={() => setOn(null)}
            onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d && many) { e.preventDefault(); setOn(Math.max(0, Math.min(seen.length - 1, (here ?? seen.length - 1) + d))) } }}>
            {w > 0 && <svg width={w} height={H} aria-hidden>
              {many && lines.length > 0 ? <>
                <path className="grid-line" d={lines.map(l => `M${left} ${l.y}H${w - SIDE}`).join('')} />
                {lines.map(l => <text key={`${range} ${money} ${l.text}`} x={left - 8} y={l.y + 4} textAnchor="end">{l.text}</text>)}
              </> : <path className="grid-line" d={veiled ? `M1 1H${w - 1}V${H - 1}H1Z${[1, 2, 3].map(i => `M1 ${H * i / 4}H${w - 1}`).join('')}${Array.from({ length: Math.max(0, Math.round(w / 40) - 1) }, (_, i) => `M${w * (i + 1) / Math.round(w / 40)} 1V${H - 1}`).join('')}` : `M0 ${H / 2}H${w}`} />}
              {many && <path ref={hair} className={here === null ? 'hair' : 'hair on'} />}
              {many && <>
                <defs>
                  <pattern id="dust" width={PIX * 4} height={H} patternUnits="userSpaceOnUse"><path d={dust} /></pattern>
                  <linearGradient id="volt" gradientUnits="userSpaceOnUse" x1={left} y1="0" x2={w} y2="0"><stop stopColor="#7a3dff" /><stop offset=".5" stopColor="#2f9bff" /><stop offset="1" stopColor="#5fd6ff" /></linearGradient>
                  <clipPath id="so-far"><rect ref={sofar} width={w} height={H} /></clipPath>
                  <path ref={fill} id="worth-fill" d={under(drawn, xy, H)} /><path ref={wave} id="worth-line" d={drawn} />
                </defs>
                <use href="#worth-line" className="wave later" />
                <g clipPath="url(#so-far)"><use href="#worth-fill" className="dusty" /><use href="#worth-line" className="wave halo" /><use href="#worth-line" className="wave" /><use href="#worth-line" className="wave core" /></g>
              </>}
              {many && !veiled && <Current line={wired} dot={ball} />}
              {!veiled && <><circle ref={glow} className="dotglow" cx={dot[0]} cy={dot[1]} r="10" />
              <circle ref={ball} data-end={here === null || undefined} cx={dot[0]} cy={dot[1]} r="5" /></>}
            </svg>}
            {told !== null && many && <div ref={tag} className={here === null ? 'tag' : 'tag on'} aria-hidden><span>{date(seen[told].day)}</span><b>{say(seen[told].value)}</b></div>}
          </div>
          <div className="ranges"><Slide label="Time" all={RANGES.map(([r]) => r)} value={RANGES[range][0]} onPick={v => { setRange(RANGES.findIndex(([r]) => r === v)); setOn(null) }} /></div>
    </section>
  )
}
