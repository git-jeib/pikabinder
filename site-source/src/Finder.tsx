import { useEffect, useRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { Search, X } from 'lucide-react'
import { Pokeball } from './Pokeball'
import shocked from './shocked.png'
import sticker from './sticker.png'

export type Found = { b: string; l: string; n: string; s: string; c: string; v: string; u?: string; h?: number; p?: string }
const MOST = 60 // more rows than this don't help anybody, a longer search does

function Thumb({ u }: { u?: string }) {
  const [broken, setBroken] = useState(false)
  return <span className="thumb">{u && !broken && <img src={u} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBroken(true)} />}</span>
}

// the search: a pop up with a list of cards. Choosing one opens the binder on its page
export function Finder<T extends Found>({ open, touch, sets, onOpen, find, isOther, onPick }: { open: boolean; touch: boolean; sets: string[]; onOpen: (o: boolean) => void; find: (q: string) => T[]; isOther: (q: string) => boolean; onPick: (c: T) => void }) {
  const [q, setQ] = useState(''), [on, setOn] = useState(0), list = useRef<HTMLDivElement>(null)
  const asked = q.trim(), all = asked && open ? find(asked) : [], rows = all.slice(0, MOST)
  useEffect(() => { if (open) { setQ(''); setOn(0) } }, [open])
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
  const key = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (step && rows.length) { e.preventDefault(); setOn((on + step + rows.length) % rows.length) }
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && rows[on]) { e.preventDefault(); onPick(rows[on]) }
  }
  return (
    <Dialog.Root open={open} onOpenChange={onOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content className={`finder ${touch ? 'touch' : ''}`} style={touch && free ? { '--from': `${free[0]}px`, '--free': `${free[1]}px` } as React.CSSProperties : undefined} aria-describedby={undefined} onCloseAutoFocus={e => e.preventDefault()}>
          <Dialog.Title className="sr-only">Search cards</Dialog.Title>
          <label className="ask">
            <Search />
            <input autoFocus type="text" inputMode="search" enterKeyHint="search" placeholder="Search set, number, language" aria-label="Search cards by name, set, number or language" autoComplete="off" spellCheck={false}
              role="combobox" aria-expanded={rows.length > 0} aria-controls="found" aria-activedescendant={rows.length ? `found-${on}` : undefined}
              value={q} onChange={e => { setQ(e.target.value); setOn(0); list.current?.scrollTo(0, 0) }} onKeyDown={key} />
            {asked && <span aria-live="polite">{all.length}</span>}
            {touch && <button type="button" aria-label="Close search" onClick={e => { e.preventDefault(); onOpen(false) }}><X /></button>}
          </label>
          {!asked && (
            <div className="sets" role="group" aria-label="Sets">
              <p>Try a set</p>
              {/* on a PC the cursor stays in the search; on a phone the keyboard goes away, so u see the results */}
              {sets.map(s => <button key={s} type="button" onMouseDown={e => e.preventDefault()} onClick={() => { setQ(s); setOn(0); if (touch) (document.activeElement as HTMLElement | null)?.blur() }}>{s}</button>)}
            </div>
          )}
          {rows.length > 0 && (
            <div className="found" id="found" role="listbox" aria-label="Cards" ref={list} onTouchMove={() => (document.activeElement as HTMLElement | null)?.blur()}>
              {rows.map((c, i) => (
                <div key={`${c.b}${c.l}${c.s}${c.c}${c.v}${c.n}`} id={`found-${i}`} role="option" aria-selected={i === on} className={c.h || c.p ? 'row' : 'row missing'} onPointerMove={e => { if (e.pointerType === 'mouse') setOn(i) }} onClick={() => onPick(c)}>
                  <Thumb u={c.u} />
                  <div>
                    <b>{c.n}</b>
                    <p>{[c.s, c.c].filter(Boolean).join(' · ')}</p>
                    <p>{[c.l, c.v !== 'Standard' && c.v].filter(Boolean).join(' · ')}</p>
                  </div>
                  {(c.h || c.p) && <i role="img" aria-label="Caught" title="Caught"><Pokeball /></i>}
                </div>
              ))}
              {all.length > MOST && <p className="rest">{all.length - MOST} more. Type a bit more to find them.</p>}
            </div>
          )}
          {asked && !rows.length && (
            <div className="nope">
              <img src={other ? shocked : sticker} alt="" draggable={false} />
              <div><b>{other ? 'That’s not Pikachu!' : 'No Pika found!'}</b><p>{other ? 'Only Pikas live in this binder.' : 'Try a name, set or number.'}</p></div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
