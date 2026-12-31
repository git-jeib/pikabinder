import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DropdownMenu as Menu } from 'radix-ui'
import { Check, ChevronDown, Plus, Trash2, X } from 'lucide-react'
import { cut, full, part, GRADES, MONEY, type Grade, type Item, type Money, type Saved } from './saved'

const LAST = 'pika-money' // the currency I typed last
const last = () => { try { return MONEY.find(m => m === localStorage.getItem(LAST)) ?? 'PHP' } catch { return 'PHP' as Money } }
const ALL = Object.keys(GRADES) as Grade[]

// the site's own menu for a short choice. A finger opens it when it lets go, so a slide over it stays a slide
export function Pick<T extends string>({ label, show, value, all, tips, busy, onPick }: { label: string; show?: string; value: T; all: readonly T[]; tips?: Record<T, string>; busy?: boolean; onPick: (v: T) => void }) {
  const [open, setOpen] = useState(false), finger = useRef(false)
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger type="button" className="pick" aria-label={`${label}: ${value}`} title={tips?.[value]} disabled={busy} onPointerDown={e => { finger.current = e.pointerType !== 'mouse'; if (finger.current) e.preventDefault() }} onClick={() => { if (finger.current) setOpen(true); finger.current = false }}><span>{show ?? value}</span><ChevronDown /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu small" align="start" sideOffset={6} collisionPadding={12}>
          <Menu.RadioGroup value={value} onValueChange={v => onPick(v as T)}>
            {all.map(v => <Menu.RadioItem key={v} value={v} title={tips?.[v]} className="item">{v}<Menu.ItemIndicator><Check /></Menu.ItemIndicator></Menu.RadioItem>)}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

// one copy: slide it to the left to take it away, or use the x that shows under the mouse
function Copy({ show, fresh, busy, label, onDrop, children }: { show: boolean; fresh: boolean; busy: boolean; label: string; onDrop?: () => void; children: React.ReactNode }) {
  const row = useRef<HTMLDivElement>(null), slide = useRef<HTMLDivElement>(null), from = useRef<{ x: number; y: number; on: boolean; by: number } | null>(null), gone = useRef(false)
  const to = (by: number) => { slide.current!.style.transform = by ? `translateX(${by}px)` : ''; row.current!.style.setProperty('--gone', `${Math.min(1, -by / 90)}`) }
  const drop = () => {
    if (gone.current || !onDrop) return
    gone.current = true
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return onDrop()
    slide.current!.animate([{}, { transform: 'translateX(-110%)', opacity: 0 }], { duration: 160, easing: 'ease-in', fill: 'forwards' })
    row.current!.animate([{ height: `${row.current!.offsetHeight}px`, marginBottom: '0px' }, { height: '0px', marginBottom: '-8px' }], { duration: 170, delay: 110, easing: 'ease-out', fill: 'forwards' }).finished.then(onDrop, onDrop)
  }
  // on a touch screen one row moves a little when the form opens, so it's clear that it slides
  useEffect(() => {
    if (!show || !onDrop || !matchMedia('(hover:none) and (prefers-reduced-motion:no-preference)').matches) return
    const t = { duration: 900, delay: 500, easing: 'ease-in-out' }
    const a = [slide.current!.animate([{ transform: 'none' }, { transform: 'translateX(-46px)', offset: 0.35 }, { transform: 'translateX(-46px)', offset: 0.6 }, { transform: 'none' }], t), row.current!.querySelector('em')!.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], t)]
    return () => a.forEach(x => x.cancel())
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const end = (done: boolean) => {
    const f = from.current
    from.current = null
    if (!f?.on) return
    if (done && f.by < -90) return drop()
    slide.current!.animate([{ transform: `translateX(${f.by}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' })
    to(0)
  }
  return (
    <div className={fresh ? 'copy fresh' : 'copy'} ref={row}
      onPointerDown={e => { if (onDrop && !busy && e.isPrimary && e.button === 0 && !(e.pointerType === 'mouse' && (e.target as HTMLElement).closest('button,input'))) from.current = { x: e.clientX, y: e.clientY, on: false, by: 0 } }}
      onPointerMove={e => {
        const f = from.current
        if (!f || !e.isPrimary) return
        const x = e.clientX - f.x
        if (!f.on) { if (Math.abs(x) < 8 || Math.abs(x) < Math.abs(e.clientY - f.y)) return; f.on = true; e.currentTarget.setPointerCapture(e.pointerId) }
        to(f.by = Math.min(0, x))
      }}
      onPointerUp={() => end(true)} onPointerCancel={() => end(false)}>
      <em aria-hidden><Trash2 /></em>
      <div ref={slide}>
        {children}
        {onDrop && <button type="button" className="drop" aria-label={`Remove ${label}`} title="Remove" disabled={busy} onClick={drop}><X /></button>}
      </div>
    </div>
  )
}

export type At = { row: number; price?: boolean } // where I clicked
type Row = { id: number; grade: Grade; typed: string | null; old?: string | null; was?: { item: Item; typed: string | null }; from?: { typed: string | null; money: Money } } // typed: the price of a Near Mint one, what the condition takes off is next to it. was: how it's saved now. null: the market price is filled in, and it keeps following the market. old: the price was hidden when the form opened, it shows as dots until I type a new one
const number = (t: string | null) => { const c = (t ?? '').replace(/[\s,]/g, ''), n = Number(c); return !c ? null : n >= 0 && n < 1e9 ? Math.round(n * 100) / 100 : NaN }
// only digits, commas and one point with two digits after it, also when something is pasted
const digits = (t: string) => { const [a, ...b] = t.replace(/[^\d.,]/g, '').split('.'); return b.length ? `${a}.${b.join('').replace(/,/g, '').slice(0, 2)}` : a }
const shown = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })

// a row for every copy I have: its price and its condition. Only shown on my own devices
export function Edit({ at, now, own: has, market, convert, hidden, onSave, onClose }: { convert: (n: number, from: Money, to: Money) => number | null; hidden?: boolean; market?: (g: Grade, m: Money) => number | null; at?: At; now?: Saved; own: boolean; onSave: (s: Saved) => Promise<string>; onClose: () => void }) {
  const [own] = useState(has) // it stays the same while the form fades away after saving
  const [rows, setRows] = useState<Row[]>(() => (own && now?.items?.length ? now.items : [['NM', null] as Item]).map((item, id) => { const [grade, price] = item, typed = price == null ? null : shown(full(item)!); return { id, grade, typed, was: { item, typed }, ...(hidden && { old: typed }) } }))
  const [first] = useState(rows.length), next = useRef(first), [money, setMoney] = useState<Money>(now?.currency ?? last())
  const [busy, setBusy] = useState(false), [slow, setSlow] = useState(false), [wrong, setWrong] = useState('')
  const form = useRef<HTMLFormElement>(null)
  useLayoutEffect(() => {
    const row = at && form.current!.querySelectorAll('.copy')[at.row]
    if (at?.price) row?.querySelector('input')?.select()
    else row?.querySelector<HTMLElement>('.grade .pick')?.focus({ focusVisible: true } as FocusOptions)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // another currency: the prices are worked out again with the rates of today. from: what I typed myself, so going back gives exactly that again
  const swap = (to: Money) => {
    const next = rows.map((r): Row => {
      const from = r.from ?? { typed: r.typed, money }, n = number(from.typed)
      // a hidden price stays dots
      const put = (typed: string | null): Row => ({ ...r, typed, ...(r.old !== undefined && r.old === r.typed && { old: typed }) })
      if (from.money === to) return { ...put(from.typed), from: undefined }
      if (!n) return r
      const by = convert(n, from.money, to)
      return by === null ? r : { ...put(shown(by)), from }
    })
    if (to !== money && rows.some((r, i) => number(r.typed) && next[i] === r)) return setWrong('No exchange rates yet. Try again in a moment.')
    setWrong(''); setRows(next); setMoney(to)
  }
  const change = (id: number, to: Partial<Row>) => { setWrong(''); setRows(rs => rs.map(r => r.id === id ? { ...r, ...to, ...('typed' in to && { from: undefined }) } : r)) }
  const add = () => { setRows(rs => [...rs, { id: next.current++, grade: 'NM', typed: rs[0] && !hidden ? rs[0].typed : null, ...(hidden && { old: null }) }]); const t = performance.now(), down = () => { const l = form.current?.querySelector('.copies'); if (l) l.scrollTop = l.scrollHeight; if (performance.now() - t < 300) requestAnimationFrame(down) }; requestAnimationFrame(down) } // the new row opens, the list follows
  const send = async (s: Saved) => { setBusy(true); setWrong(''); const late = setTimeout(() => setSlow(true), 600), no = await onSave(s); clearTimeout(late); setSlow(false); if (!no) return onClose(); setBusy(false); setWrong(no) }
  // nothing changed yet: nothing to save. The currency only counts with a price
  const state = JSON.stringify([rows.map(r => [r.grade, String(number(r.typed))]), rows.some(r => r.typed?.trim()) && money]), [begin] = useState(state), same = own && state === begin
  const out = own && !rows.length // no copy left: the button asks to remove it
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (busy || same) return
    if (out) return send({ caught: false, items: null, currency: null })
    // saved is what the copy is really worth. A price I didn't touch stays exactly the same, also one I can't see
    const items = rows.map((r): Item => { const n = number(r.typed), { item, typed } = r.was ?? {}; return item && r.typed === typed && (hidden || r.grade === item[0]) ? [r.grade, item[1]] : [r.grade, n && Math.round(n * part(r.grade) * 100) / 100] }), priced = items.some(([, p]) => p !== null)
    if (items.some(([, p]) => Number.isNaN(p))) return setWrong('Type the price as a number, like 250 or 99.50.')
    if (priced) try { localStorage.setItem(LAST, money) } catch { /* not allowed here: starts with PHP again */ }
    send({ caught: true, items, currency: priced ? money : null })
  }
  return (
    <form ref={form} className="edit" onSubmit={submit}>
      {rows.length > 0 && <div className="copies">
        {rows.map((r, i) => (
          <Copy key={r.id} show={r.id === first - 1} fresh={r.id >= first} busy={busy} label={`#${i + 1}`} onDrop={own || rows.length > 1 ? () => setRows(rs => rs.filter(o => o.id !== r.id)) : undefined}>
            {rows.length > 1 && <span>#{i + 1}</span>}
            <div className="price">
              {i ? <b>{money}</b> : <Pick label="Currency" value={money} all={MONEY} busy={busy} onPick={swap} />}
              <input aria-label={`Price of #${i + 1}`} inputMode="decimal" autoComplete="off" placeholder={r.old !== undefined ? '•••' : 'Price'} value={r.old !== undefined && r.typed === r.old ? '' : r.typed ?? (n => n == null ? '' : shown(n))(market?.('NM', money))} onBeforeInput={e => { const d = (e.nativeEvent as InputEvent).data; if (d && !/[\d.,]/.test(d)) e.preventDefault() }} onChange={e => change(r.id, { typed: digits(e.target.value) || (r.old !== undefined ? r.old : '') })} />
              <div className="grade">{!hidden && cut(r.grade) > 0 && (r.typed === null ? market?.('NM', money) != null : !!number(r.typed)) && <i>−{cut(r.grade)}%</i>}<Pick label={`Condition of #${i + 1}`} value={r.grade} all={ALL} tips={GRADES} busy={busy} onPick={grade => change(r.id, { grade })} /></div>
            </div>
          </Copy>
        ))}
      </div>}
      {wrong && <p role="alert">{wrong}</p>}
      <div className="do">
        <button type="button" className="more" disabled={busy || rows.length >= 99} onClick={add}><Plus />Add copy</button>
        <button className={out ? 'yes out' : same ? 'yes same' : 'yes'} disabled={busy || same}>{slow ? 'Saving…' : out ? 'Remove this card?' : 'Save'}</button>
      </div>
    </form>
  )
}
