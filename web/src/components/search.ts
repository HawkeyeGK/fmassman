// Name search above tables: ignores accents and capitals, as name sorting does (owner decision,
// 2026-12-03), so "simon" finds "Simón".

// Letters that do not split into a base letter and an accent mark, written as their base.
const BASE_LETTERS: Record<string, string> = { ø: 'o', ł: 'l', đ: 'd', ð: 'd', ħ: 'h', ı: 'i', ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th' };

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[øłđðħıßæœþ]/g, (c) => BASE_LETTERS[c] ?? c);
}

/** True when the text contains the search, ignoring accents and capitals. A blank search matches everything. */
export function matchesSearch(text: string, search: string): boolean {
  return fold(text).includes(fold(search.trim()));
}
