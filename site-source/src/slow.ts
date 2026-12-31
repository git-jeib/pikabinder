import { read, write } from './saved'

// phones that can't keep up with the 3D binder get a lighter version: pictures of the binder instead of drawing it in 3D all the time, a still background, and a tapped card that only shines when it's touched. The site finds out by itself (see Binder3D.tsx)
// and remembers it for a week, then it looks again: maybe the phone was only busy
const KEEP = 'pika-slow', WEEK = 7 * 24 * 3600 * 1000
let on = Date.now() - Number(read(KEEP) ?? 0) < WEEK
const mark = () => document.documentElement.classList.toggle('slow', on) // for binder.css
mark()
export const slow = () => on
export const tooSlow = () => { if (!on) { on = true; mark(); write(KEEP, String(Date.now())) } }
