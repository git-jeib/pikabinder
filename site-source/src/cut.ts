import { useEffect, useState } from 'react'

// some pictures are scans with a black or white border around the card. Their link ends with #cut=left,top,right,bottom,corner (in pixels of the picture):
// that much is taken off here, and the corners become round, so only the card is left. The cut picture stays in the memory of the page
// round: how round the corners of a cut card are, for the layers around its picture
export const round = new Map<string, string>()
const made = new Map<string, string>(), busy = new Map<string, Promise<string>>()

// the browser can get stuck on its own saved copy of a picture and then shows nothing for a long time. After 3 seconds it's asked again with another link
const load = (u: string) => new Promise<HTMLImageElement>((done, fail) => {
  let left = 2
  const ask = (link: string) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer'; i.onload = () => done(i); i.onerror = () => { if (!--left) fail() }; i.src = link }
  ask(u)
  setTimeout(() => ask(u.replace('#', '?again#')), 3000)
})

export const cut = (u: string) => {
  const m = u.match(/#cut=(\d+),(\d+),(\d+),(\d+),(\d+)$/)
  if (!m) return Promise.resolve(u)
  if (!busy.has(u)) busy.set(u, (async () => {
    const [l, t, r, b, corner] = m.slice(1).map(Number)
    let out = u // no luck: then with its border
    try {
      const i = await load(u)
      const c = document.createElement('canvas'), g = c.getContext('2d')!
      c.width = i.naturalWidth - l - r; c.height = i.naturalHeight - t - b
      g.beginPath(); g.roundRect(0, 0, c.width, c.height, corner); g.clip()
      round.set(u, `${(corner / c.width) * 100}%/${(corner / c.height) * 100}%`)
      g.drawImage(i, -l, -t)
      const blob = await new Promise<Blob | null>(done => c.toBlob(done, 'image/webp', 0.92))
      if (blob) out = URL.createObjectURL(blob)
    } catch { /* offline, or the site doesn't allow it */ }
    made.set(u, out)
    return out
  })())
  return busy.get(u)!
}

// most pictures also come 360 dots wide. Where a card is shown smaller than that it looks the same, and it's a lot less to load and unpack.
// real: how wide it's shown, in dots of the screen
export const light = (u: string | undefined, real: number) => u && real <= 360 && u.startsWith('https://pokecottagecdn.com/') ? u.replace(/__large\.webp$/, '__thumb.webp') : u

// the picture to show: undefined while it's being cut
export function useCut(u?: string) {
  const [, again] = useState(0), ready = !u || !u.includes('#cut=') ? u : made.get(u)
  useEffect(() => {
    if (!u || ready) return
    let on = true
    cut(u).then(() => { if (on) again(n => n + 1) })
    return () => { on = false }
  }, [u, ready])
  return ready
}
