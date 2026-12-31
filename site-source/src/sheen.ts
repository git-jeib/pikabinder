import { slow } from './slow'

// The plastic of a page: seams with their tiny dots, and all the soft light on it, as one picture that lies over the whole page.
// Slow phones use it instead of the separate layers in binder.css, since those had to be drawn again at every page turn
export function sheen(w: number, n: number, pw: number, ph: number, gap: number) {
  const dots = Math.min(devicePixelRatio, 2) * (slow() ? 0.5 : innerWidth < 700 ? 0.7 : 0.8), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })! // so it isn't made on the graphics card: reading it back would wait for that
  c.width = Math.round(pw * dots); c.height = Math.round(ph * dots)
  g.scale(dots, dots)
  // the same angles and steps as a css gradient; steps: [place from 0 to 1, how white]
  const light = (x: number, y: number, wide: number, high: number, angle: number, steps: [number, number][], color = '255,255,255') => {
    const a = (angle * Math.PI) / 180, sx = Math.sin(a), sy = -Math.cos(a), half = (Math.abs(wide * sx) + Math.abs(high * sy)) / 2, mx = x + wide / 2, my = y + high / 2
    const f = g.createLinearGradient(mx - sx * half, my - sy * half, mx + sx * half, my + sy * half)
    for (const [at, o] of steps) f.addColorStop(at, `rgba(${color},${o})`)
    g.fillStyle = f
    g.fillRect(x, y, wide, high)
  }
  const h = (w * 88) / 63, x0 = (pw - n * w - (n - 1) * gap) / 2, y0 = (ph - n * h - (n - 1) * gap) / 2
  for (let i = 0; i < n * n; i++) {
    const x = x0 + (i % n) * (w + gap), y = y0 + Math.floor(i / n) * (h + gap)
    light(x, y, w, h, 115, [[0, 0.25], [0.12, 0.25], [0.28, 0]])
    light(x - gap / 2, y - gap / 2, w + gap, h + gap, 105, [[0, 0.086], [0.14, 0.086], [0.26, 0.024], [0.42, 0], [0.6, 0], [0.72, 0.063], [0.86, 0.012], [1, 0.012]])
    light(x - gap / 2, y - gap / 2, w + gap, 4, 180, [[0, 0.14], [1, 0]])
  }
  // the seams, every one once
  g.strokeStyle = '#ffffff40'; g.lineWidth = 1.5; g.lineCap = 'round'; g.setLineDash([0, 3])
  g.beginPath()
  const wide = n * (w + gap), high = n * (h + gap)
  for (let k = 0; k <= n; k++) {
    const x = x0 - gap / 2 + k * (w + gap), y = y0 - gap / 2 + k * (h + gap)
    g.moveTo(x, y0 - gap / 2); g.lineTo(x, y0 - gap / 2 + high)
    g.moveTo(x0 - gap / 2, y); g.lineTo(x0 - gap / 2 + wide, y)
  }
  g.stroke()
  light(0, 0, pw, ph, 112, [[0, 0], [0.22, 0], [0.3, 0.07], [0.38, 0.02], [0.46, 0], [0.7, 0], [0.78, 0.05], [0.86, 0], [1, 0]])
  light(0, 0, pw, ph, 90, [[0, 0.4], [0.04, 0.133], [0.09, 0], [1, 0]], '0,0,0')
  light(0, 0, pw, ph, 90, [[0, 0], [0.09, 0], [0.17, 0.05], [0.32, 0], [1, 0]])
  return new Promise<string>(done => c.toBlob(b => done(b ? URL.createObjectURL(b) : '')))
}
