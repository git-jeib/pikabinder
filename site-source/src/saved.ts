import { useEffect, useState } from 'react'
import { LESS } from './settings'

// What I add or change on the site is kept online, so everyone sees it. Reading is open, saving only works with the key of one of my own devices:
// the database checks that key, hiding the buttons is only for the looks. The key below is a public one, made to be seen
const URL = 'https://vdmkllcsvzolvjbxycum.supabase.co/rest/v1/', OPEN = 'sb_publishable_PL3Bs_QyrGTRKXpv2gVPKw_455iujym'

export const GRADES = { Sealed: 'Sealed, never opened', NM: 'Near Mint', LP: 'Lightly Played', MP: 'Moderately Played', HP: 'Heavily Played', DMG: 'Damaged' }
export type Grade = keyof typeof GRADES
// a worn card is worth less than a Near Mint one
const CUT: Partial<Record<Grade, number>> = LESS
export const cut = (grade: Grade) => CUT[grade] ?? 0
export const part = (grade: Grade) => (100 - (CUT[grade] ?? 0)) / 100
export const MONEY = ['PHP', 'USD', 'EUR', 'JPY'] as const
export type Money = typeof MONEY[number]
export type Item = [grade: Grade, price: number | null] // one copy of a card
// the price of a copy as if it was Near Mint: a price I typed is saved with the part for its condition already taken off
export const full = ([grade, price]: Item) => price == null ? null : Math.round(price / part(grade) * 100) / 100
export type Saved = { caught: boolean; items: Item[] | null; currency: Money | null }
type Row = Saved & { card: string }

export const cost = (n: number, currency: Money) => new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n)

export const masked = (currency: Money) => cost(0, currency).replace('0', '•••')

const LIST = 'pika-list', DEVICE = 'pika-device', HIDDEN = 'pika-hidden', PART = 'pika-part'
export const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
export const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true } catch { return false } }

export const ask = async (path: string, body?: object) => {
  const r = await fetch(URL + path, { method: body ? 'POST' : 'GET', headers: { apikey: OPEN, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(12000) })
  if (!r.ok) throw new Error(String(r.status))
  return r.json()
}
export const myKey = () => read(DEVICE) ?? ''
const only = (rows: Row[]) => new Map(rows.map(({ card, ...s }) => [card, s] as const))
const before = () => { try { return only(JSON.parse(read(LIST) ?? '[]')) } catch { return only([]) } } // the last list, also when the database sleeps

// the link that connects a device: opened once, its code is taken out of the address right away
const code = location.hash.match(/^#connect=([\w-]{20,})$/)?.[1]
if (code) history.replaceState(null, '', location.pathname)
export const invited = !!code
export async function connect(): Promise<'ok' | 'used' | 'blocked' | 'offline'> {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('')
  if (!write(DEVICE, key)) return 'blocked' // a private window or so: don't waste the link
  try {
    if (await ask('rpc/connect_device', { link_code: code, device_key: key })) { navigator.storage?.persist?.().catch(() => {}); return 'ok' }
    write(DEVICE, null)
    return 'used'
  } catch { write(DEVICE, null); return 'offline' }
}

export function useSaved() {
  const [saved, setSaved] = useState(before), [mine, setMine] = useState(false)
  // hidden: nobody sees a price. full: the list has the prices I typed. Without them nothing can be changed here, or saving would wipe them
  const [hidden, setHidden] = useState(() => read(HIDDEN) === '1'), [full, setFull] = useState(() => read(PART) !== '1')
  const keep = (m: Map<string, Saved>) => { setSaved(m); write(LIST, JSON.stringify([...m].map(([card, s]) => ({ card, ...s })))) }
  const load = () => ask('rpc/look_cards', { device_key: myKey() }).then((r: { hidden: boolean; full: boolean; cards: Row[] }) => { write(HIDDEN, r.hidden ? '1' : null); write(PART, r.full ? null : '1'); setHidden(r.hidden); setFull(r.full); keep(only(r.cards)) }).catch(() => {})
  // is this one of my devices?
  const check = () => { const key = read(DEVICE); if (!key) return setMine(false); setMine(true); load(); ask('rpc/is_my_device', { device_key: key }).then(ok => { if (ok === false) { write(DEVICE, null); setMine(false) } }).catch(() => {}) }
  useEffect(() => {
    let last = 0
    const again = () => { if (document.hidden || Date.now() - last < 5000) return; last = Date.now(); load() }
    if (!invited && read(DEVICE)) { last = Date.now(); check() } else again()
    document.addEventListener('visibilitychange', again) // back on the page: what I added on the other device
    return () => document.removeEventListener('visibilitychange', again)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // gives a message when it didn't work
  const save = async (card: string, s: Saved) => {
    try {
      if (!await ask('rpc/save_pika', { device_key: read(DEVICE), card_id: card, is_caught: s.caught, card_items: s.items, card_currency: s.currency })) { setMine(false); return 'This device isn’t connected anymore.' }
      setSaved(old => { const m = new Map(old).set(card, s); write(LIST, JSON.stringify([...m].map(([card, s]) => ({ card, ...s })))); return m })
      return ''
    } catch { return 'Not saved. Check your internet and try again.' }
  }
  // the switch that hides every price, for everybody. The database keeps them back too, see hide.sql
  const hide = async (on: boolean) => {
    try { if (!await ask('rpc/hide_prices', { device_key: myKey(), hide: on })) { setMine(false); return false } } catch { return false }
    write(HIDDEN, on ? '1' : null); setHidden(on)
    return true
  }
  return { saved, mine: mine && full, check, save, hidden, hide }
}
export type Save = (card: string, s: Saved) => Promise<string>
