// small flat lightning in the look of the one when the binder opens (energy.ts): crooked by halves, never the same twice
export type P = [number, number]
export const rand = (a: number, b: number) => a + Math.random() * (b - a)
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches

const jag = ([ax, ay]: P, [bx, by]: P, off: number, deep: number): P[] => {
  if (!deep) return [[ax, ay], [bx, by]]
  const l = Math.hypot(bx - ax, by - ay) || 1, k = rand(-off, off), t = rand(0.38, 0.62)
  const m: P = [ax + (bx - ax) * t - ((by - ay) / l) * k, ay + (by - ay) * t + ((bx - ax) / l) * k]
  return [...jag([ax, ay], m, off * 0.55, deep - 1), ...jag(m, [bx, by], off * 0.55, deep - 1).slice(1)]
}
const draw = (l: P[]) => 'M' + l.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')

// one bolt from a to b with thin side branches
export function bolt(a: P, b: P, branches = 1, wild = 0.2, deep = 4) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), main = jag(a, b, l * wild, deep)
  let d = draw(main)
  for (let i = 0; i < branches; i++) {
    const p = main[Math.floor(main.length * rand(0.2, 0.75))], turn = Math.atan2(b[1] - a[1], b[0] - a[0]) + rand(0.4, 0.95) * (Math.random() < 0.5 ? -1 : 1), far = l * rand(0.18, 0.34)
    d += draw(jag(p, [p[0] + Math.cos(turn) * far, p[1] + Math.sin(turn) * far], far * 0.2, Math.max(1, deep - 2)))
  }
  return d
}
export const flash = (g: Element, d: string) => { for (const p of g.children) p.setAttribute('d', d) }

// lightning like in a photo: a channel that gets thinner to its end, with thin side branches that end in nothing. grown: how much of it is there already (0 to 1)
export type Channel = { line: P[]; thick: number }[]
export const channel = (a: P, b: P, thick = 1.5): Channel => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), main = jag(a, b, l * 0.17, 5), all: Channel = [{ line: main, thick }]
  for (let i = 0; i < 4; i++) {
    const k = rand(0.12, 0.8), p = main[Math.floor(main.length * k)], turn = Math.atan2(b[1] - a[1], b[0] - a[0]) + rand(0.35, 1) * (i % 2 ? -1 : 1), far = l * rand(0.12, 0.36)
    all.push({ line: jag(p, [p[0] + Math.cos(turn) * far, p[1] + Math.sin(turn) * far], far * 0.18, 3), thick: thick * rand(0.3, 0.55) })
  }
  return all
}
// as closed shapes, so the width can change along the way. wide: how much wider than the core, shake: the channel trembles a bit
export const shape = (c: Channel, wide: number, shake = 0, grown = 1) => c.map(({ line, thick }, n) => {
  const l = (n && grown < 1 ? [] : line.slice(0, Math.max(2, Math.ceil(line.length * grown)))).map(([x, y]): P => [x + rand(-shake, shake), y + rand(-shake, shake)])
  if (!l.length) return ''
  const up: P[] = [], down: P[] = []
  l.forEach(([x, y], i) => {
    const [px, py] = l[Math.max(0, i - 1)], [qx, qy] = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(qx - px, qy - py) || 1, k = i / (l.length - 1)
    const half = (thick * wide * (n ? 1 - k : Math.min(1, 0.35 + k * 5, 0.25 + (1 - k) * 2.4))) / 2 + 0.04
    up.push([x - ((qy - py) / d) * half, y + ((qx - px) / d) * half]); down.unshift([x + ((qy - py) / d) * half, y - ((qx - px) / d) * half])
  })
  return draw([...up, ...down]) + 'Z'
}).join('')

// a line that electricity can run over: a point every step along it, and which way is out
export type Wire = { at: P; out: P }[]
export const wire = (corners: P[], step: number, closed = false): Wire => {
  const all: Wire = []
  let rest = 0
  for (let i = 0; i < corners.length - (closed ? 0 : 1); i++) {
    const [ax, ay] = corners[i], [bx, by] = corners[(i + 1) % corners.length], l = Math.hypot(bx - ax, by - ay)
    if (!l) continue
    const ux = (bx - ax) / l, uy = (by - ay) / l
    for (; rest < l; rest += step) all.push({ at: [ax + ux * rest, ay + uy * rest], out: [uy, -ux] })
    rest -= l
  }
  return all
}
// around and around on a closed one
export const spot = (w: Wire, i: number) => w[((Math.floor(i) % w.length) + w.length) % w.length]
// one strike along it: straight pieces with sharp corners
export type Strike = { long: number; line: { k: number; p: P }[] }
export const strike = (w: Wire, from: number, to: number, wild: number): Strike => {
  const long = Math.abs(to - from), way = Math.sign(to - from), line: Strike['line'] = []
  for (let k = 0, side = 1; k < long; k += rand(3, 9), side = -side) {
    const { at: [x, y], out: [ox, oy] } = spot(w, from + way * k), o = side * wild * rand(0.3, 1)
    line.push({ k, p: [x + ox * o, y + oy * o] })
  }
  return { long, line }
}
// the piece of it between tail and head, for shape()
export const piece = (s: Strike, tail: number, head: number): Channel => {
  const line = s.line.filter(o => o.k >= tail && o.k <= head).map(o => o.p)
  return line.length < 2 ? [] : [{ line, thick: 1 }]
}
