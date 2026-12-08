import { roleFits, type Role, type RoleFit } from '../../calc/roleFit';
import { plusMinus } from '../../calc/score';
import { groupCode } from '../../components/playerNames';
import { CARD_HEIGHT, CARD_WIDTH } from '../../data/boardLayout';
import { FOOT_LABELS } from '../../data/playerEdits';
import type { Player, Tactic, TagWithId } from '../../data/types';
import { positionGroupOf } from '../../import/fields';
import { expiresSoon, moneyText, usDate } from '../roster/rosterRows';
import { cellText } from '../matrix/matrixModel';

// What a board card shows (docs/FM27-DESIGN.md section 12; owner decisions, 2026-12-06). Every card
// is the same size and has the same layout: role pairs for the positions the player can play, the
// contract and playing time facts, the foot icons, and chips. Derived chips come first (worked out
// from the player's data, never stored), then the player's own unarchived tags in tag order.

export { CARD_HEIGHT, CARD_WIDTH };

/** At most this many position pairs are shown; the rest are named in a "+N" hover. */
export const MAX_PAIRS = 4;

/** One role in a pair: its name and its score as the other pages show it. */
export interface PairCell {
  roleName: string;
  /** The score to one decimal, or its range. */
  text: string;
  /** A muted "±n"; empty when the score is exact. */
  pm: string;
  title: string;
}

/** One position of the player: the best In possession and Out of possession role of its category. */
export interface RolePair {
  /** The position code, such as CB or AM. */
  code: string;
  /** The role category, such as Center Back. */
  category: string;
  in: PairCell | null;
  out: PairCell | null;
}

/** What the role pairs show on a card: both phases, or only In possession or Out of possession. */
export type PairPhase = 'both' | 'in' | 'out';

export interface CardChip {
  text: string;
  kind: 'derived' | 'tag';
  title?: string;
}

export interface FootIcon {
  fill: string;
  title: string;
}

export interface CardContent {
  /** The phases the pairs show. With one phase the other cell of every pair is null and is not drawn. */
  phase: PairPhase;
  pairs: RolePair[];
  /** Positions beyond the first four: how many, and a hover listing them. */
  more: { count: number; title: string } | null;
  /** Every position of the player, for the hover over the position area. */
  positionsTitle: string;
  age: string;
  expires: { text: string; warn: boolean };
  wage: string;
  playingTime: { text: string; loan: boolean };
  feet: { left: FootIcon; right: FootIcon };
  chips: CardChip[];
}

/** The fill of a foot with no level set, and of each level from 1 (Very Weak) to 6 (Very Strong). */
export const FOOT_NOT_SET = '#475569';
const FOOT_FILLS = ['#ef4444', '#f97316', '#facc15', '#a3e635', '#4ade80', '#16a34a'] as const;

/** The fill and hover title of a foot icon for the owner's level (1 to 6; anything else counts as not set). */
export function footIcon(side: 'Left' | 'Right', level: number | null | undefined): FootIcon {
  const known = typeof level === 'number' && Number.isInteger(level) && level >= 1 && level <= FOOT_FILLS.length;
  return {
    fill: known ? FOOT_FILLS[level - 1]! : FOOT_NOT_SET,
    title: `${side} foot: ${known ? FOOT_LABELS[level - 1]! : 'Not set'}`,
  };
}

/**
 * The role categories of the positions a player can play, best position first: the category of Best
 * Pos, then the others in the order the positions are listed. Positions that give the same category
 * (D (L) and D (R)) are merged, and positions that map to no category are ignored (BUSINESS-RULES section 6).
 */
export function positionCategories(player: Pick<Player, 'bestPos' | 'positionList'>): string[] {
  const categories: string[] = [];
  for (const position of [player.bestPos, ...player.positionList]) {
    const category = positionGroupOf(position);
    if (category !== null && !categories.includes(category)) categories.push(category);
  }
  return categories;
}

function cellOf(fit: RoleFit | undefined): PairCell | null {
  if (!fit) return null;
  const text = cellText(fit.score);
  const pm = plusMinus(fit.score);
  return { roleName: fit.roleName, text, pm: pm > 0 ? `±${pm}` : '', title: `${fit.roleName}: ${text}${pm > 0 ? ` ±${pm}` : ''}` };
}

/**
 * One pair per position category of the player, best position first. A pair holds the best scoring
 * In possession role and the best scoring Out of possession role of its category, or null where the
 * phase has none. With a tactic, only the tactic's roles count, so a category it has no role for gets
 * null in that phase. Without roles every pair is empty.
 */
export function rolePairs(player: Player, roles: readonly Role[] | null, tactic?: Pick<Tactic, 'inRoles' | 'outRoles'>): RolePair[] {
  const inFits = roles ? roleFits(player.attrs, player.isGoalkeeper, roles, 'InPossession') : [];
  const outFits = roles ? roleFits(player.attrs, player.isGoalkeeper, roles, 'OutPossession') : [];
  const inIds = tactic ? new Set(tactic.inRoles) : null;
  const outIds = tactic ? new Set(tactic.outRoles) : null;
  const top = (fits: RoleFit[], category: string, ids: ReadonlySet<string> | null) =>
    cellOf(fits.find((f) => f.category === category && (ids === null || ids.has(f.roleId))));
  return positionCategories(player).map((category) => ({
    code: groupCode(category) ?? category,
    category,
    in: top(inFits, category, inIds),
    out: top(outFits, category, outIds),
  }));
}

function pairTitle(pair: RolePair, phase: PairPhase): string {
  const part = (label: string, c: PairCell | null) => `${label} ${c ? `${c.roleName} ${c.text}` : '–'}`;
  const parts = [...(phase === 'out' ? [] : [part('In', pair.in)]), ...(phase === 'in' ? [] : [part('Out', pair.out)])];
  return `${pair.code}: ${parts.join(', ')}`;
}

/** The pairs the card shows and the "+N" for the rest; the hover lists only the phase that is shown. */
export function splitPairs(pairs: readonly RolePair[], phase: PairPhase = 'both'): { shown: RolePair[]; more: CardContent['more'] } {
  const shown = pairs.slice(0, MAX_PAIRS);
  const rest = pairs.slice(MAX_PAIRS);
  return { shown, more: rest.length === 0 ? null : { count: rest.length, title: rest.map((p) => pairTitle(p, phase)).join('\n') } };
}

/** The pairs with the phase that is not shown emptied, so a one-phase card holds nothing it does not draw. */
export function pairsForPhase(pairs: readonly RolePair[], phase: PairPhase): RolePair[] {
  if (phase === 'both') return [...pairs];
  return pairs.map((p) => ({ ...p, in: phase === 'in' ? p.in : null, out: phase === 'out' ? p.out : null }));
}

/** The derived chips: No contract, and a contract expiring within a year of the save's latest in-game date. */
export function derivedChips(player: Player, lastGameDate: string | undefined): CardChip[] {
  if (player.contractExpires === 'none') return [{ text: 'No contract', kind: 'derived' }];
  if (expiresSoon(player.contractExpires, lastGameDate ?? player.gameDate)) {
    return [{ text: 'Expiring', kind: 'derived', title: 'Contract expires within a year' }];
  }
  return [];
}

/** The player's tags in display order, leaving out archived tags and ids with no tag. */
export function tagChips(player: Player, tags: readonly TagWithId[]): CardChip[] {
  return tags.filter((t) => !t.isArchived && player.tagIds.includes(t.id)).map((t) => ({ text: t.name, kind: 'tag' }));
}

/**
 * The card's content. tactic is the board's tactic when it has one: each pair is then limited to the
 * tactic's roles. Without one, every role of the category counts. phase limits the pairs to one
 * phase of possession; the card keeps its size either way.
 */
export function cardContent(
  player: Player,
  tags: readonly TagWithId[],
  roles: readonly Role[] | null,
  lastGameDate: string | undefined,
  tactic?: Pick<Tactic, 'inRoles' | 'outRoles'>,
  phase: PairPhase = 'both',
): CardContent {
  const { shown, more } = splitPairs(pairsForPhase(rolePairs(player, roles, tactic), phase), phase);
  const expires = player.contractExpires;
  return {
    phase,
    pairs: shown,
    more,
    positionsTitle: player.positions,
    age: player.age === undefined ? '–' : String(player.age),
    expires: {
      text: expires === undefined ? '–' : expires === 'none' ? 'N/A' : usDate(expires),
      warn: expiresSoon(expires, lastGameDate ?? player.gameDate),
    },
    wage: moneyText(player.salary) || '–',
    playingTime: { text: player.playingTime ?? '–', loan: player.onLoan === true },
    feet: { left: footIcon('Left', player.leftFoot), right: footIcon('Right', player.rightFoot) },
    chips: [...derivedChips(player, lastGameDate), ...tagChips(player, tags)],
  };
}
