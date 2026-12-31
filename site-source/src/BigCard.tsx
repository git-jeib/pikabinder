import { CODE, version } from './codes'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { Check, Plus, Share as ShareIcon } from 'lucide-react'
import { Edit, type At } from './Edit'
import { Solid } from './Solid'
import { slow } from './slow'
import { FLY_MS, OUT_MS } from './settings'
import { cut, full, GRADES, type Grade, type Item, type Money, type Saved } from './saved'
import { Change, Way } from './Rise'
import type { Rise } from './market'
import { Pokeball } from './Pokeball'
import { Like } from './Like'

// r release date, a artist, f holo type; the other letters are explained in App.tsx
export type Shown = { l: string; n: string; s: string; c: string; v: string; u?: string; w?: string; g?: string[]; h?: number; p?: string; x?: number; r?: string; a?: string; f?: string; i?: string[] }
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches

const slid = [{ transform: 'none' }, { transform: 'translateY(-102%)', opacity: 1, filter: 'none' }]
const inSleeve = (from: HTMLElement) => from.querySelector<HTMLElement>('.sleeve > img, .sleeve > .nopic')
// it starts right at the tap, before the big card is made: that's heavy, and this keeps moving meanwhile
export const slideOut = (from: HTMLElement) => {
  const small = inSleeve(from), layer = from.closest<HTMLElement>('.layer')
  if (!small || calm()) return
  from.style.zIndex = '6' // above the pockets around it
  layer?.style.setProperty('overflow', 'visible', 'important') // the top row leaves the page
  return small.getAnimations().find(a => a.id === 'out') ?? small.animate(slid, { id: 'out', duration: OUT_MS, easing: 'cubic-bezier(.3,0,.3,1)', fill: 'forwards' })
}

// the card slides up out of its sleeve, still inside the 3D binder, and from there flies to the middle of the screen
function Flight({ card, id, grade, from, back, onZoom, onSwipe, onGone }: { onSwipe: () => void; onZoom: (z: boolean) => void; card: Shown; id?: string; grade?: Grade | null; from: HTMLElement; back: boolean; onGone: () => void }) {
  const big = useRef<HTMLDivElement>(null), [broken, setBroken] = useState(false), [over, setOver] = useState(false)
  const flip = (id || card.w) && card.u && !broken ? () => setOver(o => !o) : undefined
  const pic = useRef(inSleeve(from) ?? from.querySelector<HTMLElement>('.thumb')), flat = !!pic.current?.matches('.thumb') // from the search: no sleeve to come out of
  // how the big card has to be moved and scaled to lie exactly on the small one
  const onto = () => {
    const el = big.current!, b = el.getBoundingClientRect(), r = pic.current!.getBoundingClientRect()
    return `translate(${r.left + r.width / 2 - b.left - b.width / 2}px,${r.top + r.height / 2 - b.top - b.height / 2}px) scale(${r.width / b.width},${r.height / b.height})`
  }

  useLayoutEffect(() => {
    const el = big.current!, small = pic.current, layer = from.closest<HTMLElement>('.layer')
    let off = false, up: Animation | undefined
    if (small) {
      if (calm()) small.style.visibility = 'hidden'
      else if (flat) { small.style.visibility = 'hidden'; el.animate([{ transform: onto() }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.75,.2,1)' }) }
      else {
        // slow phones: nearly see-through instead of hidden, so it's already drawn when the flight starts
        if (slow()) { el.style.opacity = '.003'; el.style.willChange = 'transform' } else el.style.visibility = 'hidden'
        up = slideOut(from)
        up?.finished.then(() => {
          if (off) return
          const start = onto()
          el.style.visibility = el.style.opacity = ''; small.style.visibility = 'hidden'
          el.animate([{ transform: start }, { transform: 'none' }], { duration: FLY_MS, easing: 'cubic-bezier(.2,.75,.2,1)' }).finished.then(() => { el.style.willChange = '' }).catch(() => {})
        }).catch(() => {})
      }
    }
    return () => {
      off = true
      up?.cancel()
      from.style.zIndex = ''
      layer?.style.removeProperty('overflow')
      if (small) small.style.visibility = ''
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // and the same way back into the sleeve
  useEffect(() => {
    if (!back) return
    const el = big.current!, small = pic.current
    let off = false
    const end = () => { if (!off) onGone() }
    if (calm()) end()
    else if (!small || !from.isConnected) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.then(end, end)
    else {
      const down = () => {
        if (off) return
        if (flat) return end()
        small.style.visibility = ''; el.style.visibility = 'hidden'
        small.getAnimations().forEach(a => a.cancel())
        small.animate([...slid].reverse(), { duration: 340, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' }).finished.then(end, end)
      }
      // closed again before it was out of the sleeve
      if (el.style.visibility === 'hidden' || el.style.opacity) down()
      else {
        const now = getComputedStyle(el).transform // it can still be on its way
        el.getAnimations().forEach(a => a.cancel())
        el.animate([{ transform: now === 'none' ? 'none' : now }, { transform: onto() }], { duration: FLY_MS, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }).finished.then(down, down)
      }
    }
    return () => { off = true }
  }, [back]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`bigcard ${flip ? 'flips' : ''}`} ref={big} {...(flip && { role: 'button', tabIndex: 0, 'aria-label': 'Flip the card', onClick: (e: React.MouseEvent) => { if (back) return; e.stopPropagation(); flip() }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip() } } })}>
      {card.u && !broken ? <Solid src={card.u} alt={`${card.n}, ${card.s} ${card.c}`} foil={card.f} real={card.g} id={id} rear={card.w} grade={grade} over={over && !back} away={back} onZoom={onZoom} onSwipe={onSwipe} like={flat ? pic.current!.querySelector<HTMLElement>('img') : pic.current} onError={() => setBroken(true)} /> : <div className="nopic"><b>{card.n}</b><span>{card.s}</span><span>{card.c || card.v}</span></div>}
    </div>
  )
}

// the link that opens this card. On a phone it opens the share menu, on a PC it copies it
function Share({ link, name }: { link: string; name: string }) {
  const [done, setDone] = useState(false)
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1600); return () => clearTimeout(t) }, [done])
  const send = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (matchMedia('(pointer:coarse)').matches && navigator.share) try { return await navigator.share({ title: name, url: link }) } catch (e) { if ((e as Error).name === 'AbortError') return }
    // some browsers only allow the old way
    const old = () => {
      let ok = false
      const put = (e: ClipboardEvent) => { e.preventDefault(); e.clipboardData?.setData('text/plain', link); ok = true }
      document.addEventListener('copy', put); document.execCommand('copy'); document.removeEventListener('copy', put)
      return ok
    }
    try { await navigator.clipboard.writeText(link); setDone(true) } catch { if (old()) setDone(true); else prompt('Copy the link', link) }
  }
  return <button className="change" aria-label={done ? 'Link copied' : 'Share a link to this card'} title={done ? 'Link copied' : 'Share link'} onClick={send}>{done ? <Check /> : <ShareIcon />}</button>
}

// one card taken out of the binder: big, with its details. A click on it turns it over, a click next to it puts it back (id: its name, only for cards with a Pokémon back)
// on my own devices it can be added or changed here (onSave)
export function BigCard({ liked, likes, onLike, link, card, id, from, now, show, market, convert, rise, onSave, onGone, hidden }: { liked: boolean; likes: number; onLike: (on: boolean) => Promise<boolean>; convert: (n: number, from: Money, to: Money) => number | null; link: string; hidden?: boolean; rise?: Rise | null; show: (i: Item, from?: Money | null) => string | null; market?: (g: Grade, m: Money) => number | null; card: Shown; id?: string; from: HTMLElement; now?: Saved; onSave?: (s: Saved) => Promise<string>; onGone: () => void }) {
  const [back, setBack] = useState(false), [edit, setEdit] = useState(false), [zoomed, setZoomed] = useState(false)
  const leave = useCallback(() => setBack(true), []), away = () => edit ? shut() : leave() // first only the form closes
  // the form needs room: the card and its details glide to their new place and size
  const box = useRef<HTMLDivElement>(null), was = useRef<[Element, DOMRect][]>([])
  const change = (on: boolean) => { was.current = [...box.current!.querySelectorAll('.bigcard, .facts')].map(el => [el, el.getBoundingClientRect()]); setEdit(on) }
  useLayoutEffect(() => {
    if (!calm()) for (const [el, a] of was.current) {
      const b = el.getBoundingClientRect(), k = el.matches('.bigcard') ? a.width / b.width : 1
      el.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${k})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.75,.2,1)' })
    }
    was.current = []
  }, [edit])
  // the form fades away, then the details fade in
  const hold = useRef<HTMLDivElement>(null), going = useRef(false)
  const shut = () => {
    const el = hold.current
    if (!el || calm()) return change(false)
    if (going.current) return
    going.current = true
    const end = () => { going.current = false; change(false) }
    el.style.pointerEvents = 'none'
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-4px)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' }).finished.then(end, end)
  }
  const own = card.h || card.p, price = !own && id ? show(['NM', null]) : null, mark = now?.caught ? now : undefined, copies: Item[] = own && id ? mark?.items?.length ? mark.items : [['NM', null]] : [] // nothing chosen: one Near Mint
  const [at, setAt] = useState<At>() // where I clicked, so the form starts there
  const openAt = (where?: At) => (e: React.MouseEvent) => { e.stopPropagation(); setAt(where); change(true) }, open = openAt(), can = !!onSave && !!own
  // the tap that closes a menu does only that: it doesn't also close the form or turn the card
  const closing = useRef(false)
  // the astronaut waits: nobody sees it behind the card. As a class, since body:has() in the css made the browser check the whole page at every change
  useEffect(() => { const s = document.querySelector('.space'); s?.classList.add('hushed'); return () => s?.classList.remove('hushed') }, [])
  // phones: a lighter kind of window. The full one locks scrolling and focus, and for that the browser goes over the whole page. There's nothing to scroll, and the card fills the screen
  const [finger] = useState(() => matchMedia('(pointer:coarse)').matches)
  useEffect(() => { if (!finger) return; const d = document.querySelector('.desk'); d?.setAttribute('aria-hidden', 'true'); return () => d?.removeAttribute('aria-hidden') }, [finger])
  useEffect(() => {
    const down = () => { closing.current = !!document.querySelector('.menu[data-state=open]') }
    addEventListener('pointerdown', down, true)
    return () => removeEventListener('pointerdown', down, true)
  }, [])
  return (
    <Dialog.Root open modal={!finger} onOpenChange={away}>
      <Dialog.Portal>
        {finger ? <div className={`dark ${back ? 'gone' : ''}`} /> : <Dialog.Overlay className={`dark ${back ? 'gone' : ''}`} />}
        <Dialog.Content ref={box} className={`taken ${edit ? 'edits ' : ''}${back ? 'gone' : zoomed ? 'zoomed' : ''}`} aria-describedby={undefined} onClick={away} onClickCapture={e => { if (closing.current && e.detail && e.currentTarget.contains(e.target as Node)) e.stopPropagation() }} onInteractOutside={e => e.preventDefault() /* it fills the screen: only a tap that closes a menu lands outside */} onOpenAutoFocus={e => { e.preventDefault(); const el = e.currentTarget as HTMLElement, go = () => { if (el.isConnected && !el.contains(document.activeElement)) el.focus({ preventScroll: true }) }; if (matchMedia('(pointer:coarse)').matches) setTimeout(go, 900); else go() /* on a phone after the flight: it makes the browser measure the whole page */ }}>
          <Flight card={card} id={id} grade={copies[0]?.[0]} from={from} back={back} onZoom={setZoomed} onSwipe={leave} onGone={onGone} />
          {/* on my own devices a click on any of the text opens the form */}
          <div className={`facts ${edit ? 'editing' : ''} ${can && !edit ? 'opens' : ''}`} onClick={can && !edit ? e => { if ((e.target as HTMLElement).closest('.name, .kind, .worth')) open(e) } : undefined}>
            <div className="name"><Dialog.Title>{card.n}</Dialog.Title><span className="set">{[(card.i?.[0] ?? card.s).replace(/Promos/, 'Promo'), card.i ? card.p!.split(' ').pop() : card.c].filter(Boolean).join(', ')}</span></div>
            <p className="kind"><span className={own ? 'ball' : 'ball not'} role="img" aria-label={own ? 'Caught' : 'Not caught yet'} title={own ? 'Caught' : 'Not caught yet'}><Pokeball /></span>{[CODE[card.i ? card.p!.split(' ')[0] : card.l], card.i?.[2] ?? version(card), card.i ? card.i[1] : card.r?.slice(0, 4)].filter(Boolean).map(t => <span key={t as string}>{t} </span>)}</p>
            {edit && onSave ? <div className="hold" ref={hold} onClick={e => e.stopPropagation()}><Edit hidden={hidden} market={market} convert={convert} at={at} now={now} own={!!own} onSave={onSave} onClose={shut} /></div> : <>
              {/* every condition I have, with what it's worth */}
              {(copies.length > 0 || price) && (
                <div className={`worth ${copies.length > 1 ? 'priced' : ''}`}>
                  {price && <div>{rise && <Way rise={rise} />}<b className="cost">{price}</b>{rise && <Change rise={rise} />}</div>}
                  {copies.map((c, i) => { const [g, typed] = c, worth = show(c, mark?.currency), less = !hidden && worth ? cut(g) : 0, price = less ? show(['NM', full(c)], mark?.currency) : worth, moved = price && (typed == null || !mark?.currency) ? rise : null; return ( // a worn card: the full price and what its condition takes off
                    <div key={i}>
                      {copies.length > 1 && <span>#{i + 1}</span>}
                      {moved && <Way rise={moved} />}
                      {price && (can ? <button className="cost" title="Edit price" onClick={openAt({ row: i, price: true })}>{price}</button> : <b className="cost">{price}</b>)}
                      {less > 0 && <em>−{less}%</em>}
                      {!price && can && <button className="noprice" onClick={openAt({ row: i, price: true })}>Add price</button>}
                      {can ? <button title={`${GRADES[g]}, edit`} onClick={openAt({ row: i })}>{g}</button> : <i title={GRADES[g]}>{g}</i>}
                      {moved && <Change rise={moved} short={copies.length > 1} />}
                    </div>
                  ) })}
                </div>
              )}
              <div className="acts">{onSave && !own && <button className="plusone" onClick={open}><Plus />Add card</button>}<Like on={liked} count={likes} onLike={onLike} /><Share link={link} name={card.n} /></div>
            </>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
