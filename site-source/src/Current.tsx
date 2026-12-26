// electricity that runs around the card u picked in the search
const W = 63, H = 88, ALL = 2 * (W + H)

// a point on the edge of the card, some way around it, pushed in or out a bit
function spot(way: number, out: number) {
  const d = ((way % ALL) + ALL) % ALL
  if (d < W) return [d, -out]
  if (d < W + H) return [W + out, d - W]
  if (d < 2 * W + H) return [2 * W + H - d, H + out]
  return [-out, ALL - d]
}
const line = (points: number[][]) => 'M' + points.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')

// one still of the current: a thin line all around, and a few small sparks that jump off it
function still() {
  const around: number[][] = []
  for (let d = 0; d < ALL; d += 2.5 + Math.random() * 4) around.push(spot(d, Math.random() * 2.2 - 0.7))
  const sparks = Array.from({ length: 4 }, () => {
    const from = Math.random() * ALL, way = Math.random() < 0.5 ? -1 : 1
    return line([0, 1, 2, 3].map(k => spot(from + way * k * 1.7, k * 1.5 + (k % 2 ? 1.4 : 0))))
  })
  return { around: line(around) + 'Z', sparks: sparks.join('') }
}
const STILLS = Array.from({ length: 6 }, still)

export const Current = () => (
  <svg className="zap" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
    {STILLS.map((s, i) => <g key={i} style={{ animationDelay: `${i * -90}ms` }}><path d={s.around} /><path className="jump" d={s.sparks} /></g>)}
  </svg>
)
