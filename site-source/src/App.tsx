import { CODE, real, version } from './codes'
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { DropdownMenu as Menu } from 'radix-ui'
import { ChevronDown, CircleDashed, Copy, Search, Zap } from 'lucide-react'
import { Space } from './Space'
import { searcher, isOther } from './search'
import { eraIn, eraOf } from './era'
import { foilOf, nickOf } from './nick'
import { BACK as cardBack, STICKER as sticker } from './pics'
import { Binder3D, fit, halved, zoomed, reaches, span, unzipMs } from './Binder3D'
import { AT_ONCE, BAR, FOLD_MS, NEXT_AT, PAGES, PC, PHONE, SMALLER, TURN_MS } from './settings'
import { useLikes } from './likes'
import { Cover } from './Cover'
import { Finder, CONDS, PLAIN, SORTS, WORN, type Sort, type View } from './Finder'
import { choice, MOVES, Panel, SHORT } from './Drill'
import { BigCard, slideOut } from './BigCard'
import { Controls, KEY } from './Controls'
import { Pokeball } from './Pokeball'
import { Title } from './Title'
import { sparks } from './sparks'
import { cost, masked, useSaved, invited, GRADES, type Grade, type Item, type Saved } from './saved'
import { Connect } from './Connect'
import { cut, light, useCut } from './cut'
import { useMarket } from './market'
import { Worth } from './Worth'
import { linked, linkOf } from './link'
import raw from './data.json'

// b binder, l language, n name, s set, t short set name, k short text on the card, c number, v version, u picture link,
// h have, p other-language card used here, f holo type, e 1st edition, j jumbo, q unlimited, x picture shows the normal (1) or 1st edition (2) version, r release date, a artist
type Card = { b: string; l: string; n: string; s: string; t?: string; k?: string; c: string; v: string; u?: string; w?: string; g?: [string, string]; h?: number; p?: string; f?: string; e?: number; j?: number; q?: number; x?: number; r?: string; a?: string; i?: string[] }
const CARDS = raw as Card[]
const PLACE = new WeakMap(CARDS.map((c, i) => [c, i]))
const idOf = (c: Card) => [c.b, c.l, c.n, c.s, c.c, c.v].join('|') // its name in the online list
const IDS = CARDS.map(idOf)
// the card in the address when the site was opened
const FIRST = linked(CARDS, location.hash)
// the list of the menu where a card is always in, also when I don't have it
const homeOf = (i: number) => CARDS[i].b === 'Dupes' ? 'dupes' : CARDS[i].b === 'Miscellaneous' ? 'other' : 'all'
// the cards with what I added on the site; cards without a change stay the same object, so nothing is drawn again for them
const made = new Map<string, Card>()
const withSaved = (saved: Map<string, Saved>) => saved.size ? CARDS.map((c, i) => {
  const s = saved.get(IDS[i])
  if (!s || s.caught === !!(c.h || c.p)) return c
  const key = IDS[i] + s.caught
  if (!made.has(key)) { const { h: _h, p: _p, ...rest } = c, n: Card = s.caught ? { ...rest, h: 1 } : rest; made.set(key, n); PLACE.set(n, i) }
  return made.get(key)!
}) : CARDS
// what the search looks through
const matcherOf = (cards: Card[]) => searcher(cards, c => [c.n, nickOf(c), c.s, c.t, c.k, c.c, c.v.replace(/non-holo/gi, ''), c.l, CODE[c.l], c.p, c.p && CODE[c.p.split(' ')[0]], c.i?.join(' '), foilOf(c), c.a !== 'none' && c.a, c.e && '1st edition', c.q && 'unlimited', c.j && 'jumbo', c.b === 'Miscellaneous' && 'non-tcg', c.h || c.p ? 'caught' : 'missing', { Vintage: 'vintage era', 'Mid era': 'mid era mid-era', Modern: 'modern era', none: '' }[eraOf(c) ?? 'none']].filter(Boolean).join(' '), c => `${c.n} ${c.s}`)

// a flat pointing hand for the tips, the gaps between the fingers are cut out
const Hand = () => (
  <svg className="hand" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M8 1.5A1.9 1.9 0 0 0 6.1 3.4V14l-1.5-1.5a1.95 1.95 0 0 0-2.8 2.7l4.4 5A7 7 0 0 0 11.500 22.500H14a7.500 7.500 0 0 0 7.500-7.500V11.300a1.500 1.500 0 0 0-3 0V12.500h-.7V10.200a1.550 1.550 0 0 0-3.100 0V12h-.7V9.200a1.600 1.600 0 0 0-3.200 0V12h-.9V3.400A1.900 1.900 0 0 0 8 1.500Z" />
  </svg>
)
// the outline of the 30th anniversary Pikachu head
const Pika = () => (
  <svg className="pika" viewBox="0 0 24 18.4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M1.3 1.1L2.9 1.4L5.3 2.8L7.4 5.1L8.5 7Q12 5.6 15.5 7L16.9 4.7L19.4 2.3L21.1 1.4L22.8 1.1L23 1.6L22.5 3.1L21.2 5.3L19.1 7.5L17.6 8.5C19.4 10.8 19.3 13.4 17.8 14.8C16.3 16.6 14 17.3 12 17.3C9.9 17.3 7.7 16.6 6.3 15C4.8 13.3 4.7 10.8 6.4 8.5L4.8 7.3L2.6 4.9L1.4 2.8L1.1 1.2ZM4.7 2.6L3.6 5.7M19.4 2.5L20.4 5.9" />
  </svg>
)
const VIEWS = [
  { id: 'caught', label: 'Caught Pikas', icon: Pokeball, set: 'Binder' },
  { id: 'all', label: 'All Pikas', icon: Pika, set: 'Binder' },
  { id: 'dupes', label: 'Dupes', icon: Copy, set: 'Dupes' },
  { id: 'other', label: 'Non-TCG', icon: Zap, set: 'Miscellaneous' },
] as const
// the search has them too, and the ones I still need
const SEARCHED: View[] = [...VIEWS.slice(0, 2), { id: 'missing', label: 'Missing', icon: CircleDashed }, ...VIEWS.slice(2)]

// short tips: white with a dark edge
const Say = ({ children }: { children: string }) => (
  <b className="say" data-text={children}>
    <i>{children}</i>
  </b>
)

// remembers on this device that the page turning tip was understood
const TIP = 'pika-pages-tip'
const knows = () => { try { return !!localStorage.getItem(TIP) } catch { return false } }
const remember = () => { try { localStorage.setItem(TIP, '1') } catch { /* not allowed here: the tip just shows again */ } }

// per = pockets on a page: 9 in the 3D binder, 4 on phones
function toPages(cards: Card[], per: number) {
  const small = cards.filter(c => !c.j), pages: Card[][] = []
  for (let i = 0; i < small.length; i += per) pages.push(small.slice(i, i + per))
  return pages.concat(cards.filter(c => c.j).map(c => [c]))
}

// how wide a card is shown in its pocket, in dots of the screen: up to 360, or more
const Dots = createContext(999)

function Pocket({ c }: { c: Card }) {
  const dots = useContext(Dots), [whole, setWhole] = useState(false), full = useCut(c.u), src = whole || c.j ? full : light(full, dots)
  const [broken, setBroken] = useState(false)
  const own = !!(c.h || c.p)
  const title = [c.n, `${c.i?.[0] ?? c.s} ${c.i ? c.p!.split(' ').pop() : c.c}`, c.i?.[2] || version(c) || c.v, CODE[c.i ? c.p!.split(' ')[0] : c.l], c.p && !c.i ? `Have the ${c.p}` : own ? 'Caught' : 'Missing', c.x && `Picture shows the ${c.x === 2 ? '1st Edition' : 'normal'} version`].filter(Boolean).join('\n')
  return (
    <figure className={`pocket ${own ? 'own' : 'missing'}`} title={title} data-card={PLACE.get(c)} role="button" tabIndex={0}>
      <div className="sleeve">
        {c.u && !broken
          ? <img src={src} alt={src ? `${c.n}, ${c.s} ${c.c}` : ''} referrerPolicy="no-referrer" draggable={false} decoding="sync" onError={() => src === full ? setBroken(true) : setWhole(true)} onLoad={e => { const i = e.currentTarget, r = i.naturalWidth / i.naturalHeight; if (r > 0.67 && r < 0.76) i.style.objectFit = 'fill' }} /> // a card fills its sleeve, so its corners are where they should be
          : <div className="nopic"><b>{c.n}</b><span>{c.s}</span><span>{c.c || c.v}</span></div>}
      </div>
    </figure>
  )
}

const Page = memo(function Page({ cards, column, per = 9, over, children }: { over?: React.ReactNode; cards?: Card[]; per?: number; column?: number; children?: React.ReactNode }) {
  return (
    <div className={`page ${cards?.[0]?.j ? 'big' : ''}`}>
      {/* a strip of the turning page only needs its own column of cards */}
      {cards?.map((c, i) => column !== undefined && !c.j && i % Math.sqrt(per) !== column ? <i key={i} /> : <Pocket key={`${c.u ?? c.n}${c.v}${i}`} c={c} />)}
      {/* pockets without a card are still there */}
      {!children && !cards?.[0]?.j && Array.from({ length: per - (cards?.length ?? 0) }, (_, i) => <figure key={`e${i}`} className="pocket" />)}
      {children}
      {over}
    </div>
  )
})

// the back of a card, seen through its sleeve
function Behind({ w }: { w?: string }) {
  const src = useCut(w), [broken, setBroken] = useState(false)
  return broken ? null : <img className="rear" src={src ?? (w ? undefined : cardBack)} alt="" referrerPolicy="no-referrer" draggable={false} decoding="sync" onError={() => setBroken(true)} />
}

// the other side of a page: the same pockets seen from behind, so left and right are swapped
const Rear = memo(function Rear({ cards, per, column }: { cards: Card[]; per: number; column?: number }) {
  const n = Math.sqrt(per), big = !!cards[0]?.j
  return (
    <div className={`page ${big ? 'big' : ''}`}>
      {(big ? cards : Array.from({ length: per }, (_, i) => cards[i - (i % n) + n - 1 - (i % n)])).map((c, i) => column !== undefined && !big && i % n !== column ? <i key={i} /> : (
        <figure key={i} className={`pocket ${c && !c.h && !c.p ? 'missing' : ''}`}>
          {/* non-TCG cards have their own backs. No picture of it: there u only see the sleeve */}
          {c && <div className="sleeve">{(c.w || c.b !== 'Miscellaneous') && <Behind w={c.w} />}</div>}
        </figure>
      ))}
    </div>
  )
})

// a PC shows two pages; this device remembers it if u change that to one
const DOUBLE = 'pika-two-pages'
const wasDouble = () => { try { return localStorage.getItem(DOUBLE) !== '0' } catch { return true } }

// what the empty search shows: popular sets, the newest first
const SETS = ['30th Celebration', 'Ascended Heroes', 'Prismatic Evolutions', 'Surging Sparks', '151', 'Celebrations', 'Evolving Skies', 'Vivid Voltage', 'Hidden Fates', 'Evolutions', 'Jungle', 'Base Set']

export default function App() {
  const { saved, mine, check, save, hidden, hide } = useSaved(), cards = useMemo(() => withSaved(saved), [saved])
  // what all caught cards are worth together
  const market = useMarket(hidden), [graph, setGraph] = useState(false)
  // the search and the graph take the place of the binder, one at a time
  const [finding, setFinding] = useState(false), aside = graph || finding, leave = useCallback(() => { setGraph(false); setFinding(false) }, [])
  const total = useMemo(() => market.sum(CARDS.flatMap((_, i) => cards[i].h || cards[i].p ? [IDS[i]] : []), saved), [market, cards, saved])
  // the copies of a card, one Near Mint when nothing is chosen
  const nth = useMemo(() => new Map(cards.map((c, i) => [c, i])), [cards])
  const copiesOf = (c: Card, i: number): Item[] => { const items = c.h || c.p ? saved.get(IDS[i])?.items : null; return items?.length ? items : [['NM', null]] }
  const inState = (c: Card, g: Grade) => !!(c.h || c.p) && copiesOf(c, nth.get(c)!).some(i => i[0] === g)
  // by price or by how much it went up, cards without one at the end
  const byPrice = (list: Card[], sort: Sort) => {
    if (sort === PLAIN) return list
    const worth = new Map(list.map(c => { const i = nth.get(c)!; return [c, sort === 'Performers' ? market.moved(IDS[i]) : market.value(IDS[i], copiesOf(c, i), saved.get(IDS[i])?.currency)] })), way = sort === 'Lowest price' ? 1 : -1
    return list.sort((a, b) => { const x = worth.get(a) ?? null, y = worth.get(b) ?? null; return x === null || y === null ? +(x === null) - +(y === null) : (x - y) * way })
  }
  const matcher = useMemo(() => { let m: ReturnType<typeof matcherOf> | undefined; return (q: string) => (m ??= matcherOf(cards))(q) }, [cards])
  const [view, setView] = useState(FIRST < 0 ? 'caught' : homeOf(FIRST))
  const [lang, setLang] = useState('All')
  const [grade, setGrade] = useState<Grade | typeof WORN>(WORN), [order, setOrder] = useState<Sort>(PLAIN), priced = market.ready && !hidden, sort = priced ? order : PLAIN
  const [at, setAt] = useState(0)
  const likes = useLikes()
  const [turn, setTurn] = useState<{ from: number; d: number } | null>(null)
  const [shut, setShut] = useState(FIRST < 0) // the binder is closed, also when the site opens. Only a link to a card goes straight to its page
  // to open: the zip runs around first, then the cover folds back. To close: the other way around
  const [folded, setFolded] = useState(FIRST < 0), [zipped, setZipped] = useState(FIRST < 0)
  const zipLeft = useRef(1) // how much is still zipped when it's opened by hand
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, wait = (f: () => void, ms: number) => { const t = setTimeout(f, calm ? 0 : ms); return () => clearTimeout(t) }
    if (shut) { zipLeft.current = 1; setFolded(true); return wait(() => setZipped(true), FOLD_MS + 60) }
    setZipped(false)
    return wait(() => setFolded(false), zipped ? unzipMs(zipLeft.current) + 40 : 0)
  }, [shut]) // eslint-disable-line react-hooks/exhaustive-deps
  const [width, setWidth] = useState(() => document.documentElement.clientWidth || innerWidth)
  const [[wide, tall], setWin] = useState([innerWidth, innerHeight])
  const area = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const o = new ResizeObserver(([e]) => flushSync(() => setWidth(e.contentRect.width))) // at once, so the binder follows in the same frame
    o.observe(area.current!)
    const h = () => setWin(was => {
      // the keyboard of a phone came up: the binder stays as it is, or it would be built again behind the search
      if (innerWidth === was[0] && innerHeight < was[1] && matchMedia('(pointer:coarse)').matches && document.activeElement?.matches('input,textarea')) return was
      return innerWidth === was[0] && innerHeight === was[1] ? was : [innerWidth, innerHeight]
    })
    addEventListener('resize', h)
    return () => { o.disconnect(); removeEventListener('resize', h) }
  }, [])

  // it stays a moment longer, to slide away while the binder comes up
  const [ghost, setGhost] = useState(false)
  useEffect(() => { if (graph) return setGhost(true); const t = setTimeout(() => setGhost(false), 320); return () => clearTimeout(t) }, [graph])
  // the menu also filters the graph. Caught and All: everything I have, dupes too
  const box = view === 'dupes' ? 'Dupes' : view === 'other' ? 'Miscellaneous' : undefined, only = lang === 'All' ? undefined : lang
  const points = useMemo(() => graph || ghost ? market.history(box || only ? market.sum(CARDS.flatMap((c, i) => (cards[i].h || cards[i].p) && (!box || c.b === box) && (!only || c.l === only) ? [IDS[i]] : []), saved) : total, { box, lang: only }) : [], [graph, ghost, market, cards, saved, total, box, only])
  const { set } = VIEWS.find(v => v.id === view)!, main = set === 'Binder', caught = view === 'caught'
  // one page at a time: 2x2 on phones, 3x3 on everything else. touch: phones and upright tablets, u swipe there
  const touch = wide < 700 || (wide < 1024 && tall > wide), cols = wide < 700 ? 2 : 3, per = cols * cols
  const pages = useMemo(() => {
    const from = (b: string) => cards.filter(c => c.b === b && (lang === 'All' || c.l === lang) && (grade === WORN || inState(c, grade)))
    // the binder cards, then the non-TCG ones at the end: those are not on the list of the game, but they count
    return toPages(byPrice(main ? [...from('Binder').filter(c => !caught || c.h || c.p), ...from('Miscellaneous').filter(c => !caught || c.h)] : from(set), sort), per)
  }, [cards, set, main, lang, caught, per, grade, sort, sort === PLAIN ? null : market, sort === PLAIN && grade === WORN ? null : saved]) // eslint-disable-line react-hooks/exhaustive-deps
  const totals = useMemo(() => cards.filter(c => (c.b === 'Binder' || c.b === 'Miscellaneous') && (lang === 'All' || c.l === lang)), [cards, lang])
  const have = totals.filter(c => c.h || c.p).length // p: caught in another language

  // on a PC u see two pages, like in a real binder: page 1 lies right of the cover, then 2 and 3 together, and so on
  // at: the number of the right page; i: how many times it's flipped
  const [double, setDouble] = useState(wasDouble), two = double && !touch
  const p = Math.max(0, Math.min(at, pages.length - 1)), i = two ? Math.ceil(p / 2) : p, flips = two ? Math.ceil((pages.length - 1) / 2) : pages.length - 1
  const canPrev = i > 0, canNext = i < flips
  // the binder slides over when it changes between one and two pages
  const [spread, setSpread] = useState(two ? 1 : 0), spreadNow = useRef(spread)
  useEffect(() => {
    const from = spreadNow.current, to = two ? 1 : 0, start = performance.now(), ms = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 500
    if (from === to) return
    let frame = requestAnimationFrame(function step(t) {
      const k = Math.min(1, Math.max(0, (t - start) / ms))
      setSpread((spreadNow.current = k === 1 ? to : from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * k))))
      if (k < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [two])
  const phone = cols === 2, [HEAD, FOOT] = phone ? PHONE : touch ? BAR : PC, room = tall - HEAD - FOOT
  const scale = phone ? SMALLER.phone : touch ? SMALLER.tablet : 1
  const plain = Math.max(60, Math.min(fit(width, room, cols, scale), 340))
  const alone = zoomed(plain, width, phone ? room - 8 : tall - HEAD, cols, scale) / scale
  const w = spread ? alone + (halved(alone * scale, width, cols, scale) / scale - alone) * spread : alone
  // how far it reaches left and right of the middle
  const dots = w * scale * devicePixelRatio <= 520 ? 360 : 999
  const half = span(w, cols, scale), reachL = half * (3 - spread), reachR = half * (1 + spread)
  const over = Math.max(0, reaches(w, cols, scale, tall, spread).height - room) // how much of the free space below the binder it takes

  const [tip, setTip] = useState('') // the tip about turning pages: on, or off while it fades
  const go = useCallback((d: number) => {
    if (shut) { if (d > 0) setShut(false); return }
    if (folded || aside) return // still unzipping, or the binder isn't there now
    // the first swipe or click only takes the tip away
    if (tip === 'on') { remember(); return setTip('off') }
    if (d < 0 && !canPrev) { setTurn(null); return setShut(true) } // before the first page: close the binder
    if (d > 0 && !canNext) return
    setAt(two ? (i + d) * 2 : i + d)
    setTurn(matchMedia('(prefers-reduced-motion:reduce)').matches ? null : { from: i, d })
  }, [i, two, canNext, canPrev, shut, folded, aside, tip])
  const [filter, setFilter] = useState(false) // the menu is open
  const openSearch = useCallback(() => { setGraph(false); setFinding(o => !o) }, []), openFilter = useCallback(() => setFilter(true), [])
  // the card that's taken out of the binder, and its pocket
  const [out, setOut] = useState<{ i: number; from: HTMLElement } | null>(null)
  const taking = useRef(false)
  const take = (el: HTMLElement) => {
    if (taking.current) return
    taking.current = true
    slideOut(el)
    // two pictures of the screen later it's really moving, then the big card is made
    requestAnimationFrame(() => requestAnimationFrame(() => { taking.current = false; setOut({ i: +el.dataset.card!, from: el }) }))
  }
  // a link to a card: turn to its page and take it out there
  const [goal, setGoal] = useState(FIRST)
  useEffect(() => {
    const h = () => { const i = linked(CARDS, location.hash); if (i < 0) return; setOut(null); leave(); setTurn(null); setView(homeOf(i)); setLang('All'); setGrade(WORN); setOrder(PLAIN); setShut(false); setGoal(i) }
    addEventListener('hashchange', h)
    return () => removeEventListener('hashchange', h)
  }, [leave])
  useEffect(() => {
    if (goal < 0 || folded) return
    const page = pages.findIndex(l => l.some(c => nth.get(c) === goal))
    if (page < 0) return
    setAt(page)
    // its page has to be there first
    let tries = 0
    const t = setInterval(() => {
      const el = area.current?.querySelector<HTMLElement>(`:is(.sheet.left,.sheet.right) .pocket[data-card="${goal}"]`), img = el?.querySelector('img')
      if (++tries < 60 && (!el || (img && !(img.complete && img.naturalWidth)))) return
      clearInterval(t); setGoal(-1)
      if (el) take(el)
    }, 50)
    return () => clearInterval(t)
  }, [goal, folded, pages, nth])
  // the address always has the link of the card that's out
  const link = useMemo(() => out ? `#${linkOf(CARDS, CARDS[out.i])}` : '', [out])
  useEffect(() => { if (goal < 0 && location.hash !== link) history.replaceState(null, '', location.pathname + location.search + link) }, [link, goal])
  const [swap, setSwap] = useState(0) // counts up with every other view or language: the new cards ease in
  const pick = (f: () => void) => { f(); setFinding(false); setShut(false); setAt(0); setTurn(null); setSwap(n => n + 1) }
  const [easing, setEasing] = useState(false)
  useEffect(() => { if (!swap) return; setEasing(true); const t = setTimeout(() => setEasing(false), 900); return () => clearTimeout(t) }, [swap])

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      // instead of the find bar of the browser: search, and with shift the menu
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        if (out) return // first put the card back
        if (!e.shiftKey) { setFilter(false); setGraph(false); return setFinding(true) }
        if (shut || folded) return // the menu is only there when the binder is open
        setFinding(false)
        return setFilter(o => !o)
      }
      if ((e.target as HTMLElement).closest('[role=menu],[role=dialog],input')) return
      if (e.key === '/') { e.preventDefault(); setGraph(false); return setFinding(true) }
      const pocket = (e.target as HTMLElement).closest<HTMLElement>('.pocket[data-card]')
      if (pocket && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (tip !== 'on' && !turn) take(pocket); return }
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [go, shut, folded, out, tip, turn])

  // the turning page lies flat again after the animation
  useEffect(() => {
    if (!turn) return
    const t = setTimeout(() => setTurn(null), TURN_MS + 30)
    return () => clearTimeout(t)
  }, [turn])

  // load and unpack the pictures of the pages next to this one early, so nothing has to be done while a page turns
  // they stand in a corner, almost see-through and as big as in the binder: the browser unpacks a picture for one size, another size would be done again
  const nearby = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (turn) return // unpacking is heavy: not while the page moves
    // one picture at a time with a rest in between, and the ones that are still needed stay: so a quick next turn doesn't run into it
    const step = two ? 2 : 1, box = nearby.current!, need = [...pages.slice(p + 1, p + 1 + step), ...pages.slice(Math.max(0, p - step - +two), Math.max(0, p - +two))].flat().filter(c => c.u)
    const name = (c: Card) => `${c.u} ${c.j ? 999 : dots}`, there = new Map([...box.children].map(e => [(e as HTMLElement).dataset.of, e])), names = new Set(need.map(name))
    let on = true, t = 0
    const next = () => {
      const c = need.shift()
      if (!on) return
      if (!c) return there.forEach((e, n) => { if (!names.has(n!)) e.remove() })
      if (there.has(name(c))) return next()
      const img = new Image()
      img.referrerPolicy = 'no-referrer'; img.decoding = 'async'; img.dataset.of = name(c)
      there.set(name(c), img)
      void cut(c.u!).then(u => { img.src = c.j ? u : light(u, dots)!; return img.decode() }).catch(() => {}).then(() => { if (on) { box.append(img); t = window.setTimeout(next, 40) } })
    }
    t = window.setTimeout(next, 120)
    return () => { on = false; clearTimeout(t) }
  }, [pages, p, two, turn, dots])
  // the binder loads 5 pages at a time, and the next 5 when u are on the 4th. Bit by bit: 2 pictures at once, the nearest page first,
  // and it waits while a page turns. Only loaded, not unpacked
  const loaded = useRef(new Set<string>())
  useEffect(() => {
    if (folded || turn) return
    const at = p % PAGES, list = pages.slice(p, p - at + (at + +two >= PAGES - NEXT_AT ? PAGES * 2 : PAGES)).flat().map(c => c.j ? c.u : light(c.u, dots)).filter(u => u && !loaded.current.has(u)) as string[]
    let on = true
    const next = () => {
      const u = on && list.shift()
      if (!u) return
      const i = new Image()
      i.referrerPolicy = 'no-referrer'; i.fetchPriority = 'low'
      if (u.includes('#cut=')) i.crossOrigin = 'anonymous' // asked the same way as in cut.ts, else it's loaded twice
      i.onload = i.onerror = () => { loaded.current.add(u); next() }
      i.src = u
    }
    const t = setTimeout(() => { for (let k = 0; k < AT_ONCE; k++) next() }, 500)
    return () => { on = false; clearTimeout(t) }
  }, [pages, p, two, turn, dots, folded])
  // the sharp pictures of the cards u see now, only loaded, so a card is sharp right away when u take it out. Not on phones: there only the card u tap gets its big picture
  useEffect(() => {
    if (folded || turn || touch || dots > 360) return
    const t = setTimeout(() => pages.slice(Math.max(0, p - +two), p + 1).flat().forEach(c => { if (light(c.u, dots) !== c.u) { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.src = c.u! } }), 900)
    return () => clearTimeout(t)
  }, [pages, p, two, turn, dots, folded, touch])

  const arrow = (d: number) => (
    <button className="sr-only" disabled={d > 0 ? !canNext && !shut : shut} onClick={() => go(d)} aria-label={d > 0 ? (shut ? 'Open the binder' : 'Next page') : 'Previous page'} />
  )
  // a click on a card takes it out. Right of the binder, or an empty part of the page, is the next one; left of it, the card backs or the empty part of the left page goes back. The logo closes it; pressing and moving away is not a click
  // clicks in the open menu also arrive here, but the menu isn't a part of the page itself, so they don't count
  const press = useRef<[number, number] | null>(null)
  const flip = (e: React.MouseEvent) => {
    const p = press.current, at = e.target as HTMLElement, r = area.current!.getBoundingClientRect()
    press.current = null
    if (!p || !e.currentTarget.contains(at) || Math.hypot(e.clientX - p[0], e.clientY - p[1]) > (touch ? 10 : 6)) return
    if (aside) { if (!at.closest('.sum,button')) leave(); return } // a click next to the search or the graph brings the binder back
    if (at.closest('button,.patch')) return
    // just missed the menu button, the logo or the search: do nothing
    if (!shut && [...document.querySelectorAll('.chip,.many,.logo')].some(b => { const s = b.getBoundingClientRect(); return e.clientX > s.left - 28 && e.clientX < s.right + 28 && e.clientY > s.top - 28 && e.clientY < s.bottom + 20 })) return
    if (shut) { if (at.closest('.cover')) { sparks(e.clientX, e.clientY); setShut(false) } return }
    if (folded) return // still unzipping
    if (tip !== 'on') {
      // also when u just hit the seam next to it
      const near = [...area.current!.querySelectorAll<HTMLElement>('.sheet.left .pocket[data-card],.sheet.right .pocket[data-card]')]
      const card = at.closest('.stage') && near.find(b => { const s = b.getBoundingClientRect(); return e.clientX > s.left - 4 && e.clientX < s.right + 4 && e.clientY > s.top - 4 && e.clientY < s.bottom + 4 })
      if (card) { if (!turn) take(card); return }
    }
    const off = e.clientX - r.left - r.width / 2
    const d = at.closest('.sheet.left') && !two ? -1 : off > (two ? 0 : -half) ? 1 : -1
    // left of the binder on the first page: nothing to go back to, and only the binder itself closes there
    if (d < 0 && !canPrev && (!at.closest('.stage') || off < -reachL)) return
    if (tip !== 'on' && (d > 0 ? canNext : canPrev)) sparks(e.clientX, e.clientY)
    go(d)
  }

  // phones and tablets: swipe left for the next page, right to go back
  useEffect(() => {
    if (!touch || shut) return
    let from: PointerEvent | null = null
    const down = (e: PointerEvent) => { from = e.isPrimary && area.current!.contains(e.target as Node) ? e : null } // a second finger is a pinch, not a swipe
    const up = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.pointerId) return
      const x = e.clientX - from.clientX, y = e.clientY - from.clientY
      from = null
      if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.3) go(x < 0 ? 1 : -1)
    }
    const stop = () => { from = null }
    addEventListener('pointerdown', down); addEventListener('pointerup', up); addEventListener('pointercancel', stop)
    return () => { removeEventListener('pointerdown', down); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop) }
  }, [touch, shut, go])

  // scroll down for the next page, up to go back. One scroll turns one page, also when a touchpad keeps rolling after u let go
  const wheel = useRef({ turned: 0, last: 0, size: 0 })
  useEffect(() => {
    if (folded) return
    const roll = (e: WheelEvent) => {
      const size = Math.abs(e.deltaY), was = wheel.current, now = performance.now()
      if (e.ctrlKey || size < 4 || size < Math.abs(e.deltaX) || document.querySelector('[role=menu],[role=dialog]')) return // zooming, sideways, or in the menu or the search
      // a new push: after a pause, stronger than before, or the steps of a mouse wheel
      const fresh = now - was.last > 150 || size > was.size * 1.3 || (size >= 50 && size === was.size)
      wheel.current = { ...was, last: now, size }
      if (!fresh || now - was.turned < 600) return
      const d = e.deltaY > 0 ? 1 : -1
      if (tip !== 'on' && !(d > 0 ? canNext : canPrev)) return // the ends of the binder: scrolling never closes it
      wheel.current.turned = now
      go(d)
    }
    addEventListener('wheel', roll, { passive: true })
    return () => removeEventListener('wheel', roll)
  }, [folded, go, tip, canNext, canPrev])

  // while a page turns: the old and new pages lie flat, and one two-sided page moves over the rings
  const from = turn ? turn.from : i, low = Math.min(i, from), high = Math.max(i, from)
  const done = low ? Math.min(1, i / flips) : -1 // -1: no page lies on the left yet, also while the first one is still turning
  const which = lang === 'All' ? '' : lang + ' '
  const none = useMemo(() => grade !== WORN ? (
    <div className="empty">
      <img src={sticker} alt="" draggable={false} />
      <b>Nothing here!</b>
      <p>U have no {which}cards in this condition.</p>
      <button onClick={() => { pick(() => setGrade(WORN)) }}>Show all</button>
    </div>
  ) : (
    <div className="empty">
      <img src={sticker} alt="" draggable={false} />
      <b>{main ? 'So empty in here!' : view === 'dupes' ? 'No doubles!' : 'Nothing here!'}</b>
      <p>{main ? `No ${which}cards caught yet, but ${totals.length} ${totals.length === 1 ? 'is' : 'are'} still out there.` : view === 'dupes' ? `U have no ${which}dupes, so nothing to trade yet.` : `U have no ${which}non-TCG cards.`}</p>
      {main && <button onClick={() => { pick(() => setView('all')) }}>Go hunting</button>}
    </div>
  ), [main, view, which, totals.length, grade])

  // one button for everything u can choose: which cards, and which language
  const chosen = VIEWS.find(v => v.id === view)!
  const size = grade !== WORN ? pages.reduce((n, p) => n + p.filter(Boolean).length, 0) : view === 'caught' ? `${have} / ${totals.length}` : view === 'all' ? totals.length : cards.filter(c => c.b === set && (lang === 'All' || c.l === lang)).length
  const menu = (
    <Menu.Root open={filter} onOpenChange={setFilter}>
      <Menu.Trigger className="chip" aria-label={`${chosen.label}, choose cards and language`}>
        {/* phones: the icon instead of the word */}
        {phone && <chosen.icon />}
        {(!phone || CODE[lang]) && <span>{[!phone && chosen.label.replace(' Pikas', ''), CODE[lang]].filter(Boolean).join(' ')}</span>}<span className="num">{size}</span><ChevronDown />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu panel" side={phone ? 'top' : 'bottom'} align="start" sideOffset={6} collisionPadding={12}>
          <Panel list={[
            choice({ label: 'Show', value: view, plain: 'caught', all: VIEWS.map(v => v.id), names: Object.fromEntries(VIEWS.map(v => [v.id, v.label])), icons: Object.fromEntries(VIEWS.map(v => [v.id, v.icon])), look: 'listed', onPick: v => pick(() => { setView(v); if (v === 'all') { setLang('All'); setGrade(WORN); setOrder(PLAIN) } }) }),
            choice({ label: 'Language', value: lang, plain: 'All', all: ['All', ...Object.keys(CODE)], names: CODE, main: ['All', 'English', 'Japanese'], tips: Object.fromEntries(Object.keys(CODE).map(l => [l, l])), onPick: v => pick(() => setLang(v)) }),
            choice<Grade | typeof WORN>({ label: 'Condition', value: grade, plain: WORN, all: [WORN, ...CONDS], names: SHORT, main: [WORN, 'NM', 'LP'], tips: GRADES, onPick: v => pick(() => setGrade(v)) }),
            ...priced ? [choice({ label: 'Sort', value: sort, plain: PLAIN, all: SORTS, tips: MOVES, look: 'long', onPick: v => pick(() => setOrder(v)) })] : [],
          ]} />
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )

  // the closed binder is weightless and slowly drifts. When it opens it settles, and then nothing runs, so it stays still
  const floats = useRef<HTMLDivElement>(null), adrift = shut && folded
  useEffect(() => {
    const el = floats.current!
    if (!adrift || matchMedia('(prefers-reduced-motion:reduce)').matches) return
    const loop = (frames: Keyframe[], duration: number) => el.animate(frames, { duration, iterations: Infinity, easing: 'linear' })
    const wave = (f: (k: number) => Keyframe) => Array.from({ length: 25 }, (_, i) => f(Math.sin((i / 24) * 2 * Math.PI)))
    const drifts = [loop(wave(k => ({ translate: `${k * 4}px ${k * -11}px` })), 14000), loop(wave(k => ({ rotate: `${k * 0.9}deg` })), 19000)]
    return () => {
      const { translate, rotate } = getComputedStyle(el)
      drifts.forEach(d => d.cancel())
      el.animate([{ translate, rotate }, { translate: '0px 0px', rotate: '0deg' }], { duration: 450, easing: 'ease-out' })
    }
  }, [adrift])

  // nothing happens for 10 seconds while the binder is closed: tell how to open it
  const [hint, setHint] = useState(false)
  useEffect(() => {
    setHint(false)
    if (!adrift) return
    let t = 0
    const start = () => { setHint(false); clearTimeout(t); t = window.setTimeout(() => setHint(true), 10000) }
    start()
    addEventListener('pointerdown', start, true); addEventListener('keydown', start, true)
    return () => { clearTimeout(t); removeEventListener('pointerdown', start, true); removeEventListener('keydown', start, true) }
  }, [adrift])
  // first time here and no page turned for 10 seconds: show how to turn the pages
  const learned = i > 0, teach = !aside && !folded && !shut && !learned && canNext && !out
  useEffect(() => { if (learned) remember(); if (!teach || knows()) return setTip(t => t === 'on' ? '' : t); const t = setTimeout(() => setTip('on'), FOLD_MS + 10000); return () => clearTimeout(t) }, [teach, learned])

  useEffect(() => { if (tip !== 'off') return; const t = setTimeout(() => setTip(''), 520); return () => clearTimeout(t) }, [tip])
  const memo = useMemo(() => tip ? (
    <div className={`dim ${tip}`} role="status">
      <Say>{touch ? 'Swipe to flip!' : 'Click the side to flip!'}</Say>
      <div className={touch ? 'swiping' : 'tapping'}>
        {!touch && <svg className="pop" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" aria-hidden><path d="M12 6.500V2M6.500 8.500L3 5.500M17.500 8.500L21 5.500M5.500 14L1.500 14.500M18.500 14L22.500 14.500" /></svg>}
        <Hand />
      </div>
      <p>{touch ? 'Tap' : 'Click'} a card to take it out</p>
    </div>
  ) : null, [tip, touch])

  // prices are hidden: everything stays where it is, only the numbers are dots
  const amount = hidden ? masked(market.money) : cost(Math.round(total), market.money)
  const worth = (market.ready || hidden) && <button className="chip total" title={graph ? 'Back to the binder' : 'Show the graph'} aria-pressed={graph} aria-label={hidden ? 'Prices are hidden, open the graph page' : `Worth ${amount}, show the graph`} onClick={() => { setFinding(false); setGraph(!graph) }}><span className="num">{amount}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 17L9 11L13 15L21 7" /></svg></button>
  const search = <button className="many" title={touch ? 'Search' : `Search (${KEY} + F)`} aria-label="Search" aria-pressed={finding} onClick={openSearch}><Search /></button>
  const many = (
    <button className="many" disabled={aside /* no binder to see it on */} title={two ? 'Show 1 page' : 'Show 2 pages'} aria-label={two ? 'Show 1 page' : 'Show 2 pages'} onClick={() => {
      setDouble(!two); setTurn(null); setSwap(n => n + 1)
      try { localStorage.setItem(DOUBLE, two ? '0' : '1') } catch { /* not allowed here: it starts with two pages again */ }
    }}>
      {/* shows what u get */}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>{two ? <rect x="6" y="4" width="12" height="16" rx="2" /> : <path d="M12 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2H20a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2ZM12 4V20" />}</svg>
    </button>
  )

  return (
    <main className={`desk ${folded ? '' : 'open'} ${aside ? 'aside' : ''} ${finding ? 'seeking' : ''} ${graph || ghost ? 'charted' : ''} flex min-h-svh flex-col overflow-clip`} onPointerDown={e => { press.current = e.currentTarget.contains(e.target as Node) ? [e.clientX, e.clientY] : null }} onClick={flip}>
        <Space w={wide} h={tall} />
        {/* slides in when the binder opens */}
        <div className={`head ${phone ? 'rows' : touch ? '' : 'near'} ${folded ? '' : 'on'}`} style={touch ? undefined : { height: HEAD, width: Math.max(580, Math.min(width - 48, half * 2 * (1 + spread))) }} inert={folded}>
          <button className="logo" title="Close the binder" aria-label="Close the binder" onClick={() => { leave(); setTurn(null); setShut(true) }}><Title className="h-[34px] w-auto" /></button>
          {!phone && menu}
          {!phone && <div className="tools">{worth}{!touch && many}{search}</div>}
        </div>
        <div ref={area} className={`area ${folded ? 'middle' : ''} ${easing ? 'easing' : ''} ${finding ? 'away' : graph ? 'below' : ''}`} inert={aside} style={{ '--peek': `${tall - (area.current?.offsetTop ?? HEAD) - (phone ? 44 : tall < 430 ? 34 : 64)}px`, '--mid': `${(FOOT - HEAD - over) / 2}px` } as React.CSSProperties}>
          {/* a soft glow behind the binder: one for the open and one for the closed binder */}
          <div className={`glow ${folded ? '' : 'lit'}`} style={{ left: Math.max(-40, width / 2 - reachL), right: Math.max(-40, width / 2 - reachR) }} />
          <div className={`glow cover-glow ${folded ? 'lit' : ''}`} />
          <div ref={nearby} className="readied" style={{ width: (w - 6) * scale }} aria-hidden />
          {arrow(-1)}{arrow(1)}
          <div ref={floats} className={`relative z-[3] can-prev ${canNext ? 'can-next' : ''}`}>
            <Dots value={dots}><Binder3D
                key={`${cols}${touch}`} cols={cols} scale={scale}
                shut={folded} zipped={zipped} cover={<Cover />}
                cue={hint && <span className="cue"><Say>Unzip me!</Say><Hand /></span>}
                onUnzip={(left, x, y) => { zipLeft.current = left; sparks(x, y); setShut(false) }}
                width={width} tall={tall} w={w} spread={spread} done={done} turn={low === high ? null : turn}
                left={!low ? two ? <Controls onSearch={openSearch} onFilter={openFilter} /> : null : two ? <Page key={`${swap} ${low}`} cards={pages[low * 2 - 1]} per={per} /> : <Rear cards={pages[low - 1]} per={per} />}
                right={<Page key={`${swap} ${high}`} per={per} cards={pages[two ? high * 2 : high]} over={memo}>{pages.length ? undefined : none}</Page>}
                front={turn ? k => <Page cards={pages[two ? low * 2 : low]} per={per} column={k} /> : undefined}
                back={turn ? k => two ? <Page cards={pages[low * 2 + 1]} per={per} column={k} /> : <Rear cards={pages[low]} per={per} column={k} /> : undefined}
              /></Dots>
          </div>
        </div>
        <Finder below={touch || !area.current ? undefined : area.current.offsetTop + 14} views={SEARCHED} touch={touch} sets={SETS} open={finding} onOpen={setFinding} langs={Object.keys(CODE)} setsOf={(l, q) => [...new Set(CARDS.filter(c => c.b !== 'Dupes' && (!l || real(c).l === l) && (!eraIn(q) || eraOf(c) === eraIn(q))).map(c => real(c).s))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))} priced={priced} find={(q, own, lang, set, grade, sort) => { const m = q ? matcher(q) : () => true, hits = cards.filter(c => (own === 'dupes' ? c.b === 'Dupes' : own === 'other' ? c.b === 'Miscellaneous' : c.b !== 'Dupes' && (own === 'all' || (own === 'caught') === !!(c.h || c.p))) && (!lang || real(c).l === lang) && (!set || real(c).s === set) && (!grade || inState(c, grade)) && m(c)), same = (c: Card) => +(c.s.toLowerCase() === q.toLowerCase()); return sort === PLAIN ? hits.sort((a, b) => same(b) - same(a)) : byPrice(hits, sort) }} isOther={isOther} onPick={(c, from) => setOut({ i: cards.indexOf(c), from })} />
        {invited && <Connect onDone={check} />}
        {(graph || ghost) && points.length > 0 && <Worth veiled={hidden} onVeil={mine ? () => hide(!hidden) : undefined} out={!graph} box={phone && area.current ? [area.current.offsetTop, area.current.offsetHeight] : undefined} below={phone || tall <= 430 || !area.current ? undefined : area.current.offsetTop + 12} tall={tall} points={points} money={market.money} onMoney={market.setMoney} onClose={leave} />}
        {out && <BigCard liked={likes.mine(IDS[out.i])} likes={likes.count(IDS[out.i])} onLike={on => likes.like(IDS[out.i], on)} link={location.origin + location.pathname + link} rise={market.rise(IDS[out.i])} hidden={hidden} show={(c, from) => market.show(IDS[out.i], c, from)} market={(g, m) => market.market(IDS[out.i], g, m)} convert={market.convert} card={cards[out.i]} id={CARDS[out.i].b === 'Miscellaneous' ? undefined : IDS[out.i]} from={out.from} now={saved.get(IDS[out.i])} onSave={mine ? s => save(IDS[out.i], s) : undefined} onGone={() => { setOut(null); if (finding && !touch) setTimeout(() => document.querySelector<HTMLInputElement>('.ask input')?.focus(), 30) }} />}
        <div className="foot" style={over > FOOT ? { marginBottom: FOOT - over } : { height: FOOT - over }}>
          {/* phones: the menu and the search below the binder, close to the thumb */}
          {phone && <div className={`tray ${folded ? '' : 'on'}`} style={{ top: -over, height: FOOT }} inert={folded}>{worth}{menu}{search}</div>}
        </div>
    </main>
  )
}
