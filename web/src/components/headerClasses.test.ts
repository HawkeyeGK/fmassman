import { describe, expect, it } from 'vitest';
import { headerClasses } from './headerClasses';

describe('headerClasses', () => {
  it('headerClasses_IsEmpty_ForALaterTextColumn', () => {
    expect(headerClasses(undefined, false)).toEqual([]);
  });

  it('headerClasses_PinsTheFirstColumn', () => {
    expect(headerClasses(undefined, true)).toEqual(['pinned']);
  });

  it('headerClasses_RightAligns_ANumberColumn', () => {
    expect(headerClasses({ numeric: true }, false)).toEqual(['numeric']);
  });

  it('headerClasses_LeavesRoomForTheSlot_WhenCellsHaveAPlusMinusSlot', () => {
    expect(headerClasses({ numeric: true, plusMinus: true }, false)).toEqual(['numeric', 'scoreHead']);
  });

  it('headerClasses_MarksAHeatmapColumn', () => {
    expect(headerClasses({ heat: () => undefined }, false)).toEqual(['heatHead']);
  });
});
