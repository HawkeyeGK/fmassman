import { ATTR_KEYS, type Attrs } from '../calc/attrs';
import { CATEGORY_ORDER } from '../calc/categories';
import type { ExportKind, ImportedPlayer, SkippedRow } from '../import/types';
import type { Player, PlayerInput, PlayerStatus } from './types';

// What an import does to each player in the file, worked out before anything is written, so the
// preview shows exactly what saving will do (docs/FM27-DESIGN.md section 4, BUSINESS-RULES
// sections 2, 5 and 6). No Firestore here.

/** New player; updated; nothing changed; or an import dated before the player's stored data. */
export type Change = 'new' | 'updated' | 'unchanged' | 'older';

export interface PlannedRow {
  uniqueId: string;
  name: string;
  bestPos: string;
  change: Change;
  /** The changed fields by label, for example ["Age", "3 attributes"]; empty when nothing changed. */
  changed: string[];
  statusBefore: PlayerStatus | null;
  statusAfter: PlayerStatus;
  /** The group the player has after the import. */
  positionGroup: string | null;
  /** True when Best Pos gives no group and the owner never set one, so the preview offers a choice. */
  canChooseGroup: boolean;
  /** The whole player record to write, or null when the record is not written. */
  write: PlayerInput | null;
  /** Whether the file's attributes are written as the in-game date's history entry. */
  history: boolean;
  /** The attributes in the file, for the history entry. */
  attrs: Attrs;
}

export interface ImportCounts {
  added: number;
  updated: number;
  unchanged: number;
  older: number;
  skipped: number;
}

export interface ImportPlan {
  kind: ExportKind;
  gameDate: string;
  importId: string;
  rows: PlannedRow[];
  skipped: SkippedRow[];
  counts: ImportCounts;
}

export interface PlanInput {
  kind: ExportKind;
  players: readonly ImportedPlayer[];
  skipped: readonly SkippedRow[];
  /** The save's players as loaded, by uniqueId. */
  existing: ReadonlyMap<string, Player>;
  gameDate: string;
  /** Tags to add to every player in the file. */
  tagIds: readonly string[];
  importId: string;
  /** Groups the owner picked in the preview, by uniqueId, for players whose Best Pos gives none. */
  groupChoices?: ReadonlyMap<string, string>;
}

// The fields compared to find what changed, with their labels, in the order the preview lists
// them. positionList and isGoalkeeper follow from positions, and onLoan from playingTime.
const COMPARED: readonly (readonly [keyof PlayerInput, string])[] = [
  ['name', 'Name'],
  ['dateOfBirth', 'Date of birth'],
  ['heightInches', 'Height'],
  ['positions', 'Position'],
  ['bestPos', 'Best Pos'],
  ['positionGroup', 'Group'],
  ['status', 'Status'],
  ['tagIds', 'Tags'],
  ['age', 'Age'],
  ['personality', 'Personality'],
  ['playingTime', 'Playing time'],
  ['salary', 'Salary'],
  ['contractExpires', 'Contract expiry'],
  ['transferValue', 'Transfer value'],
];

/** True for a real calendar date written yyyy-mm-dd. */
function isIsoDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Deep equality for stored values: numbers, strings, booleans, arrays and plain objects in any key order. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => k in b && same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** The status after the import (BUSINESS-RULES section 2). */
function statusAfter(kind: ExportKind, before: PlayerStatus | null): PlayerStatus {
  if (kind === 'squad') return 'roster';
  return before === 'roster' ? 'roster' : 'scouted';
}

function withTags(tagIds: readonly string[], added: readonly string[]): string[] {
  return [...tagIds, ...added.filter((t, i) => !tagIds.includes(t) && added.indexOf(t) === i)];
}

/** The stored player without updatedAt, which the server sets on every write. */
function asInput(player: Player): PlayerInput {
  const { updatedAt: _updatedAt, ...rest } = player;
  return rest;
}

/** Copies the profile fields the file has onto the player; a field the file leaves out keeps its value. */
function applyProfile(next: PlayerInput, from: ImportedPlayer): void {
  if (from.dateOfBirth !== undefined) next.dateOfBirth = from.dateOfBirth;
  if (from.heightInches !== undefined) next.heightInches = from.heightInches;
  if (from.age !== undefined) next.age = from.age;
  if (from.personality !== undefined) next.personality = from.personality;
  if (from.playingTime !== undefined) {
    next.playingTime = from.playingTime;
    if (from.onLoan !== undefined) next.onLoan = from.onLoan;
  }
  if (from.salary !== undefined) next.salary = from.salary;
  if (from.contractExpires !== undefined) next.contractExpires = from.contractExpires;
  if (from.transferValue !== undefined) next.transferValue = from.transferValue;
}

function changedLabels(before: PlayerInput, after: PlayerInput): string[] {
  const labels = COMPARED.filter(([key]) => !same(before[key], after[key])).map(([, label]) => label);
  const attrs = ATTR_KEYS.filter((k) => !same(before.attrs[k], after.attrs[k])).length;
  if (attrs > 0) labels.push(attrs === 1 ? '1 attribute' : `${attrs} attributes`);
  return labels;
}

function planRow(input: PlanInput, from: ImportedPlayer): PlannedRow {
  const { kind, gameDate, tagIds, importId } = input;
  const stored = input.existing.get(from.uniqueId);
  const common = { uniqueId: from.uniqueId, name: from.name, bestPos: from.bestPos, attrs: from.attrs };

  // An import dated before the stored data only adds that date's history and the chosen tags.
  if (stored && gameDate < stored.gameDate) {
    const before = asInput(stored);
    const tags = withTags(before.tagIds, tagIds);
    const addsTags = tags.length !== before.tagIds.length;
    return {
      ...common,
      change: 'older',
      changed: addsTags ? ['Tags'] : [],
      statusBefore: stored.status,
      statusAfter: stored.status,
      positionGroup: stored.positionGroup,
      canChooseGroup: false,
      write: addsTags ? { ...before, tagIds: tags } : null,
      history: true,
    };
  }

  const before = stored ? asInput(stored) : null;
  const setByOwner = before?.positionGroupSetByOwner ?? false;
  const autoGroup = setByOwner ? before!.positionGroup : from.positionGroup;
  const canChooseGroup = autoGroup === null && !setByOwner;
  const choice = input.groupChoices?.get(from.uniqueId);
  const chosen = canChooseGroup && choice !== undefined && CATEGORY_ORDER.includes(choice) ? choice : null;

  const next: PlayerInput = {
    ...(before ?? {}),
    uniqueId: from.uniqueId,
    name: from.name,
    status: statusAfter(kind, before?.status ?? null),
    tagIds: withTags(before?.tagIds ?? [], tagIds),
    positions: from.positions,
    positionList: from.positionList,
    isGoalkeeper: from.isGoalkeeper,
    bestPos: from.bestPos,
    positionGroup: chosen ?? autoGroup,
    positionGroupSetByOwner: setByOwner || chosen !== null,
    gameDate,
    source: kind,
    attrs: from.attrs,
    importId,
  };
  applyProfile(next, from);

  const rowBase = {
    ...common,
    statusBefore: before?.status ?? null,
    statusAfter: next.status,
    positionGroup: next.positionGroup,
    canChooseGroup,
  };
  if (!before) return { ...rowBase, change: 'new', changed: [], write: next, history: true };

  const changed = changedLabels(before, next);
  const laterDate = gameDate !== before.gameDate;
  // An unchanged player on a later date is still written, so its date moves forward.
  return {
    ...rowBase,
    change: changed.length > 0 ? 'updated' : 'unchanged',
    changed,
    write: changed.length > 0 || laterDate ? next : null,
    history: laterDate || !same(before.attrs, next.attrs),
  };
}

/** Works out what saving the import will do to each player. Throws when the in-game date is not a real date. */
export function planImport(input: PlanInput): ImportPlan {
  if (!isIsoDate(input.gameDate)) throw new Error('The in-game date must be a real date (yyyy-mm-dd).');
  const rows = input.players.map((p) => planRow(input, p));
  const count = (change: Change) => rows.filter((r) => r.change === change).length;
  return {
    kind: input.kind,
    gameDate: input.gameDate,
    importId: input.importId,
    rows,
    skipped: [...input.skipped],
    counts: {
      added: count('new'),
      updated: count('updated'),
      unchanged: count('unchanged'),
      older: count('older'),
      skipped: input.skipped.length,
    },
  };
}
