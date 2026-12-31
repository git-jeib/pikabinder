// the light on a card: a soft round spot and a wide stripe, and the rainbow of a foil card. They follow how it leans (x and y from -1 to 1).
// They are only soft fades, so a small picture stretched over the card looks the same as a full-size one, and drawing it costs almost nothing
const W = 128

type Draw = (g: CanvasRenderingContext2D, x: number, y: number, h: number) => void
export type Light = (x: number, y: number, ar: number) => void
const light = (paint: Draw) => (canvas: HTMLCanvasElement): Light => {
  const g = canvas.getContext('2d')!
  let last = ''
  return (x, y, ar) => {
    const h = Math.round(W / ar), now = `${x.toFixed(3)} ${y.toFixed(3)} ${h}`
    if (now === last) return
    last = now
    if (canvas.height !== h || canvas.width !== W) { canvas.width = W; canvas.height = h }
    g.clearRect(0, 0, W, h)
    paint(g, x, y, h)
  }
}
// a fade over the whole card, from one spot to another
const fill = (g: CanvasRenderingContext2D, f: CanvasGradient, h: number, stops: [number, string][]) => { for (const [at, c] of stops) f.addColorStop(Math.max(0, Math.min(1, at)), c); g.fillStyle = f; g.fillRect(0, 0, W, h) }
// two spots on a line with this angle (0 is up) over a box of w by h: k from 0 to 1 is the whole way, like a fade in css
const along = (deg: number, w: number, h: number, left = 0, top = 0) => {
  const a = deg * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2
  return (k: number): [number, number] => [left + w / 2 + dx * half * (2 * k - 1), top + h / 2 + dy * half * (2 * k - 1)]
}
// how far the corner is that's the furthest away
const corner = (cx: number, cy: number, h: number) => Math.hypot(Math.max(cx, W - cx), Math.max(cy, h - cy))
const white = (a: number) => `rgba(255,255,255,${a / 255})`

export const gloss = light((g, x, y, h) => {
  // the stripe, turned a bit. It can be past the edge, so the fade is only that part
  const at = along(115 + x * 14, W, h), m = x * 0.34
  fill(g, g.createLinearGradient(...at(0.3 + m), ...at(0.54 + m)), h, [[0, white(0)], [0.5, white(43)], [1, white(0)]])
  const cx = (0.5 + x * 0.46) * W, cy = (0.34 + y * 0.46) * h
  fill(g, g.createRadialGradient(cx, cy, 0, cx, cy, corner(cx, cy, h)), h, [[0, white(128)], [0.28, white(36)], [0.56, white(0)]])
})

// the rainbow of a foil card: it's 2.2 times as big as the card and slides over it, and its 5 colors repeat
const rainbow = (colors: string[]): Draw => (g, x, y, h) => {
  const w = W * 2.2, t = h * 2.2, at = along(118 + y * 8, w, t, (W - w) * (0.5 + x * 0.46), (h - t) * (0.5 + y * 0.46))
  fill(g, g.createLinearGradient(...at(0), ...at(0.99)), h, Array.from({ length: 12 }, (_, i) => [i / 11, colors[i % 5]]))
}
export const foil = light(rainbow(['#ff5f8a', '#ffd75e', '#7dff9b', '#5fd9ff', '#a98bff']))
// paler, and dark around the spot where the light is
const pale = rainbow(['#ff9db6', '#ffe9a3', '#b4ffc6', '#a3e8ff', '#cfbfff'])
export const etch = light((g, x, y, h) => {
  pale(g, x, y, h)
  const cx = (0.5 + x * 0.5) * W, cy = (0.42 + y * 0.5) * h
  fill(g, g.createRadialGradient(cx, cy, 0, cx, cy, corner(cx, cy, h)), h, [[0.12, 'rgba(0,0,0,0)'], [0.78, 'rgba(0,0,0,.8)']])
})
