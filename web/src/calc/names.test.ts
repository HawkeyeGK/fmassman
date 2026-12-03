import { describe, expect, it } from 'vitest';
import { splitName } from './names';

describe('names', () => {
  it('splitName_FirstWordIsTheFirstName', () => {
    expect(splitName('Michael Olise')).toEqual({ first: 'Michael', last: 'Olise' });
  });

  it('splitName_KeepsEveryLaterWordInTheLastName', () => {
    expect(splitName('André-Franck Zambo Anguissa')).toEqual({ first: 'André-Franck', last: 'Zambo Anguissa' });
  });

  it('splitName_PutsAOneWordNameInTheLastName', () => {
    expect(splitName('Alisson')).toEqual({ first: '', last: 'Alisson' });
  });

  it('splitName_IgnoresExtraSpaces', () => {
    expect(splitName('  Joshua   Kimmich ')).toEqual({ first: 'Joshua', last: 'Kimmich' });
  });
});
