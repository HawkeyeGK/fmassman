import { describe, expect, it } from 'vitest';
import { matchesSearch } from './search';

describe('search', () => {
  it('matchesSearch_IgnoresAccentsAndCapitals', () => {
    expect(matchesSearch('Unai Simón', 'simon')).toBe(true);
    expect(matchesSearch('Martin Ødegaard', 'ODEG')).toBe(true);
    expect(matchesSearch('Simon', 'simón')).toBe(true);
    // Letters with no accent mark to strip still match their base letter.
    expect(matchesSearch('Jakub Kiwior', 'kiwior')).toBe(true);
    expect(matchesSearch('Łukasz Fabiański', 'lukasz fabianski')).toBe(true);
  });

  it('matchesSearch_MatchesAnyPartOfTheName', () => {
    expect(matchesSearch('Kostas Tsimikas', 'sim')).toBe(true);
    expect(matchesSearch('Alisson', 'sim')).toBe(false);
  });

  it('matchesSearch_MatchesEverything_WhenTheSearchIsBlank', () => {
    expect(matchesSearch('Alisson', '  ')).toBe(true);
  });
});
