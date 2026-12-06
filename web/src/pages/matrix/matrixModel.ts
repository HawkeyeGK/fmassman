import { categoryRank } from '../../calc/categories';
import { GOALKEEPER_CATEGORY, roleFits, type Phase } from '../../calc/roleFit';
import type { Score } from '../../calc/score';
import { sortName } from '../../components/playerNames';
import { toCalcRoles } from '../../data/roleConfig';
import type { Player, StoredRole } from '../../data/types';

// What Role Matrix shows: which role columns, which players, and each cell's score
// (docs/FM27-DESIGN.md sections 1 and 7.1; owner decisions, 2026-12-03).

export type MatrixMode = Phase | 'Goalkeepers';

export interface MatrixColumn {
  id: string;
  name: string;
  category: string;
  phase: Phase;
}

export interface MatrixRow {
  player: Player;
  sortName: string;
  /** Each column's score, by role id. */
  scores: ReadonlyMap<string, Score>;
}

/** My roles starts on when the chosen tactic has any role (FM27-DESIGN section 1). */
export function startsWithMyRoles(preferredIds: ReadonlySet<string>): boolean {
  return preferredIds.size > 0;
}

/**
 * The role columns for a mode. Outfield modes show that phase's outfield roles, optionally one
 * category, in category order then by name. Goalkeepers mode shows goalkeeper roles of both
 * phases, in possession first; the category filter does not apply there.
 */
export function matrixColumns(
  roles: readonly StoredRole[],
  mode: MatrixMode,
  options: { category: string; myRoles: boolean; preferredIds: ReadonlySet<string> },
): MatrixColumn[] {
  const goalkeepers = mode === 'Goalkeepers';
  return roles
    .filter((r) => (goalkeepers ? r.category === GOALKEEPER_CATEGORY : r.phase === mode && r.category !== GOALKEEPER_CATEGORY))
    .filter((r) => goalkeepers || options.category === '' || r.category === options.category)
    .filter((r) => !options.myRoles || options.preferredIds.has(r.id))
    .map((r) => ({ id: r.id, name: r.name, category: r.category, phase: r.phase }))
    .sort((a, b) =>
      goalkeepers
        ? (a.phase === b.phase ? 0 : a.phase === 'InPossession' ? -1 : 1) || a.name.localeCompare(b.name)
        : categoryRank(a.category) - categoryRank(b.category) || a.name.localeCompare(b.name),
    );
}

/**
 * The players for a mode, each scored against the columns. Outfield modes leave out goalkeepers
 * and Goalkeepers mode shows only them (BUSINESS-RULES section 3). group, when set, keeps one
 * position group in the outfield modes; Goalkeepers mode, which has no group filter, ignores it.
 */
export function matrixRows(
  players: readonly Player[],
  columns: readonly MatrixColumn[],
  roles: readonly StoredRole[],
  mode: MatrixMode,
  group: string,
): MatrixRow[] {
  // Only the roles shown are scored.
  const ids = new Set(columns.map((c) => c.id));
  const shownRoles = toCalcRoles(roles.filter((r) => ids.has(r.id)));
  const phases = [...new Set(columns.map((c) => c.phase))];
  return players
    .filter((p) => (mode === 'Goalkeepers' ? p.isGoalkeeper : !p.isGoalkeeper))
    .filter((p) => mode === 'Goalkeepers' || group === '' || p.positionGroup === group)
    .map((player) => {
      const scores = new Map<string, Score>();
      for (const phase of phases) {
        for (const fit of roleFits(player.attrs, player.isGoalkeeper, shownRoles, phase)) scores.set(fit.roleId, fit.score);
      }
      return { player, sortName: sortName(player.name), scores };
    });
}

/** An exact score to one decimal; an uncertain one as its range, for example 36–54 (FM27-DESIGN section 7.1). */
export function cellText(score: Score): string {
  const low = Math.round(score.low);
  const high = Math.round(score.high);
  // A range too narrow to show in whole numbers is shown as the score itself.
  if (score.high - score.low < 0.05 || low === high) return score.value.toFixed(1);
  return `${low}–${high}`;
}
