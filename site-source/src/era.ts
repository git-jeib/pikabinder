// the three times of the card game: vintage until e-Card (2003), mid from EX to XY, modern since Sun & Moon
export const ERAS = ['Vintage', 'Mid era', 'Modern'] as const
export type Era = typeof ERAS[number]
const MODERN = /Sun & Moon|^SM|Pikachu's New Friends|Sword & Shield|^S-P|Scarlet & Violet|^SV-P|MEGA|^M-P/, MID = /XY|BW|Black & White|LEGEND|Diamond & Pearl|^DP|ADV-P|PCG-P/, VINTAGE = /^Base Expansion Pack|^Skyridge/
// the name of the set counts first: XY promos of 2017 are still XY, and some promos have no date
export function eraOf({ s, r }: { s: string; r?: string }): Era | null {
  if (VINTAGE.test(s)) return 'Vintage'
  if (MODERN.test(s)) return 'Modern'
  if (MID.test(s)) return 'Mid era'
  const year = parseInt(r ?? '')
  return !year ? null : year < 2003 ? 'Vintage' : year < 2017 ? 'Mid era' : 'Modern'
}
// the era somebody asks for, if they do
export const eraIn = (q: string): Era | null => /\b(vintage|wotc)\b/i.test(q) ? 'Vintage' : /\bmid(dle)?([- ]?era)?\b/i.test(q) ? 'Mid era' : /\bmodern\b/i.test(q) ? 'Modern' : null
