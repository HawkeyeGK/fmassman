import { describe, expect, it } from 'vitest';
import css from './DataTable.module.css?raw';

// Layout cannot be measured without a browser, so these read the stylesheet itself.

/** The declarations of every rule that names this selector. */
function declarationsOf(selector: string): string {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter(([, selectors]) => selectors!.split(',').some((s) => s.trim() === selector))
    .map(([, , body]) => body)
    .join('\n');
}

describe('DataTable.module.css', () => {
  // A bare .numeric loses to `.table td { text-align: left }`, which left number values on the left.
  it('numberColumns_AreRightAligned_ByRulesThatBeatTheCellDefault', () => {
    expect(declarationsOf('.table td.numeric')).toContain('text-align: right');
    expect(declarationsOf('.table th.numeric')).toContain('text-align: right');
  });

  it('scoreHeadings_StopBeforeThePlusMinusSlot', () => {
    const width = declarationsOf('.pm').match(/width: ([\d.]+em)/)?.[1];
    const fontSize = declarationsOf('.pm').match(/font-size: ([\d.]+)em/)?.[1];
    expect(declarationsOf('.table th.scoreHead')).toContain(`padding-right: calc(0.75rem + ${width} * ${fontSize})`);
  });

  it('sortArrow_TakesNoSpace_ExceptOnHeatmapHeadings', () => {
    expect(declarationsOf('.table th:not(.heatHead) .arrow')).toContain('position: absolute');
  });
});
