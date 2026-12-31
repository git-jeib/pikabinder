import { CODE } from './codes'
import { nickOf } from './nick'

// a link to one card: the end of the address, like #burgerchu or #pikachu-vivid-voltage-044-185-en.
type Linked = { b: string; l: string; n: string; s: string; c: string; v: string }
const tidy = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const short = (c: Linked) => tidy([c.n, c.s, c.c, CODE[c.l] ?? c.l].join(' ')), full = (c: Linked) => `${short(c)}-${tidy(`${c.v} ${c.b}`)}`
const nick = (c: Linked) => nickOf(c).match(/^\w+chu\b/)?.[0].toLowerCase()

// the nickname if only one card has it, then the short name, then the one with the version
export function linkOf(cards: Linked[], c: Linked) {
  const only = (name: (c: Linked) => string | undefined) => { const mine = name(c); return mine && cards.filter(o => name(o) === mine).length === 1 ? mine : undefined }
  return only(nick) ?? only(short) ?? full(c)
}
// the number of the card a link is for, -1 if there is none
export function linked(cards: Linked[], hash: string) {
  let q = hash.slice(1)
  try { q = decodeURIComponent(q) } catch { /* not one of ours */ }
  q = tidy(q)
  if (!q || hash.includes('=')) return -1
  for (const is of [full, short, nick]) { const i = cards.findIndex(c => is(c) === q); if (i >= 0) return i }
  return -1
}
