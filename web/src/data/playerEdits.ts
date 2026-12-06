import { CATEGORY_ORDER } from '../calc/categories';
import { comboColour } from '../calc/positionColours';
import { positionGroupOf } from '../import/fields';
import { PLAYER_STATUSES, type Player, type TagWithId } from './types';

// The owner's edits on Player Details: status, tags and the position group override
// (docs/BUSINESS-RULES.md sections 2, 5 and 6; owner decisions, 2026-12-03). An edit names only
// the fields it changes, so it never overwrites what an import wrote.

export type PlayerEdit = Partial<Pick<Player, 'status' | 'tagIds' | 'positionGroup' | 'positionGroupSetByOwner' | 'colourCombo' | 'leftFoot' | 'rightFoot'>>;

const EDITABLE: ReadonlySet<string> = new Set([
  'status',
  'tagIds',
  'positionGroup',
  'positionGroupSetByOwner',
  'colourCombo',
  'leftFoot',
  'rightFoot',
]);

/** Adds or removes one tag; a tag is never added twice. */
export function setTag(player: Pick<Player, 'tagIds'>, tagId: string, on: boolean): PlayerEdit {
  const without = player.tagIds.filter((t) => t !== tagId);
  return { tagIds: on ? (player.tagIds.includes(tagId) ? [...player.tagIds] : [...player.tagIds, tagId]) : without };
}

/**
 * Sets the position group. A group picked by the owner is marked as theirs, even the one Best Pos
 * gives, so later imports keep it. null means Automatic: the group follows Best Pos again
 * (BUSINESS-RULES section 6), and a Best Pos not in the list gives no group.
 */
export function chooseGroup(player: Pick<Player, 'bestPos'>, group: string | null): PlayerEdit {
  return group === null
    ? { positionGroup: positionGroupOf(player.bestPos), positionGroupSetByOwner: false }
    : { positionGroup: group, positionGroupSetByOwner: true };
}

/** Sets the owner's colour override; null means Automatic, from the game's positions. */
export function chooseColour(code: string | null): PlayerEdit {
  return { colourCombo: code };
}

/** The game's six foot levels, Very Weak (1) first. A stored level is the position in this list plus one. */
export const FOOT_LABELS = ['Very Weak', 'Weak', 'Reasonable', 'Fairly Strong', 'Strong', 'Very Strong'] as const;

/** Sets one foot's level, 1 to 6; null means not set. */
export function chooseFoot(foot: 'left' | 'right', level: number | null): PlayerEdit {
  return foot === 'left' ? { leftFoot: level } : { rightFoot: level };
}

function validTagIds(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.every((t) => typeof t === 'string' && t.trim() !== '' && !t.includes('/')) &&
    new Set(v).size === v.length
  );
}

/**
 * Problems with the tags an edit adds to a player, checked against the save's tags. Only added tags
 * are checked, so a player can keep, and the owner can remove, an archived tag or one whose tag
 * was deleted (BUSINESS-RULES section 5).
 */
export function addedTagProblems(
  before: readonly string[],
  after: readonly string[],
  saveTags: readonly TagWithId[],
): string[] {
  const problems: string[] = [];
  for (const id of after) {
    if (before.includes(id)) continue;
    const tag = saveTags.find((t) => t.id === id);
    if (!tag) problems.push(`tag ${id} is not in this save`);
    else if (tag.isArchived) problems.push(`tag ${tag.name} is archived`);
  }
  return problems;
}

/** Every problem with an edit; empty when it can be written. */
export function editProblems(edit: PlayerEdit): string[] {
  const keys = Object.keys(edit);
  if (keys.length === 0) return ['nothing to change'];
  const problems: string[] = [];
  for (const key of keys) if (!EDITABLE.has(key)) problems.push(`${key} cannot be edited here`);
  if ('status' in edit && !(PLAYER_STATUSES as readonly unknown[]).includes(edit.status)) {
    problems.push(`status ${String(edit.status)} is not allowed`);
  }
  if ('tagIds' in edit && !validTagIds(edit.tagIds)) problems.push('tagIds must be distinct tag ids');
  if ('positionGroup' in edit !== 'positionGroupSetByOwner' in edit) {
    problems.push('positionGroup and positionGroupSetByOwner must change together');
  } else if ('positionGroup' in edit) {
    const group = edit.positionGroup;
    if (group !== null && !CATEGORY_ORDER.includes(group as string)) {
      problems.push(`position group ${String(group)} is not one of the ten groups`);
    }
    if (typeof edit.positionGroupSetByOwner !== 'boolean') problems.push('positionGroupSetByOwner must be true or false');
  }
  if ('colourCombo' in edit && edit.colourCombo !== null && !(typeof edit.colourCombo === 'string' && comboColour(edit.colourCombo) !== null)) {
    problems.push(`colour ${String(edit.colourCombo)} is not one of the position colours`);
  }
  for (const key of ['leftFoot', 'rightFoot'] as const) {
    if (!(key in edit)) continue;
    const level = edit[key];
    if (level !== null && !(typeof level === 'number' && Number.isInteger(level) && level >= 1 && level <= FOOT_LABELS.length)) {
      problems.push(`${key} ${String(level)} is not a level from 1 to 6`);
    }
  }
  return problems;
}
