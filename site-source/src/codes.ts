// the short name of each language
export const CODE: Record<string, string> = {
  English: 'EN', Japanese: 'JP', Chinese: 'CN', Korean: 'KR', Indonesian: 'ID', Thai: 'TH', French: 'FR',
  German: 'DE', Italian: 'IT', Spanish: 'ES', Portuguese: 'PT', Dutch: 'NL', Polish: 'PL',
}
// the version of a card in words; q means it was also made as 1st Edition, so the normal one is Unlimited
export const version = ({ v, q }: { v: string; q?: number }) => !q ? (v === 'Standard' ? '' : v) : v === 'Standard' || v === 'Unlimited Edition' ? 'Unlimited' : v === 'Holo' ? 'Unlimited Holo' : v.replace('(Standard)', '(Unlimited)')
