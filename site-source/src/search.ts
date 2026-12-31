import { POKEMON } from './pokemon'

// The search: every typed word has to be found on the card, in any order.
// Small typos are ok, and so are missing accents and leading zeros ("25" finds 025/165).
const clean = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase()
const zeros = (s: string) => s.replace(/(^|[^0-9])0+(?=\d)/g, '$1')
const split = (s: string) => clean(s).split(/[^\p{L}\p{N}/&-]+/u).map(zeros).filter(w => /[\p{L}\p{N}]/u.test(w))
// "sv2a" and "240/s-p" can be found by their parts too
const words = (s: string) => split(s).flatMap(w => [w, w.replace(/-/g, ''), ...w.split(/[/&-]/), ...(w.match(/^([a-z]+)0*(\d+)$/)?.slice(1) ?? [])]).filter(Boolean)
const SAME: Record<string, string> = { first: '1st', ed: 'edition', holographic: 'holo', holos: 'holo', foil: 'holo', foils: 'holo', rev: 'reverse', revs: 'reverse', reverses: 'reverse', promos: 'promo', owned: 'caught', have: 'caught', wotc: 'vintage', middle: 'mid' }

const SMALL = new Set(['the', 'a', 'an', 'of', 'with', 'and', 'in', 'on', 'card', 'cards'])

// how many letters are wrong, missing, extra or swapped; also fine if only the start of the word was typed
function typos(a: string, b: string, max: number) {
  if (b.length < a.length - max) return max + 1
  let old: number[] = [], row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const now = [i]
    for (let j = 1; j <= b.length; j++) {
      now[j] = Math.min(row[j] + 1, now[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) now[j] = Math.min(now[j], old[j - 2] + 1)
    }
    old = row; row = now
  }
  return Math.min(...row.slice(Math.max(0, a.length - max)))
}

// the word without its ending: surfer, surfers and surfing are all "surf", dancer and dancing are "danc"
const stem = (w: string) => { const s = w.replace(/ies$/, 'y').replace(/(ings?|ers?|ed|es|e|s)$/, ''); return s.length < 3 ? w : s.replace(/([^aeiou])\1$/, '$1') }

export function searcher<T>(cards: T[], text: (c: T) => string, title: (c: T) => string) {
  const index = new Map(cards.map(c => [c, { words: new Set(words(text(c))), joined: clean(title(c)).replace(/[^\p{L}\p{N}]/gu, '') }]))
  const all = [...new Set([...index.values()].flatMap(x => [...x.words]))]
  const stems = all.map(w => /\d/.test(w) ? '' : stem(w))
  // the best kind of match that exists: whole word (short words and numbers), start of a word, middle of a word, another ending, then typos
  const find = (q: string) => {
    // another Pokémon: only cards that really name it, no lookalikes
    if (POKEMON.has(q)) return { q, joined: false, hit: new Set(all.filter(w => w === q)) }
    let hit: string[] = []
    if (q.length < 4 || q === 'holo' || q === 'tera' /* not the Holon and Terastal sets */ || /^\d+$/.test(q)) hit = all.filter(w => w === q)
    if (!hit.length) hit = all.filter(w => w.startsWith(q))
    if (!hit.length && q.length > 2) hit = all.filter(w => w.includes(q))
    const joined = !hit.length && q.length > 3 && [...index.values()].some(x => x.joined.includes(q))
    if (!hit.length && !joined && q.length > 3 && !/\d/.test(q)) {
      const base = stem(q)
      hit = all.filter((_, i) => stems[i] === base)
      if (hit.length) return { q, joined, hit: new Set(hit) }
      const max = q.length > 7 ? 2 : 1, far = all.map((w, i) => /\d/.test(w) ? 9 : Math.min(typos(q, w, max), base.length > 3 ? typos(base, stems[i], 1) + 0.5 : 9)), best = Math.min(...far)
      if (best <= max) hit = all.filter((_, i) => far[i] === best)
    }
    return { q, joined, hit: new Set(hit) }
  }
  return (query: string) => {
    let asked = split(query.replace(/^\s*(city|cities)(\s+pika\w*)?\s*$/i, 'citypika').replace(/\bterr?a[a-z]*(is|iz)e?d?\b/gi, 'tera').replace(/\bnon[- ]?(holo|foil)s?\b/gi, 'nonholo').replace(/\brev(erse)?[- ]?(holo|foil)s?\b/gi, 'reverse holo')).map(w => SAME[w] ?? w)
    type Part = ReturnType<typeof find>
    const has = (c: T, p: Part) => { const x = index.get(c)!; return p.joined ? x.joined.includes(p.q) : [...p.hit].some(w => x.words.has(w)) }
    const fits = (parts: Part[]) => (c: T) => parts.every(p => has(c, p))
    // small words only count when nothing else was typed
    const real = asked.filter(w => !SMALL.has(w))
    if (real.length) asked = real
    const parts = asked.map(find)
    let fit = fits(parts)
    // nothing found? Then it looks less strictly, one step at a time. Not when another Pokémon was asked for
    if (!asked.length || cards.some(fit) || asked.some(w => POKEMON.has(w))) return fit
    const short = (w: string) => w.length < 4 && !/\d/.test(w), wider = (ok: (word: string, q: string) => boolean, fine: (p: Part) => boolean = () => true) => parts.map((p, i): Part => short(asked[i]) && fine(p) ? { q: p.q, joined: false, hit: new Set([...p.hit, ...all.filter(w => ok(w, p.q))]) } : p)
    // 1. a short word is the start of a longer one: "van go" is Van Gogh, not Pokémon GO
    const starts = wider((w, q) => w.startsWith(q))
    if (cards.some(fit = fits(starts))) return fit
    // 2. a short word with one wrong letter: "van goh"
    const near = wider((w, q) => q.length > 2 && !/\d/.test(w) && w[0] === q[0] && typos(q, w, 1) < 2, p => !p.hit.size)
    if (cards.some(fit = fits(near))) return fit
    // 3. the cards that have most of the words. Words that are on nearly every card say nothing
    const telling = near.filter(p => { const n = cards.filter(c => has(c, p)).length; return n && n < cards.length * 0.3 }), score = (c: T) => telling.filter(p => has(c, p)).length
    const best = Math.max(0, ...cards.map(score))
    return best ? (c: T) => score(c) === best : fit
  }
}

// is this the name of another Pokémon? Also half typed (from 4 letters) or with a small typo
export function isOther(query: string) {
  const parts = split(query), q = parts.join('').replace(/[^\p{L}]/gu, '')
  if (POKEMON.has(q) || parts.some(w => w.length > 2 && POKEMON.has(w))) return true
  return q.length > 3 && [...POKEMON].some(n => n.startsWith(q) || (q.length > 4 && typos(q, n, q.length > 7 ? 2 : 1) <= (q.length > 7 ? 2 : 1)))
}
