import { useEffect, useMemo, useState } from 'react'
import { ask, cost, MONEY, part, read, write, type Grade, type Item, type Money, type Saved } from './saved'

// market prices and one total a day. The database looks them up itself every day (see prices.sql), the page only reads them
type Price = { card: string; price: number; currency: Money }
type Day = { day: string; usd: number; php: number; eur: number; jpy: number }
type Part = { day: string; box: string; lang: string; usd: number } // a day again, per kind of card and language
type Market = { prices: Price[]; totals: Day[]; parts: Part[] }
export type Filter = { box?: string; lang?: string }
export type Point = { day: string; value: number }
const KEEP = 'pika-market', SHOW = 'pika-show'
const none: Market = { prices: [], totals: [], parts: [] }
const before = (): Market => { try { const m = JSON.parse(read(KEEP)!); return Array.isArray(m.prices) && Array.isArray(m.totals) ? { parts: [], ...m } : none } catch { return none } }
// the database gives at most 1000 rows at a time
const all = async <T,>(path: string) => { const rows: T[] = []; for (;;) { const more: T[] = await ask(`${path}&limit=1000&offset=${rows.length}`); rows.push(...more); if (more.length < 1000) return rows } }
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }) // the day the database counts with

export function useMarket() {
  const [{ prices, totals, parts }, setMarket] = useState(before)
  const [money, setMoney] = useState<Money>(() => MONEY.find(m => m === read(SHOW)) ?? 'PHP')
  useEffect(() => {
    let last = 0
    const load = () => {
      if (document.hidden || Date.now() - last < 600000) return
      last = Date.now()
      Promise.all([all<Price>('prices?select=card,price,currency&order=card'), all<Day>('totals?select=*&order=day'), all<Part>('parts?select=*&order=day,box,lang').catch(() => [])]).then(([prices, totals, parts]) => { setMarket({ prices, totals, parts }); write(KEEP, JSON.stringify({ prices, totals, parts })) }).catch(() => { last = 0 })
    }
    load()
    document.addEventListener('visibilitychange', load)
    return () => document.removeEventListener('visibilitychange', load)
  }, [])
  return useMemo(() => {
    const now = totals.at(-1), of = new Map(prices.map(p => [p.card, p]))
    const rate = (m: Money, d = now) => !d || m === 'USD' ? 1 : m === 'PHP' ? d.php : m === 'EUR' ? d.eur : d.jpy
    const round = (n: number, m: Money) => m === 'JPY' ? Math.round(n) : Math.round(n * 100) / 100
    // what one copy is worth: the price I typed, else the market price, less for a worn card
    const worth = (id: string, [grade, typed]: Item, from: Money | null | undefined, to: Money) => {
      const p = of.get(id)
      if (typed != null && from) return from === to ? typed : now ? typed / rate(from) * rate(to) : null
      return p && now ? p.price * part(grade) / rate(p.currency) * rate(to) : null
    }
    const copies = (s?: Saved): Item[] => s?.items?.length ? s.items : [['NM', null]]
    return {
      money, ready: !!now,
      setMoney: (m: Money) => { setMoney(m); write(SHOW, m) },
      market: (id: string, grade: Grade, m: Money) => { const n = worth(id, [grade, null], null, m); return n == null ? null : round(n, m) },
      // before the rates are there, a typed price shows as it is
      show: (id: string, item: Item, from?: Money | null) => { const n = worth(id, item, from, money); return n != null ? cost(round(n, money), money) : item[1] != null && from ? cost(item[1], from) : null },
      sum: (ids: string[], saved: Map<string, Saved>) => {
        let total = 0
        for (const id of ids) { const s = saved.get(id); for (const c of copies(s)) total += worth(id, c, s?.currency, 'USD') ?? 0 }
        return total * rate(money)
      },
      // every day in the chosen currency, and today as it is right now
      history: (total: number, { box, lang }: Filter = {}): Point[] => {
        const d = today(), of = new Map<string, number>()
        if (box || lang) for (const p of parts) if ((!box || p.box === box) && (!lang || p.lang === lang)) of.set(p.day, (of.get(p.day) ?? 0) + p.usd)
        return [...totals.filter(t => t.day < d).map(t => ({ day: t.day, value: (box || lang ? of.get(t.day) ?? 0 : t.usd) * rate(money, t) })), { day: d, value: total }]
      },
    }
  }, [prices, totals, parts, money])
}
export type MarketOf = ReturnType<typeof useMarket>
