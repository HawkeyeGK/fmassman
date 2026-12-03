// A player's first and last name, worked out from the one stored name when a page needs them;
// they are never stored (owner decision, 2026-12-02). The first word is the first name and the
// rest is the last name, so "André-Franck Zambo Anguissa" is André-Franck and Zambo Anguissa. A
// one-word name such as "Alisson" is all last name.

export function splitName(name: string): { first: string; last: string } {
  const words = name.trim().split(/\s+/).filter((w) => w !== '');
  if (words.length <= 1) return { first: '', last: words[0] ?? '' };
  return { first: words[0]!, last: words.slice(1).join(' ') };
}
