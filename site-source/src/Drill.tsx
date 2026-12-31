import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { DropdownMenu as Menu } from 'radix-ui'
import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { calm } from './bolts'

export type Choice = { label: string; value: string; plain: string; all: readonly string[]; names?: Record<string, string>; tips?: Record<string, string>; icons?: Record<string, React.ComponentType>; look?: 'listed' | 'long'; main?: readonly string[]; onPick: (v: string) => void }
export const choice = <T extends string>(c: Omit<Choice, 'value' | 'plain' | 'all' | 'onPick'> & { value: T; plain: T; all: readonly T[]; onPick: (v: T) => void }) => c as unknown as Choice

// shorter words for the buttons
export const SHORT: Record<string, string> = { 'Any condition': 'All', 'All languages': 'All' }
export const MOVES = { Performers: 'Performers, went up the most since last week' }
const keep = (e: Event) => e.preventDefault() // the menu stays open, so more can be chosen
// left and right go through the buttons of a group, up and down through the whole menu
const aside = (e: React.KeyboardEvent<HTMLElement>) => {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d) return
  e.preventDefault()
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('.item')]
  all[all.indexOf(document.activeElement as HTMLElement) + d]?.focus()
}

// a group of buttons for each choice: the ones that matter most (main) and the chosen one, the others after More. The sort and a long list (the sets) fold out below their row
export function Panel({ list }: { list: Choice[] }) {
  const [out, setOut] = useState(''), [full, setFull] = useState<string[]>([])
  // after More the group grows down to its new height
  const grows = useRef<{ el: HTMLElement; from: number } | null>(null)
  useLayoutEffect(() => {
    const g = grows.current; grows.current = null
    if (g && !calm()) g.el.animate([{ height: `${g.from}px`, overflow: 'hidden' }, { height: `${g.el.offsetHeight}px`, overflow: 'hidden' }], { duration: 150, easing: 'ease-in' })
  }, [full])
  return <>
    {list.map(c => {
      const some = c.main && !full.includes(c.label), items = c.all.filter(v => !some || c.main!.includes(v) || v === c.value).map(v => { const Icon = c.icons?.[v]; return <Menu.RadioItem key={v} value={v} title={c.tips?.[v] || undefined} aria-label={c.tips?.[v] || undefined} className="item" onSelect={keep}>{Icon && <Icon />}{c.names?.[v] ?? v}{c.look === 'long' && <Menu.ItemIndicator><Check /></Menu.ItemIndicator>}</Menu.RadioItem> })
      return <Fragment key={c.label}>
        {c.look === 'long' && <Menu.Item className="item drill" aria-expanded={out === c.label} onSelect={e => { keep(e); setOut(out === c.label ? '' : c.label) }}>{c.label}<span>{c.value}</span><ChevronDown /></Menu.Item>}
        {c.look !== 'long' ? <Menu.RadioGroup value={c.value} onValueChange={c.onPick} aria-label={c.label} className={`tiles ${c.look ?? (some ? 'some' : '')}`} onKeyDown={aside}>{items}{some && <Menu.Item className="item" aria-label={`More: ${c.label}`} onSelect={e => { keep(e); const el = (e.currentTarget as HTMLElement).closest<HTMLElement>('.tiles')!; grows.current = { el, from: el.offsetHeight }; setFull([...full, c.label]) }}>More</Menu.Item>}</Menu.RadioGroup>
          : out === c.label && <div className="unfold"><Menu.RadioGroup value={c.value} onValueChange={c.onPick} aria-label={c.label} className="picks">{items}</Menu.RadioGroup></div>}
      </Fragment>
    })}
  </>
}

// the button for it in the search, with how many are on
export function Filters({ list }: { list: Choice[] }) {
  const n = list.filter(c => c.value !== c.plain).length
  return (
    <Menu.Root>
      <Menu.Trigger type="button" className="pick filters" aria-label={n ? `Filter, ${n} on` : 'Filter'}><SlidersHorizontal /><span>Filter</span>{n > 0 && <b>{n}</b>}</Menu.Trigger>
      <Menu.Portal><Menu.Content className="menu panel" align="end" sideOffset={6} collisionPadding={12}><Panel list={list} /></Menu.Content></Menu.Portal>
    </Menu.Root>
  )
}
