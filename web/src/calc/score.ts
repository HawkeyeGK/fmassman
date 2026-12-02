import { certaintyOf, highOf, lowOf, valueOf, type AttrKey, type Attrs } from './attrs';

/**
 * A percentage score built from weighted attributes.
 * - value: the score with each attribute at its calculation value, to one decimal.
 * - low and high: the score with every attribute at the bottom, then the top, of its range.
 * - confidence: the weight-averaged certainty of the attributes used, from 0 to 1
 *   (docs/FM27-DESIGN.md section 5, D4).
 */
export interface Score {
  value: number;
  low: number;
  high: number;
  confidence: number;
}

export type Weights = ReadonlyArray<readonly [AttrKey, number]>;

/**
 * Rounds to one decimal the way the previous (.NET) version did: scale by 10, round half to
 * even, scale back. Keeping this identical keeps results equal to the golden fixture.
 */
export function round1(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const diff = scaled - floor;
  let rounded: number;
  if (diff > 0.5) rounded = floor + 1;
  else if (diff < 0.5) rounded = floor;
  else rounded = floor % 2 === 0 ? floor : floor + 1;
  return rounded / 10;
}

function percent(weights: Weights, pick: (key: AttrKey) => number): number {
  let total = 0;
  let max = 0;
  for (const [key, weight] of weights) {
    total += pick(key) * weight;
    max += 20 * weight;
  }
  return max > 0 ? round1((total / max) * 100) : 0;
}

export function weightedScore(attrs: Attrs, weights: Weights): Score {
  let certainty = 0;
  let weightSum = 0;
  for (const [key, weight] of weights) {
    certainty += certaintyOf(attrs[key]) * weight;
    weightSum += weight;
  }
  return {
    value: percent(weights, (k) => valueOf(attrs[k])),
    low: percent(weights, (k) => lowOf(attrs[k])),
    high: percent(weights, (k) => highOf(attrs[k])),
    confidence: weightSum > 0 ? certainty / weightSum : 1,
  };
}

/** Half the score's possible swing, as a whole number: the "±" shown in tables. */
export function plusMinus(score: Score): number {
  return Math.round((score.high - score.low) / 2);
}

export function equalWeights(keys: readonly AttrKey[]): Weights {
  return keys.map((k) => [k, 1] as const);
}
