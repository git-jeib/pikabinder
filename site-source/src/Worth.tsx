import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Pick } from './Edit'
import { cost, MONEY, type Money } from './saved'
import type { Point } from './market'

const RANGES = [['1M', 1, 'in the last month'], ['3M', 3, 'in the last 3 months'], ['6M', 6, 'in the last 6 months'], ['1Y', 12, 'in the last year'], ['All', 0, '']] as const
const TOP = 24, LOW = 24, SIDE = 8
const at = (day: string) => Date.parse(day) // days are counted in UTC, so none is longer than another
const date = (day: string, year = true) => new Date(at(day)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(year && { year: 'numeric' }) })
const back = (day: string, months: number) => { const d = new Date(at(day)), n = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - months); d.setUTCDate(Math.min(n, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString().slice(0, 10) }

// a smooth line through all points that never goes higher or lower than they do
function smooth(p: number[][]) {
  const s = p.slice(1).map((b, i) => (b[1] - p[i][1]) / (b[0] - p[i][0]))
  const m = p.map((_, i) => i === 0 ? s[0] : i === s.length ? s[i - 1] : s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]))
  return p.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = p[i - 1], w = (x - a) / 3; return `C${a + w} ${b + m[i - 1] * w} ${x - w} ${y - m[i] * w} ${x} ${y}` }).join('')
}

// what all my cards are worth together, day by day. It lies above the binder
export function Worth({ out, tall, box: free, points, money, onMoney, onClose }: { out: boolean; tall: number; box?: [number, number]; points: Point[]; money: Money; onMoney: (m: Money) => void; onClose: () => void }) {
  const [range, setRange] = useState(0), [on, setOn] = useState<number | null>(null), [w, setW] = useState(0), box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(box.current!); return () => o.disconnect() }, [])
  // the binder lies below, its top still shows: scroll or swipe to get there
  // phones: it fits between the logo and the buttons, which stay around the binder (free: from where, how high)
  const H = free ? Math.max(90, Math.min(320, free[1] - 166)) : Math.max(100, Math.min(320, tall - 390))
  const page = useRef<HTMLElement>(null), pull = useRef(0)
  useEffect(() => {
    if (!out) return
    const el = page.current!, now = getComputedStyle(el), away = pull.current > 0 ? 200 : -Math.max(260, innerHeight * 0.45)
    const slide = el.animate([{ transform: now.transform, opacity: now.opacity }, { transform: `translateY(${away}px)`, opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' })
    return () => slide.cancel()
  }, [out])
  useEffect(() => {
    if (out) return
    const el = page.current!, desk = document.querySelector<HTMLElement>('.desk')!, menu = () => document.querySelector('[role=menu]')
    let from: PointerEvent | null = null, roll = 0, rolled = 0
    pull.current = 0
    // the graph follows the finger, and going up so does the binder
    const move = (y: number) => {
      pull.current = y
      el.style.transform = y ? `translateY(${y}px)` : ''; el.style.opacity = y ? String(Math.max(0.15, 1 - Math.abs(y) / 420)) : ''
      desk.style.setProperty('--drag', `${Math.min(0, y)}px`); desk.toggleAttribute('data-drag', !!y)
    }
    const free = () => { desk.style.removeProperty('--drag'); desk.removeAttribute('data-drag') }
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
  const seen = useMemo(() => points.filter(p => p.day >= begin), [points, begin]), first = seen[0], many = seen.length > 1
  const { xy, low, high } = useMemo(() => {
    const v = seen.map(p => p.value), low = Math.min(...v), high = Math.max(...v), a = at(seen[0].day), all = at(seen.at(-1)!.day) - a
    return { low, high, xy: seen.map(p => [all ? SIDE + (at(p.day) - a) / all * (w - 2 * SIDE) : w - SIDE, high > low ? TOP + (high - p.value) / (high - low) * (H - TOP - LOW) : H / 2]) }
  }, [seen, w, H])
  const here = on === null ? null : Math.min(on, seen.length - 1), dot = xy[here ?? xy.length - 1]
  const say = (n: number) => cost(Math.round(n * (money === 'JPY' ? 1 : 100)) / (money === 'JPY' ? 1 : 100), money)
  const by = last.value - first.value, sign = by < 0 ? '−' : '+'
  // a shorter history than the chosen time says since when
  const since = months && points[0].day <= begin ? words : `since ${date(first.day)}`
  const point = (e: React.PointerEvent) => { const x = e.clientX - box.current!.getBoundingClientRect().left; let n = 0; xy.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(xy[n][0] - x)) n = i }); setOn(n) }
  return (
    <section ref={page} className="sum" style={free && { top: free[0], bottom: tall - free[0] - free[1] }} inert={out} aria-label="What the caught cards are worth">
          <div className="big"><b>{say(here === null ? last.value : seen[here].value)}</b><Pick label="Currency" value={money} all={MONEY} onPick={onMoney} /></div>
          <p className="change-by">{here !== null ? date(seen[here].day) : many ? <><b className={by < 0 ? 'down' : ''}>{sign}{say(Math.abs(by))}{first.value > 0 && ` (${sign}${Math.abs(by / first.value * 100).toFixed(1)}%)`}</b> {since}</> : null}</p>
          <div className="plot" ref={box} role="slider" tabIndex={many ? 0 : -1} aria-label="Value by day" aria-valuemin={0} aria-valuemax={seen.length - 1} aria-valuenow={here ?? seen.length - 1} aria-valuetext={`${date((here === null ? last : seen[here]).day)}: ${say((here === null ? last : seen[here]).value)}`}
            onPointerDown={e => { if (many) point(e) }} onPointerMove={e => { if (many && !pull.current) point(e) }} onPointerLeave={() => setOn(null)} onPointerCancel={() => setOn(null)} onBlur={() => setOn(null)}
            onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d && many) { e.preventDefault(); setOn(Math.max(0, Math.min(seen.length - 1, (here ?? seen.length - 1) + d))) } }}>
            {w > 0 && <svg width={w} height={H} aria-hidden>
              {high > low ? [[TOP, high], [H - LOW, low]].map(([y, v]) => <g key={y}><path className="grid-line" d={`M0 ${y}H${w}`} /><text x={0} y={y === TOP ? y - 7 : y + 16}>{say(v)}</text></g>) : <path className="grid-line" d={`M0 ${H / 2}H${w}`} />}
              {here !== null && <path className="hair" d={`M${dot[0]} ${TOP}V${H - LOW}`} />}
              {many && <path className="wave" d={smooth(xy)} />}
              <circle cx={dot[0]} cy={dot[1]} r="5" />
            </svg>}
          </div>
          {many && <div className="days">{date(first.day, months !== 1)}</div>}
          <div className="ranges" role="group" aria-label="Time">{RANGES.map(([r], i) => <button key={r} aria-pressed={i === range} onClick={() => { setRange(i); setOn(null) }}>{r}</button>)}</div>
    </section>
  )
}
