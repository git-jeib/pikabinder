import { read, write } from './saved'

// phones that can't keep up with the 3D binder get a simpler page turn and opening. The site finds out by itself (see Binder3D.tsx)
// and remembers it for a week, then it looks again: maybe the phone was only busy
const KEEP = 'pika-slow', WEEK = 7 * 24 * 3600 * 1000
let on = Date.now() - Number(read(KEEP) ?? 0) < WEEK
export const slow = () => on
export const tooSlow = () => { if (!on) { on = true; write(KEEP, String(Date.now())) } }
