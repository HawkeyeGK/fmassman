import { describe, expect, it } from 'vitest';
import { compareNames, groupCode, sortName } from './playerNames';

describe('playerNames', () => {
  it('compareNames_SortsAccentedLettersWithTheirBaseLetter', () => {
    const names = ['zinchenko', 'ødegaard', 'odobert', 'çalhanoğlu', 'casemiro', 'álvarez', 'b'].map(sortName);
    expect(names.sort(compareNames)).toEqual(['álvarez', 'b', 'çalhanoğlu', 'casemiro', 'ødegaard', 'odobert', 'zinchenko']);
  });

  it('sortName_PutsTheLastNameFirst', () => {
    expect(sortName('André-Franck Zambo Anguissa')).toBe('zambo anguissa, andré-franck');
    expect(sortName('Alisson')).toBe('alisson');
  });

  it('groupCode_GivesAShortCodeForEachGroup', () => {
    expect(groupCode('Goalkeeper')).toBe('GK');
    expect(groupCode('Center Back')).toBe('CB');
    expect(groupCode('Wing')).toBe('W');
    expect(groupCode(null)).toBeNull();
    expect(groupCode('Sweeper')).toBeNull();
  });
});
