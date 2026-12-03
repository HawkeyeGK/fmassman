import { describe, expect, it } from 'vitest';
import {
  parseAttr,
  parseExpires,
  parseHeight,
  parsePlayingTime,
  parsePositions,
  parseSalary,
  parseTransferValue,
  parseUsDate,
  positionGroupOf,
} from './fields';

describe('fields', () => {
  it('parseAttr_ReadsExactValue', () => {
    expect(parseAttr('7')).toBe(7);
  });

  it('parseAttr_ReadsRange', () => {
    expect(parseAttr('13-18')).toEqual({ lo: 13, hi: 18 });
  });

  it('parseAttr_ReadsDashAsUnknown', () => {
    expect(parseAttr('-')).toEqual({ lo: 1, hi: 20 });
  });

  it('parseAttr_ReturnsNull_WhenOutOfRangeOrMalformed', () => {
    for (const bad of ['0', '21', '18-13', '5-25', 'x', '', '7.5']) expect(parseAttr(bad)).toBeNull();
  });

  it('parseSalary_ReadsAmountPerYear', () => {
    expect(parseSalary('$23.5K p/a')).toEqual({ lo: 23_500, hi: 23_500 });
    expect(parseSalary('$17.86M p/a')).toEqual({ lo: 17_860_000, hi: 17_860_000 });
  });

  it('parseSalary_ReadsRangePerYear', () => {
    expect(parseSalary('$43K - $52.5K p/a')).toEqual({ lo: 43_000, hi: 52_500 });
    expect(parseSalary('$12.34M - $16.15M p/a')).toEqual({ lo: 12_340_000, hi: 16_150_000 });
  });

  it('parseSalary_ReadsNaAsNone', () => {
    expect(parseSalary('N/A')).toBe('none');
  });

  it('parseSalary_ReturnsNull_WhenNotPerYear', () => {
    expect(parseSalary('$4K p/w')).toBeNull();
    expect(parseSalary('$4K')).toBeNull();
  });

  it('parseTransferValue_ReadsAmountsAndRanges', () => {
    expect(parseTransferValue('$0')).toEqual({ lo: 0, hi: 0 });
    expect(parseTransferValue('$1.2M')).toEqual({ lo: 1_200_000, hi: 1_200_000 });
    expect(parseTransferValue('$2.5K - $26K')).toEqual({ lo: 2_500, hi: 26_000 });
    expect(parseTransferValue('$0 - $85K')).toEqual({ lo: 0, hi: 85_000 });
  });

  it('parseTransferValue_ReadsNotForSale', () => {
    expect(parseTransferValue('Not for Sale')).toBe('notForSale');
  });

  it('parseTransferValue_ReturnsNull_WhenMalformedOrReversed', () => {
    expect(parseTransferValue('$5M - $1M')).toBeNull();
    expect(parseTransferValue('lots')).toBeNull();
  });

  it('parseUsDate_ConvertsMonthDayYearToIso', () => {
    expect(parseUsDate('8/8/2007')).toBe('2007-08-08');
    expect(parseUsDate('10/2/1992')).toBe('1992-10-02');
  });

  it('parseUsDate_ReturnsNull_WhenNotARealDate', () => {
    for (const bad of ['2/30/2001', '13/1/2001', '2001-01-01', '1/1/01', '']) expect(parseUsDate(bad)).toBeNull();
  });

  it('parseExpires_ReadsDateOrNone', () => {
    expect(parseExpires('6/30/2027')).toBe('2027-06-30');
    expect(parseExpires('N/A')).toBe('none');
  });

  it('parseExpires_ReadsBlankAsNone', () => {
    // A blank Expires means the same as N/A (owner decision, 2026-12-02).
    expect(parseExpires('')).toBe('none');
  });

  it('parseHeight_ConvertsFeetAndInchesToInches', () => {
    expect(parseHeight(`5'10"`)).toBe(70);
    expect(parseHeight(`6'3"`)).toBe(75);
  });

  it('parseHeight_ReturnsNull_WhenMalformed', () => {
    expect(parseHeight('190 cm')).toBeNull();
    expect(parseHeight(`5'13"`)).toBeNull();
  });

  it('parsePlayingTime_ReadsTextAndLoan', () => {
    expect(parsePlayingTime('Regular Starter')).toEqual({ playingTime: 'Regular Starter', onLoan: false });
    expect(parsePlayingTime('Out On Loan')).toEqual({ playingTime: 'Out On Loan', onLoan: true });
  });

  it('parsePlayingTime_ReadsDashAsAbsent', () => {
    expect(parsePlayingTime('-')).toEqual({});
  });

  it('parsePositions_SplitsRolesAndSides', () => {
    expect(parsePositions('M (R), AM (RL), ST (C)')).toEqual(['M (R)', 'AM (R)', 'AM (L)', 'ST (C)']);
    expect(parsePositions('D/WB (L)')).toEqual(['D (L)', 'WB (L)']);
    expect(parsePositions('D/WB (R), DM, M (C)')).toEqual(['D (R)', 'WB (R)', 'DM', 'M (C)']);
    expect(parsePositions('M/AM (RC)')).toEqual(['M (R)', 'M (C)', 'AM (R)', 'AM (C)']);
    expect(parsePositions('GK')).toEqual(['GK']);
  });

  it('parsePositions_ReturnsNull_WhenMalformed', () => {
    expect(parsePositions('')).toBeNull();
    expect(parsePositions('AM (X)')).toBeNull();
    expect(parsePositions('M (R),')).toBeNull();
  });

  it('positionGroupOf_MapsEveryBestPos', () => {
    expect(positionGroupOf('GK')).toBe('Goalkeeper');
    expect(positionGroupOf('D (C)')).toBe('Center Back');
    expect(positionGroupOf('D (L)')).toBe('Full Back');
    expect(positionGroupOf('WB (R)')).toBe('Wing Back');
    expect(positionGroupOf('DM')).toBe('Defensive Midfield');
    expect(positionGroupOf('M (C)')).toBe('Central Midfield');
    expect(positionGroupOf('M (L)')).toBe('Outside Midfield');
    expect(positionGroupOf('AM (C)')).toBe('Attacking Midfield');
    expect(positionGroupOf('AM (R)')).toBe('Wing');
    expect(positionGroupOf('ST (C)')).toBe('Striker');
  });

  it('positionGroupOf_ReturnsNull_ForUnknownBestPos', () => {
    expect(positionGroupOf('ST (L)')).toBeNull();
  });
});
