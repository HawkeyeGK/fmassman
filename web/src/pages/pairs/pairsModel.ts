import { categoryRank } from '../../calc/categories';
import { GOALKEEPER_CATEGORY, roleFits, type Phase } from '../../calc/roleFit';
import { round1, type Score } from '../../calc/score';
import { sortName } from '../../components/playerNames';
import { toCalcRoles } from '../../data/roleConfig';
import type { Player, StoredRole } from '../../data/types';

// Role Pairs: each player scored against one in-possession and one out-of-possession role, and
// Best fit, the pair with the highest average across a position group (docs/FM27-DESIGN.md
// section 1; owner decisions, 2026-12-03).

export interface PairRow {
  player: Player;
  sortName: string;
  inScore: Score;
  outScore: Score;
  average: Score;
}

export interface BestPair {
  inId: string;
  outId: string;
  /** The pair's average score across the players. */
  average: number;
  count: number;
}

function isGoalkeeperRole(role: { category: string }): boolean {
  return role.category === GOALKEEPER_CATEGORY;
}

function byCategoryThenName(a: StoredRole, b: StoredRole): number {
  return categoryRank(a.category) - categoryRank(b.category) || a.name.localeCompare(b.name);
}

/**
 * The roles offered for a phase, in category order. With My roles on, the chosen tactic's roles come
 * first. When the other phase's role is picked, only roles of the same kind are offered
 * (goalkeeper or outfield), so a pair never mixes the two.
 */
export function roleOptions(
  roles: readonly StoredRole[],
  phase: Phase,
  options: { myRoles: boolean; preferredIds: ReadonlySet<string>; other: { category: string } | null },
): StoredRole[] {
  const list = roles
    .filter((r) => r.phase === phase)
    .filter((r) => options.other === null || isGoalkeeperRole(r) === isGoalkeeperRole(options.other))
    .sort(byCategoryThenName);
  if (!options.myRoles) return list;
  return [...list.filter((r) => options.preferredIds.has(r.id)), ...list.filter((r) => !options.preferredIds.has(r.id))];
}

/** The average of two scores: value to one decimal, with the range and confidence averaged too. */
export function averageScore(a: Score, b: Score): Score {
  return {
    value: round1((a.value + b.value) / 2),
    low: (a.low + b.low) / 2,
    high: (a.high + b.high) / 2,
    confidence: (a.confidence + b.confidence) / 2,
  };
}

/**
 * Each player the pair applies to, scored on both roles: outfield players for outfield roles and
 * goalkeepers for goalkeeper roles (BUSINESS-RULES section 3).
 */
export function pairRows(players: readonly Player[], inRole: StoredRole, outRole: StoredRole): PairRow[] {
  const goalkeepers = isGoalkeeperRole(inRole);
  const [calcIn, calcOut] = toCalcRoles([inRole, outRole]);
  return players
    .filter((p) => p.isGoalkeeper === goalkeepers)
    .flatMap((player) => {
      const inScore = roleFits(player.attrs, player.isGoalkeeper, [calcIn!], 'InPossession')[0]?.score;
      const outScore = roleFits(player.attrs, player.isGoalkeeper, [calcOut!], 'OutPossession')[0]?.score;
      if (!inScore || !outScore) return [];
      return [{ player, sortName: sortName(player.name), inScore, outScore, average: averageScore(inScore, outScore) }];
    });
}

/**
 * The in/out pair with the highest average score across the players (FM26's Best fit). With My
 * roles on, a phase's roles in the chosen tactic are tried, or all of that phase's roles if it has none. Goalkeepers are matched with goalkeeper roles, everyone else with outfield roles.
 * Ties keep the first pair in category order. Null when there are no players.
 */
export function bestPair(
  players: readonly Player[],
  roles: readonly StoredRole[],
  options: { myRoles: boolean; preferredIds: ReadonlySet<string>; goalkeepers: boolean },
): BestPair | null {
  const pool = players.filter((p) => p.isGoalkeeper === options.goalkeepers);
  if (pool.length === 0) return null;

  function candidates(phase: Phase): StoredRole[] {
    const ofPhase = roles.filter((r) => r.phase === phase && isGoalkeeperRole(r) === options.goalkeepers).sort(byCategoryThenName);
    const preferred = ofPhase.filter((r) => options.preferredIds.has(r.id));
    return options.myRoles && preferred.length > 0 ? preferred : ofPhase;
  }

  // Each player's score for every candidate role, worked out once.
  function scoresFor(phase: Phase, list: StoredRole[]): Map<string, number>[] {
    const calc = toCalcRoles(list);
    return pool.map((p) => new Map(roleFits(p.attrs, p.isGoalkeeper, calc, phase).map((f) => [f.roleId, f.score.value])));
  }

  const inRoles = candidates('InPossession');
  const outRoles = candidates('OutPossession');
  const inScores = scoresFor('InPossession', inRoles);
  const outScores = scoresFor('OutPossession', outRoles);

  let best: BestPair | null = null;
  for (const i of inRoles) {
    for (const o of outRoles) {
      let sum = 0;
      for (let k = 0; k < pool.length; k++) {
        sum += round1(((inScores[k]!.get(i.id) ?? 0) + (outScores[k]!.get(o.id) ?? 0)) / 2);
      }
      const average = round1(sum / pool.length);
      if (best === null || average > best.average) best = { inId: i.id, outId: o.id, average, count: pool.length };
    }
  }
  return best;
}
