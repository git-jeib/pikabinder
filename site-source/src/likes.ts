import { useCallback, useEffect, useState } from 'react'
import { ask, read, write } from './saved'

// how many likes every card has, and which ones are mine. They're kept online, see likes.sql. This browser is known by a random code, nothing else
const KEEP = 'pika-likes', WHO = 'pika-visitor'
type Likes = { counts: Record<string, number>; mine: string[] }
const before = (): Likes => { try { const l = JSON.parse(read(KEEP)!); return l.counts && Array.isArray(l.mine) ? l : { counts: {}, mine: [] } } catch { return { counts: {}, mine: [] } } }
const visitor = () => { let v = read(WHO); if (!v) write(WHO, v = crypto.randomUUID()); return v }

export function useLikes() {
  const [likes, setLikes] = useState(before)
  useEffect(() => { ask('rpc/look_likes', { visitor: visitor() }).then((l: Likes) => { setLikes(l); write(KEEP, JSON.stringify(l)) }).catch(() => {}) }, [])
  const put = (card: string, on: boolean, count: (n: number) => number) => setLikes(l => {
    const next = { counts: { ...l.counts, [card]: Math.max(0, count(l.counts[card] ?? 0)) }, mine: on ? [...new Set([...l.mine, card])] : l.mine.filter(c => c !== card) }
    write(KEEP, JSON.stringify(next))
    return next
  })
  // it shows right away. Didn't work: it goes back to how it was
  const like = useCallback(async (card: string, on: boolean) => {
    put(card, on, n => n + (on ? 1 : -1))
    try {
      const n: number | null = await ask('rpc/like_card', { visitor: visitor(), card_id: card, liked: on })
      if (n === null) throw new Error('full')
      put(card, on, () => n)
      return true
    } catch { put(card, !on, n => n + (on ? -1 : 1)); return false }
  }, [])
  return { count: (card: string) => likes.counts[card] ?? 0, mine: (card: string) => likes.mine.includes(card), like }
}
