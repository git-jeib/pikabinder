import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'

// the animated Pikachu of Pokémon Crystal, from the open sprite collection of PokéAPI. Every hop asks for it with another link, so it starts at its first picture
const SPRITE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-ii/crystal/animated/25.gif'
const short = new Intl.NumberFormat('en-US', { notation: 'compact' })

// a heart with its number of likes: it pops when u tap it, and Pikachu hops out
export function Like({ on, count, onLike }: { on: boolean; count: number; onLike: (on: boolean) => Promise<boolean> }) {
  const [hop, setHop] = useState(0), [busy, setBusy] = useState(false)
  useEffect(() => { new Image().src = `${SPRITE}?1` }, []) // there before the first tap
  const tap = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (busy) return
    const now = !on
    setBusy(true); void onLike(now).then(ok => { setBusy(false); if (!ok) setHop(n => -Math.abs(n)) })
    setHop(n => now ? Math.abs(n) + 1 : -Math.abs(n)) // below 0: he's gone right away, but the next hop has a new number
  }
  return (
    <button className={`change like ${on ? 'on' : ''}`} aria-label={`Like this card, ${count} ${count === 1 ? 'like' : 'likes'}`} aria-pressed={on} title={on ? 'Unlike' : 'Like'} onClick={tap}>
      <Heart key={hop} className={hop > 0 ? 'pops' : ''} />{count > 0 && <b>{short.format(count)}</b>}
      {hop > 0 && <span key={`p${hop}`} className="hop" aria-hidden onAnimationEnd={e => { if (e.target === e.currentTarget) setHop(n => -Math.abs(n)) }}>
        <img src={`${SPRITE}?${hop}`} alt="" draggable={false} referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = 'none' }} />
        {Array.from({ length: 6 }, (_, i) => <i key={i} style={{ '--a': `${i * 60 + 30}deg` } as React.CSSProperties} />)}
      </span>}
    </button>
  )
}
