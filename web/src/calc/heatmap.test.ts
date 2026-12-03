import { describe, expect, it } from 'vitest';
import { heatColour, heatScale } from './heatmap';

// Ported from HeatmapColorScale (FM26): red to green over the scores shown, a minimum spread of
// 15 points and a cubic curve; colours softened for the dark theme (owner decision, 2026-12-03).

describe('heatmap', () => {
  it('heatScale_SpansTheScoresShown', () => {
    expect(heatScale([40, 55, 90])).toEqual({ min: 40, max: 90 });
  });

  it('heatScale_KeepsAMinimumSpreadOf15', () => {
    expect(heatScale([69, 71])).toEqual({ min: 56, max: 71 });
  });

  it('heatScale_FallsBackTo0To100_WhenThereAreNoScores', () => {
    expect(heatScale([])).toEqual({ min: 0, max: 100 });
  });

  it('heatColour_GoesFromRedAtTheBottomToGreenAtTheTop', () => {
    const scale = { min: 40, max: 90 };
    expect(heatColour(scale, 40)).toBe('hsl(0 60% 35%)');
    expect(heatColour(scale, 90)).toBe('hsl(120 60% 35%)');
  });

  it('heatColour_UsesACubicCurve', () => {
    // Halfway up the scale is 1/8 of the way from red to green: hue 15.
    expect(heatColour({ min: 0, max: 100 }, 50)).toBe('hsl(15 60% 35%)');
  });

  it('heatColour_ClampsScoresOutsideTheScale', () => {
    const scale = { min: 40, max: 90 };
    expect(heatColour(scale, 10)).toBe('hsl(0 60% 35%)');
    expect(heatColour(scale, 99)).toBe('hsl(120 60% 35%)');
  });
});
