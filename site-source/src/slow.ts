import { read, write } from './saved'

// phones that can't keep up with the 3D binder get a lighter version: pictures of the binder instead of drawing it in 3D all the time, a still background, and a tapped card that only shines when it's touched. The site finds out by itself (see Binder3D.tsx)
// and remembers it for a week, then it looks again: maybe the phone was only busy
const KEEP = 'pika-slow', WEEK = 7 * 24 * 3600 * 1000
// never on iPhones and iPads: they are fast enough, but in low power mode they only show 30 pictures a second, which looks like a slow phone. An iPad says it's a Mac
const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
let on = !APPLE && Date.now() - Number(read(KEEP) ?? 0) < WEEK
const mark = () => document.documentElement.classList.toggle('slow', on) // for binder.css
mark()
export const slow = () => on
export const tooSlow = () => { if (!on && !APPLE) { on = true; mark(); write(KEEP, String(Date.now())) } }
