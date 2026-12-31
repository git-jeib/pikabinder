import { BACK as back } from './pics'
import type { Grade } from './saved'

// draws the back of a card as worn as its condition. The same card always gets the same marks
// specks: white chips on the edge, dot: how big and how clear they are.
type Look = { edge: number; corner: number; grain: number; scuff: number; scratches: number; specks: number; dot: number; dirt: number; torn?: boolean }
const LOOKS: Record<Grade, Look | null> = {
  Sealed: null, NM: null, // clean
  LP: { edge: 0, corner: 0.8, grain: 0.3, scuff: 0, scratches: 0, specks: 5, dot: 0.45, dirt: 0 }, // dots u can barely see
  MP: { edge: 0.2, corner: 2.2, grain: 0.4, scuff: 0, scratches: 0, specks: 13, dot: 0.8, dirt: 0 }, // dots u can see, but not a lot
  HP: { edge: 0.7, corner: 4.5, grain: 0.6, scuff: 0, scratches: 0, specks: 28, dot: 1, dirt: 0 }, // quite some whitening
  DMG: { edge: 25, corner: 64, grain: 2, scuff: 0.5, scratches: 85, specks: 220, dot: 1.2, dirt: 0.3, torn: true }, // worn all over and torn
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
    // the whitening: small chips right on the edge, where the blue came off. Only a damaged card has dots on the flat part too
    const chip = !look.torn || rnd() < 0.8, deep = rnd() ** 2 * 4, long = between(0.05, 0.95), side = rnd() * (W + H) * 2, flat = side < W * 2
    const [x, y] = !chip ? [rnd() * W, rnd() * H] : flat ? [long * W, side < W ? deep : H - deep] : [side < W * 2 + H ? deep : W - deep, long * H]
    const a = between(1.2, chip ? 4.5 : 2.6) * look.dot, b = between(1, 2.6) * look.dot
    g.fillStyle = `rgba(240,236,226,${Math.min(1, between(0.65, 1) * look.dot)})`
    g.beginPath(); g.ellipse(x, y, flat ? a : b, flat ? b : a, between(-0.3, 0.3), 0, 7); g.fill()
  }
  for (let i = 0; i < look.scratches; i++) {
    const x = rnd() * W, y = rnd() * H, a = between(-0.5, 0.5) + (rnd() < 0.5 ? 0 : 1.4), l = between(25, 170), bend = between(-9, 9)
    line([0, 0.33, 0.66, 1].map(t => [x + Math.cos(a) * l * t - Math.sin(a) * bend * t * (1 - t) * 4, y + Math.sin(a) * l * t + Math.cos(a) * bend * t * (1 - t) * 4]), between(0.5, 1.5), `rgba(244,242,236,${between(0.12, 0.5)})`)
  }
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
