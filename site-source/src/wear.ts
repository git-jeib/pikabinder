import back from './back.jpg'
import type { Grade } from './saved'

// draws the back of a card as worn as its condition. The same card always gets the same marks
type Look = { edge: number; corner: number; grain: number; scuff: number; scratches: number; specks: number; creases: number; dirt: number; torn?: boolean }
const LOOKS: Record<Grade, Look | null> = {
  Sealed: null, NM: null, // clean
  LP: { edge: 0.7, corner: 3.6, grain: 0.7, scuff: 0, scratches: 1, specks: 4, creases: 0, dirt: 0 },
  MP: { edge: 6, corner: 16, grain: 1.3, scuff: 0.12, scratches: 16, specks: 40, creases: 0, dirt: 0.05 },
  HP: { edge: 10.5, corner: 27, grain: 1.5, scuff: 0.2, scratches: 28, specks: 75, creases: 0, dirt: 0.07 },
  DMG: { edge: 25, corner: 64, grain: 2, scuff: 0.5, scratches: 85, specks: 220, creases: 4, dirt: 0.3, torn: true },
}
const W = 630, H = 880, PAPER = [240, 236, 226]

const chance = (text: string) => {
  let a = 2166136261
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619)
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
// soft random hills: smooth noise from a small grid of numbers
const hills = (rnd: () => number) => {
  const n = 128, grid = Float32Array.from({ length: n * n }, rnd)
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v)
    const g = (a: number, b: number) => grid[(b & 127) * n + (a & 127)]
    return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t
  }
}

let clean: Promise<HTMLImageElement> | undefined
const load = () => (clean ??= (async () => { const i = new Image(); i.src = back; await i.decode(); return i })())

export async function drawBack(canvas: HTMLCanvasElement, id: string, grade: Grade | null | undefined, still: () => boolean) {
  const img = await load()
  if (!still()) return
  canvas.width = W; canvas.height = H
  const g = canvas.getContext('2d', { willReadFrequently: true })!, look = grade && LOOKS[grade]
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, 0, 0, W, H)
  if (!look) return
  const rnd = chance(id), noise = hills(rnd), R = 38, between = (a: number, b: number) => a + rnd() * (b - a)

  // whitening: the blue rubs off from the edges and corners inwards, with a rough border; scuffs are thin spots on the flat part
  const data = g.getImageData(0, 0, W, H), p = data.data
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ex = Math.min(x, W - 1 - x), ey = Math.min(y, H - 1 - y)
    const d = ex < R && ey < R ? R - Math.hypot(R - ex, R - ey) : Math.min(ex, ey) // how far from the edge
    const big = noise(x / 34, y / 34), mid = noise(x / 9 + 40, y / 9), fine = noise(x / 1.7, y / 1.7 + 70)
    let white = 0
    if (d < 130) {
      const reach = look.edge * Math.max(0.12, (big - 0.28) * 2.1) + look.corner * Math.exp(-Math.hypot(ex, ey) / 34) * (0.45 + big)
      white = Math.min(1, Math.max(0, (reach * (0.55 + mid * 0.9) - d) / (3 + look.edge * 0.22) + (fine - 0.55) * look.grain * (d < reach * 1.9 ? 1 : 0)))
    }
    if (look.scuff) {
      const spot = noise(x / 85 + 11, y / 85 + 5) * 0.7 + mid * 0.3
      if (spot > 0.56 && fine > 0.5) white = Math.max(white, Math.min(0.75, (spot - 0.56) * 5 * look.scuff * (fine + 0.4)))
    }
    const i = (y * W + x) * 4, tan = look.dirt * noise(x / 120 + 60, y / 120 + 20) * 1.1
    for (let k = 0; k < 3; k++) {
      const v = p[i + k] * (1 - white) + (PAPER[k] - fine * 14) * white
      p[i + k] = v * (1 - tan) + v * [0.72, 0.6, 0.4][k] * tan // handled a lot: a bit brown
    }
  }
  g.putImageData(data, 0, 0)

  const line = (pts: number[][], width: number, color: string) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineWidth = width; g.strokeStyle = color; g.stroke() }
  g.lineCap = g.lineJoin = 'round'
  for (let i = 0; i < look.specks; i++) {
    const side = rnd() < 0.7, x = side ? (rnd() < 0.5 ? between(1, 34) : W - between(1, 34)) : rnd() * W
    g.fillStyle = `rgba(240,236,226,${between(0.35, 0.9)})`
    g.beginPath(); g.ellipse(x, rnd() * H, between(0.6, 2.2), between(0.5, 1.5), rnd() * 3, 0, 7); g.fill()
  }
  for (let i = 0; i < look.scratches; i++) {
    const x = rnd() * W, y = rnd() * H, a = between(-0.5, 0.5) + (rnd() < 0.5 ? 0 : 1.4), l = between(25, 170), bend = between(-9, 9)
    line([0, 0.33, 0.66, 1].map(t => [x + Math.cos(a) * l * t - Math.sin(a) * bend * t * (1 - t) * 4, y + Math.sin(a) * l * t + Math.cos(a) * bend * t * (1 - t) * 4]), between(0.5, 1.5), `rgba(244,242,236,${between(0.12, 0.5)})`)
  }
  // creases: the card was bent there, so the print broke open: white, with a shadow on one side and light on the other
  const crease = (x1: number, y1: number, x2: number, y2: number) => {
    const n = 38, l = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / l, ny = (x2 - x1) / l; let off = 0
    const pts = Array.from({ length: n + 1 }, (_, i) => { off = off * 0.8 + between(-3.2, 3.2); return [x1 + ((x2 - x1) * i) / n + nx * off, y1 + ((y2 - y1) * i) / n + ny * off] })
    const shift = (d: number) => pts.map(([x, y]) => [x + nx * d, y + ny * d])
    line(shift(7), 13, 'rgba(0,0,20,.13)'); line(shift(3.5), 6, 'rgba(0,0,20,.3)'); line(shift(-4), 6, 'rgba(255,255,255,.13)')
    for (let i = 0; i < n; i++) if (rnd() < 0.9) line([pts[i], pts[i + 1]], between(1.4, 4.6), `rgba(240,236,226,${between(0.65, 1)})`)
  }
  const spots = [
    () => crease(W - between(150, 220), -5, W + 5, between(170, 260)), // a corner that was folded over
    () => crease(-5, between(520, 610), W + 5, between(430, 560)),
    () => crease(between(200, 300), between(560, 620), between(120, 260), H + 5),
    () => crease(-5, between(120, 200), between(180, 300), between(240, 320)),
  ]
  spots.slice(0, look.creases).forEach(f => f())

  if (look.torn) {
    // the lower left corner is gone: first the layer of bare paper, then the hole
    const bite = (s: number) => {
      g.beginPath(); g.moveTo(-9, H + 9); g.lineTo(-9, H - 118 * s)
      for (let i = 0; i <= 14; i++) { const t = i / 14; g.lineTo(t * 104 * s + between(-6, 6), H - (1 - t) * 118 * s + Math.sin(t * Math.PI) * 13 + between(-6, 6)) }
      g.lineTo(104 * s, H + 9); g.closePath()
    }
    bite(1.22); g.fillStyle = 'rgb(236,230,216)'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(120,105,80,.5)'; g.stroke()
    bite(0.62); g.fillStyle = 'rgb(188,178,158)'; g.fill()
  }
}
