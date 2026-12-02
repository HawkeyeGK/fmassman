import { GOALKEEPING, MENTAL, PHYSICAL, SET_PIECES, TECHNICAL, highOf, lowOf, valueOf, certaintyOf, type AttrKey, type Attrs } from './attrs';
import { equalWeights, weightedScore, type Score, type Weights } from './score';

// Derived attributes and total attributes (docs/BUSINESS-RULES.md section 3). The formulas are
// carried over unchanged from the previous version of the app.

export interface Derived {
  speed: Score;
  dna: Score;
  aggressiveDefense: Score;
  cautiousDefense: Score;
  directAttack: Score;
  possessionAttack: Score;
  gegenpress: Score;
}

const SPEED = equalWeights(['Pace', 'Acceleration']);
const DNA = equalWeights(['Bravery', 'Composure', 'Concentration', 'Determination', 'Teamwork']);
const AGGRESSIVE_DEFENSE = equalWeights(['Tackling', 'Aggression', 'Bravery', 'WorkRate', 'Acceleration', 'Stamina']);
const CAUTIOUS_DEFENSE = equalWeights(['Positioning', 'Concentration', 'Anticipation', 'Decisions']);
const DIRECT_ATTACK = equalWeights([
  'Crossing', 'Heading', 'Aggression', 'Bravery', 'WorkRate',
  'Acceleration', 'Agility', 'Balance', 'JumpingReach', 'Pace', 'Stamina', 'Strength',
]);
const POSSESSION_ATTACK = equalWeights([
  'FirstTouch', 'Passing', 'Technique', 'Anticipation', 'Composure',
  'Decisions', 'Flair', 'OffTheBall', 'Teamwork', 'Vision',
]);
// 2 x (Work Rate, Stamina, Teamwork, Aggression, Anticipation) plus
// 3 x (Acceleration, Pace, Decisions, Bravery, Tackling, Positioning), out of 560.
const GEGENPRESS: Weights = [
  ['WorkRate', 2], ['Stamina', 2], ['Teamwork', 2], ['Aggression', 2], ['Anticipation', 2],
  ['Acceleration', 3], ['Pace', 3], ['Decisions', 3], ['Bravery', 3], ['Tackling', 3], ['Positioning', 3],
];

export function derived(attrs: Attrs): Derived {
  return {
    speed: weightedScore(attrs, SPEED),
    dna: weightedScore(attrs, DNA),
    aggressiveDefense: weightedScore(attrs, AGGRESSIVE_DEFENSE),
    cautiousDefense: weightedScore(attrs, CAUTIOUS_DEFENSE),
    directAttack: weightedScore(attrs, DIRECT_ATTACK),
    possessionAttack: weightedScore(attrs, POSSESSION_ATTACK),
    gegenpress: weightedScore(attrs, GEGENPRESS),
  };
}

/** A sum of attribute values, with the sums at the bottom and top of every range. */
export interface Total {
  value: number;
  low: number;
  high: number;
  confidence: number;
}

const OUTFIELD_TOTAL: readonly AttrKey[] = [...TECHNICAL, ...SET_PIECES, ...MENTAL, ...PHYSICAL];
const GOALKEEPER_TOTAL: readonly AttrKey[] = [...GOALKEEPING, 'FirstTouch', 'Passing', ...MENTAL, ...PHYSICAL];

/**
 * Total attributes (D9): outfield players sum the 36 non-goalkeeping attributes; goalkeepers sum
 * the 11 goalkeeping attributes, First Touch, Passing, and the mental and physical ones (35).
 */
export function totalAttributes(attrs: Attrs, isGoalkeeper: boolean): Total {
  const keys = isGoalkeeper ? GOALKEEPER_TOTAL : OUTFIELD_TOTAL;
  let value = 0;
  let low = 0;
  let high = 0;
  let certainty = 0;
  for (const key of keys) {
    const attr = attrs[key];
    value += valueOf(attr);
    low += lowOf(attr);
    high += highOf(attr);
    certainty += certaintyOf(attr);
  }
  return { value, low, high, confidence: certainty / keys.length };
}
