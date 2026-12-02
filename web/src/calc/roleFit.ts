import { isAttrKey, type AttrKey, type Attrs } from './attrs';
import { weightedScore, type Score } from './score';

// Role fit (docs/BUSINESS-RULES.md sections 3 and 4).

export type Phase = 'InPossession' | 'OutPossession';

export interface Role {
  id: string;
  name: string;
  category: string;
  phase: Phase;
  weights: ReadonlyArray<readonly [AttrKey, number]>;
}

export interface RoleFit {
  roleId: string;
  roleName: string;
  category: string;
  score: Score;
}

export const GOALKEEPER_CATEGORY = 'Goalkeeper';

/** The shape of roles.json, the baseline role list shipped with the app. */
export interface BaselineRole {
  Id: string;
  Name: string;
  Category: string;
  Phase: string;
  Weights: Record<string, number>;
}

/** Converts roles.json entries, keeping weight order. Unknown attribute names are an error. */
export function rolesFromBaseline(baseline: readonly BaselineRole[]): Role[] {
  return baseline.map((r) => {
    if (r.Phase !== 'InPossession' && r.Phase !== 'OutPossession') {
      throw new Error(`Role ${r.Id} has an unknown phase: ${r.Phase}`);
    }
    const weights = Object.entries(r.Weights).map(([key, weight]) => {
      if (!isAttrKey(key)) throw new Error(`Role ${r.Id} weights an unknown attribute: ${key}`);
      return [key, weight] as const;
    });
    return { id: r.Id, name: r.Name, category: r.Category, phase: r.Phase, weights };
  });
}

/**
 * Every role of the phase that applies to the player, best first. Goalkeepers are scored only
 * against Goalkeeper roles, and outfield players never are. Ties keep the roles' order.
 */
export function roleFits(attrs: Attrs, isGoalkeeper: boolean, roles: readonly Role[], phase: Phase): RoleFit[] {
  return roles
    .filter((r) => r.phase === phase && (r.category === GOALKEEPER_CATEGORY) === isGoalkeeper)
    .map((r) => ({ roleId: r.id, roleName: r.name, category: r.category, score: weightedScore(attrs, r.weights) }))
    .sort((a, b) => b.score.value - a.score.value);
}
