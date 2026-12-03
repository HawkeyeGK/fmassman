// The heatmap colour scale, ported from HeatmapColorScale in the previous version
// (docs/FM27-DESIGN.md section 7.1): red (weak) to green (strong) across the scores shown, with
// a minimum spread of 15 points so close scores are not painted as opposites, and a cubic curve
// so only the best scores turn green. Saturation is 60%, softer than the previous version's 70%,
// for the dark theme; lightness stays at 35% (owner decision, 2026-12-03).

export interface HeatScale {
  min: number;
  max: number;
}

const MIN_SPREAD = 15;
const SATURATION = 60;
const LIGHTNESS = 35;

export function heatScale(scores: readonly number[]): HeatScale {
  if (scores.length === 0) return { min: 0, max: 100 };
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  return max - min < MIN_SPREAD ? { min: max - MIN_SPREAD, max } : { min, max };
}

/** The cell colour for a score, as a CSS hsl() colour. */
export function heatColour(scale: HeatScale, score: number): string {
  const clamped = Math.min(Math.max(score, scale.min), scale.max);
  const t = (clamped - scale.min) / (scale.max - scale.min);
  const hue = Math.round(t * t * t * 120);
  return `hsl(${hue} ${SATURATION}% ${LIGHTNESS}%)`;
}
