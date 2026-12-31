import { CODE, real } from './codes'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { Search, X } from 'lucide-react'
import { choice, Filters, MOVES, SHORT } from './Drill'
import { GRADES, type Grade } from './saved'
import { light, useCut } from './cut'
import { Pokeball } from './Pokeball'
import { eraIn, ERAS } from './era'
import { symbolOf } from './symbols'
import shocked from './shocked.webp'
import { STICKER as sticker } from './pics'

export type Found = { b: string; l: string; n: string; s: string; c: string; v: string; u?: string; h?: number; p?: string; q?: number; i?: string[] }
const MOST = 60 // so many rows at first, and again so many near the end of the list

function Thumb({ u }: { u?: string }) {
  const [broken, setBroken] = useState(false), [whole, setWhole] = useState(false), full = useCut(u), src = whole ? full : light(full, 60 * devicePixelRatio)
  return <span className="thumb">{src && !broken && <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => src === full ? setBroken(true) : setWhole(true)} />}</span>
}

function Stamp({ set, lang }: { set: string; lang?: string }) {
  const s = symbolOf(set, lang), [broken, setBroken] = useState(false)
  return s && !broken ? <img className={`stamp ${s.dark ? 'flip' : ''} ${s.code ? 'code' : ''} ${s.big ? 'big' : ''}`} src={s.url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBroken(true)} /> : null
}

export const CONDS = Object.keys(GRADES) as Grade[], WORN = 'Any condition', PLAIN = 'Binder order', SORTS = [PLAIN, 'Performers', 'Highest price', 'Lowest price'] as const
export type Sort = typeof SORTS[number]
const ANY = 'All languages', EACH = 'All sets'
export type Own = 'caught' | 'all' | 'missing' | 'dupes' | 'other'
export type View = { id: Own; label: string; icon: React.ComponentType }
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches

// the search takes the place of the binder. Choosing a card takes it out, big
export function Finder<T extends Found>({ below, open, touch, sets, onOpen, langs, setsOf, find, priced, isOther, onPick, views }: { below?: number; views: readonly View[]; open: boolean; touch: boolean; sets: string[]; onOpen: (o: boolean) => void; langs: string[]; setsOf: (lang: string, q: string) => string[]; find: (q: string, own: Own, lang: string, set: string, grade: Grade | '', sort: Sort) => T[]; priced: boolean; isOther: (q: string) => boolean; onPick: (c: T, row: HTMLElement) => void }) {
  const [q, setQ] = useState(''), [on, setOn] = useState(0), list = useRef<HTMLDivElement>(null)
  const [most, setMost] = useState(MOST), asked = q.trim(), [own, setOwn] = useState<Own>('all'), [lang, setLang] = useState(ANY), [set, setSet] = useState(EACH), [grade, setGrade] = useState<Grade | typeof WORN>(WORN), [order, setSort] = useState<Sort>(PLAIN), sort = priced ? order : PLAIN
  const plain = own === 'all' && lang === ANY && set === EACH && grade === WORN && sort === PLAIN, some = !!asked || !plain
  const all = some && open ? find(asked, own, lang === ANY ? '' : lang, set === EACH ? '' : set, grade === WORN ? '' : grade, sort) : [], rows = all.slice(0, most)
  const era = eraIn(asked), which = /^eras?$/i.test(asked) && plain
  const names = useMemo(() => open ? setsOf(lang === ANY ? '' : lang, asked) : [], [open, lang, era]) // eslint-disable-line react-hooks/exhaustive-deps
  const sift = () => { setOn(0); list.current?.scrollTo(0, 0) }
  // the cards ease in with every other filter
  useEffect(() => { if (!calm()) list.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-in' }) }, [own, lang, set, grade, sort])
  useEffect(() => { if (open) { setQ(''); setOn(0); setOwn('all'); setLang(ANY); setSet(EACH); setGrade(WORN); setSort(PLAIN) } }, [open])
  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [on])
  // phones: the part of the screen that the keyboard leaves free, so the results never hide behind it
  const [free, setFree] = useState<[number, number]>()
  useEffect(() => {
    const v = window.visualViewport
    if (!open || !touch || !v) return
    const see = () => setFree([v.offsetTop, v.height])
    see()
    v.addEventListener('resize', see); v.addEventListener('scroll', see)
    return () => { v.removeEventListener('resize', see); v.removeEventListener('scroll', see) }
  }, [open, touch])
  const other = !!asked && !all.length && isOther(asked)
  useEffect(() => setMost(MOST), [asked, own, lang, set, grade, sort, open])
  // on a phone the keyboard goes away first, so it isn't back when the card is
  const take = (c: T, row: HTMLElement) => { if (touch) (document.activeElement as HTMLElement | null)?.blur(); onPick(c, row) }
  const key = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (step && rows.length) { e.preventDefault(); setOn((on + step + rows.length) % rows.length) }
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && rows[on]) { e.preventDefault(); const row = document.getElementById(`found-${on}`); if (row) take(rows[on], row) }
  }
  return (
    <Dialog.Root modal={false} open={open} onOpenChange={onOpen}>
      <Dialog.Portal>
        <Dialog.Content className={`finder ${touch ? 'touch' : ''}`} style={touch && free ? { '--from': `${free[0]}px`, '--free': `${free[1]}px` } as React.CSSProperties : below ? { top: below, maxHeight: `calc(100dvh - ${below + 20}px)` } : undefined} aria-describedby={undefined} onInteractOutside={e => e.preventDefault() /* App.tsx does that, together with the graph */} onCloseAutoFocus={e => e.preventDefault()}>
          <Dialog.Title className="sr-only">Search cards</Dialog.Title>
          <label className="ask">
            <Search />
            <input autoFocus type="text" inputMode="search" enterKeyHint="search" placeholder="Search set, era, number" aria-label="Search cards by name, set, era, number or language" autoComplete="off" spellCheck={false}
              role="combobox" aria-expanded={rows.length > 0} aria-controls="found" aria-activedescendant={rows.length ? `found-${on}` : undefined}
              value={q} onChange={e => { setQ(e.target.value); setOn(0); list.current?.scrollTo(0, 0) }} onKeyDown={key} />
            {some && !which && <span aria-live="polite">{all.length}</span>}
            <Filters list={[
              // the same list as in the menu of the binder. All Pikas starts over there too
              choice({ label: 'Show', value: own, plain: 'all', all: views.map(v => v.id), names: Object.fromEntries(views.map(v => [v.id, v.label])), icons: Object.fromEntries(views.map(v => [v.id, v.icon])), look: 'listed', onPick: o => { setOwn(o); if (o === 'all') { setLang(ANY); setSet(EACH); setSort(PLAIN) } if (o === 'all' || o === 'missing') setGrade(WORN); sift() } }),
              choice({ label: 'Language', value: lang, plain: ANY, all: [ANY, ...langs], names: { ...SHORT, ...CODE }, main: [ANY, 'English', 'Japanese'], tips: Object.fromEntries(langs.map(l => [l, l])), onPick: l => { setLang(l); if (l !== ANY && !setsOf(l, asked).includes(set)) setSet(EACH); sift() } }),
              // only a card I have has a condition
              choice<Grade | typeof WORN>({ label: 'Condition', value: grade, plain: WORN, all: [WORN, ...CONDS], names: SHORT, main: [WORN, 'NM', 'LP'], tips: GRADES, onPick: g => { setGrade(g); if (g !== WORN && own === 'missing') setOwn('all'); sift() } }),
              ...priced ? [choice({ label: 'Sort', value: sort, plain: PLAIN, all: SORTS, tips: MOVES, look: 'long', onPick: v => { setSort(v); sift() } })] : [],
              choice({ label: 'Set', value: set, plain: EACH, all: [EACH, ...names], look: 'long', onPick: v => { setSet(v); sift() } }),
            ]} />
            <button type="button" title="Back to the binder" aria-label="Close search" onClick={e => { e.preventDefault(); onOpen(false) }}><X /></button>
          </label>
          {(!some || which) && (
            <div className="sets" role="group" aria-label={which ? 'Eras' : 'Sets'}>
              {/* on a PC the cursor stays in the search; on a phone the keyboard goes away, so u see the results */}
              {(which ? ERAS : sets).map(s => <button key={s} type="button" onMouseDown={e => e.preventDefault()} onClick={() => { setQ(s); setOn(0); if (touch) (document.activeElement as HTMLElement | null)?.blur() }}>{!which && <span className="slot"><Stamp set={s} /></span>}{s}</button>)}
            </div>
          )}
          {!which && rows.length > 0 && (
            <div className="found" id="found" role="listbox" aria-label="Cards" ref={list} onScroll={e => { const l = e.currentTarget; if (all.length > most && l.scrollHeight - l.scrollTop - l.clientHeight < 600) setMost(most + MOST) }} onTouchMove={() => (document.activeElement as HTMLElement | null)?.blur()}>
              {rows.map((c, i) => (
                <div key={`${c.b}${c.l}${c.s}${c.c}${c.v}${c.n}`} id={`found-${i}`} role="option" aria-selected={i === on} className={c.h || c.p ? 'row' : 'row missing'} onPointerMove={e => { if (e.pointerType === 'mouse') setOn(i) }} onClick={e => take(c, e.currentTarget)}>
                  <Thumb u={c.u} />
                  <div>
                    <b>{c.n}{(c.h || c.p) && <i role="img" aria-label="Caught" title="Caught"><Pokeball /></i>}</b>
                    <p className="of"><Stamp set={real(c).s} lang={real(c).l} /><span>{[real(c).s, real(c).c].filter(Boolean).join(', ')}</span></p>
                    <p>{[CODE[real(c).l], real(c).v].filter(Boolean).join('\u2002')}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {some && !rows.length && (
            <div className="nope">
              <img src={other ? shocked : sticker} alt="" draggable={false} />
              <div><b>{other ? 'That’s not Pikachu!' : 'No Pika found!'}</b><p>{other ? 'Only Pikas live in this binder.' : asked ? 'Try a name, set or number.' : 'Try another filter.'}</p></div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
