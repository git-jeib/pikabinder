import type { Rise } from './market'

const since = (r: Rise) => `Market price since ${new Date(r.day).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })}`
// the arrow in front of a price, and how much it went up or down in the last week
export const Way = ({ rise }: { rise: Rise }) => <svg className={rise.up ? 'way' : 'way down'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={rise.up ? 'M6 18 18 6M8 6h10v10' : 'M6 6l12 12M18 8v10H8'} /></svg>
export const Change = ({ rise, short }: { rise: Rise; short?: boolean }) => <small className={`moved ${rise.up ? '' : 'down'} ${short ? 'short' : ''}`} title={since(rise)}>{short ? `${rise.up ? '+' : '−'}${rise.part}` : `${rise.by} (${rise.part})`}</small>
