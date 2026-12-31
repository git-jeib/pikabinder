import { CODE, version } from './codes'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { Search, X } from 'lucide-react'
import { Pick } from './Edit'
import { useCut } from './cut'
import { Pokeball } from './Pokeball'
import { eraIn, ERAS } from './era'
import { symbolOf } from './symbols'
import shocked from './shocked.png'
import sticker from './sticker.png'

export type Found = { b: string; l: string; n: string; s: string; c: string; v: string; u?: string; h?: number; p?: string }
const MOST = 60 // so many rows at first, and again so many near the end of the list

function Thumb({ u }: { u?: string }) {
  const [broken, setBroken] = useState(false), src = useCut(u)
  return <span className="thumb">{src && !broken && <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBroken(true)} />}</span>
}

function Stamp({ set, lang }: { set: string; lang?: string }) {
  const s = symbolOf(set, lang), [broken, setBroken] = useState(false)
  return s && !broken ? <img className={`stamp ${s.dark ? 'flip' : ''} ${s.code ? 'code' : ''} ${s.big ? 'big' : ''}`} src={s.url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBroken(true)} /> : null
}

const OWN = ['All', 'Caught', 'Missing'] as const, ANY = 'All languages', EACH = 'All sets'
export type Own = typeof OWN[number]
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches

// all, caught or missing: the light behind the chosen one slides over
function Owned({ own, onOwn }: { own: Own; onOwn: (o: Own) => void }) {
  const box = useRef<HTMLDivElement>(null), was = useRef<{ left: string; width: string } | null>(null)
  useLayoutEffect(() => {
    const b = box.current!.querySelector<HTMLElement>('[aria-pressed=true]')!, light = box.current!.querySelector('i')!, to = { left: `${b.offsetLeft}px`, width: `${b.offsetWidth}px` }
    Object.assign(light.style, to)
    if (was.current && !calm()) light.animate([was.current, to], { duration: 150, easing: 'ease-in' })
    was.current = to
  }, [own])
  return <div className="owned" ref={box}><i aria-hidden />{OWN.map(o => <button key={o} type="button" aria-pressed={o === own} onMouseDown={e => e.preventDefault()} onClick={() => onOwn(o)}>{o}</button>)}</div>
}

// the search takes the place of the binder. Choosing a card takes it out, big
export function Finder<T extends Found>({ open, touch, sets, onOpen, langs, setsOf, find, isOther, onPick }: { open: boolean; touch: boolean; sets: string[]; onOpen: (o: boolean) => void; langs: string[]; setsOf: (lang: string, q: string) => string[]; find: (q: string, own: Own, lang: string, set: string) => T[]; isOther: (q: string) => boolean; onPick: (c: T, row: HTMLElement) => void }) {
  const [q, setQ] = useState(''), [on, setOn] = useState(0), list = useRef<HTMLDivElement>(null)
  const [most, setMost] = useState(MOST), asked = q.trim(), [own, setOwn] = useState<Own>('All'), [lang, setLang] = useState(ANY), [set, setSet] = useState(EACH), some = !!asked || own !== 'All' || lang !== ANY || set !== EACH
  const all = some && open ? find(asked, own, lang === ANY ? '' : lang, set === EACH ? '' : set) : [], rows = all.slice(0, most)
  const era = eraIn(asked), which = /^eras?$/i.test(asked) && own === 'All' && lang === ANY && set === EACH
  const names = useMemo(() => open ? setsOf(lang === ANY ? '' : lang, asked) : [], [open, lang, era]) // eslint-disable-line react-hooks/exhaustive-deps
  const sift = () => { setOn(0); list.current?.scrollTo(0, 0) }
  // the cards ease in with every other filter
  useEffect(() => { if (!calm()) list.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-in' }) }, [own, lang, set])
  useEffect(() => { if (open) { setQ(''); setOn(0); setOwn('All'); setLang(ANY); setSet(EACH) } }, [open])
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
  useEffect(() => setMost(MOST), [asked, own, lang, set, open])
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
        <Dialog.Content className={`finder ${touch ? 'touch' : ''}`} style={touch && free ? { '--from': `${free[0]}px`, '--free': `${free[1]}px` } as React.CSSProperties : undefined} aria-describedby={undefined} onInteractOutside={e => e.preventDefault() /* App.tsx does that, together with the graph */} onCloseAutoFocus={e => e.preventDefault()}>
          <Dialog.Title className="sr-only">Search cards</Dialog.Title>
          <label className="ask">
            <Search />
            <input autoFocus type="text" inputMode="search" enterKeyHint="search" placeholder="Search set, era, number" aria-label="Search cards by name, set, era, number or language" autoComplete="off" spellCheck={false}
              role="combobox" aria-expanded={rows.length > 0} aria-controls="found" aria-activedescendant={rows.length ? `found-${on}` : undefined}
              value={q} onChange={e => { setQ(e.target.value); setOn(0); list.current?.scrollTo(0, 0) }} onKeyDown={key} />
            {some && !which && <span aria-live="polite">{all.length}</span>}
            <button type="button" title="Back to the binder" aria-label="Close search" onClick={e => { e.preventDefault(); onOpen(false) }}><X /></button>
          </label>
          <div className="sift">
            <Owned own={own} onOwn={o => { setOwn(o); sift() }} />
            <Pick label="Language" show={lang === ANY ? 'Language' : undefined} value={lang} all={[ANY, ...langs]} onPick={l => { setLang(l); if (l !== ANY && !setsOf(l, asked).includes(set)) setSet(EACH); sift() }} />
            <Pick label="Set" show={set === EACH ? 'Set' : undefined} value={set} all={[EACH, ...names]} onPick={v => { setSet(v); sift() }} />
          </div>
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
                    <p className="of"><Stamp set={c.s} lang={c.l} /><span>{[c.s, c.c].filter(Boolean).join(', ')}</span></p>
                    <p>{[CODE[c.l], version(c)].filter(Boolean).join('\u2002')}</p>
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
