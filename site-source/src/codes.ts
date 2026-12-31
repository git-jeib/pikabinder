// the short name of each language
export const CODE: Record<string, string> = {
  English: 'EN', Japanese: 'JP', Chinese: 'CN', Korean: 'KR', Indonesian: 'ID', Thai: 'TH', French: 'FR',
  German: 'DE', Italian: 'IT', Spanish: 'ES', Portuguese: 'PT', Dutch: 'NL', Polish: 'PL',
}
// the version of a card in words; q means it was also made as 1st Edition, so the normal one is Unlimited
export const version = ({ v: all, q, s }: { v: string; q?: number; s?: string }) => {
  // a deck that's in the name of the set already isn't said twice
  const [, deck, more] = all.match(/^(.*?)(?: \((.*)\))?$/)!, v = s?.replace(/ (Half|Quarter) Deck/, ' Deck').endsWith(deck.replace(/ (Half|Quarter) Deck/, ' Deck')) ? more ?? 'Standard' : all
  return !q ? (v === 'Standard' ? '' : v) : v === 'Standard' || v === 'Unlimited Edition' ? 'Unlimited' : v === 'Holo' ? 'Unlimited Holo' : v.replace('(Standard)', '(Unlimited)')
}
// a card I have in another language goes by its own language, set, number and version
export const real = (c: { l: string; s: string; c: string; v: string; q?: number; p?: string; i?: string[] }) => c.i && c.p
  ? { l: c.p.split(' ')[0], s: c.i[0], c: c.p.split(' ').pop()!, v: c.i[2] ?? version(c) }
  : { l: c.l, s: c.s, c: c.c, v: version(c) }
