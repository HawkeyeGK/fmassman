import type { SortingState } from '@tanstack/react-table';
import { CATEGORY_ORDER } from '../../calc/categories';
import { GOALKEEPER_CATEGORY } from '../../calc/roleFit';
import { DEFAULT_SORTING, filterToStore, isObject, readStored, storedFilter, storedSorting, writeStored } from '../../components/filterMemory';
import { initialFilter, type PlayerFilter } from '../../components/playerFilter';
import type { KeyValueStorage } from '../../data/store';
import type { TagWithId } from '../../data/types';
import type { MatrixMode } from './matrixModel';

// Role Matrix's filters, view controls and each view's sort, remembered per save in this browser,
// and its name search, remembered until the page is reloaded (owner decision, 2026-12-05). Kept
// apart from the Roster's memory.

const PREFIX = 'fmassman.matrixView.';

const MATRIX_MODES: readonly MatrixMode[] = ['InPossession', 'OutPossession', 'Goalkeepers'];

/** The categories and position groups the outfield views can be narrowed to. */
export const OUTFIELD_CATEGORIES: readonly string[] = CATEGORY_ORDER.filter((c) => c !== GOALKEEPER_CATEGORY);

export interface MatrixControls {
  mode: MatrixMode;
  /** Empty for all categories. */
  category: string;
  /** Empty for all position groups. */
  group: string;
  /** Null until the owner switches My roles. */
  myRoles: boolean | null;
}

export interface MatrixSettings {
  filter: PlayerFilter;
  controls: MatrixControls;
  /** Each view's stored sort, by view key; checked against the view's columns by matrixSorting. */
  sorts: Readonly<Record<string, unknown>>;
}

function outfieldCategory(value: unknown): string {
  return typeof value === 'string' && OUTFIELD_CATEGORIES.includes(value) ? value : '';
}

/** The save's remembered choices; each starts as on a first visit until the owner changes it. */
export function readMatrixSettings(storage: KeyValueStorage, saveId: string, tags: readonly TagWithId[]): MatrixSettings {
  const stored = readStored(storage, PREFIX + saveId);
  const controls = isObject(stored.controls) ? stored.controls : {};
  return {
    filter: storedFilter(stored.filter, tags) ?? initialFilter(tags),
    controls: {
      mode: MATRIX_MODES.find((m) => m === controls.mode) ?? 'InPossession',
      category: outfieldCategory(controls.category),
      group: outfieldCategory(controls.group),
      myRoles: typeof controls.myRoles === 'boolean' ? controls.myRoles : null,
    },
    sorts: isObject(stored.sorts) ? stored.sorts : {},
  };
}

/** Names a view that keeps its own sort: those with their own role columns. Goalkeepers has no category. */
export function matrixViewKey(mode: MatrixMode, category: string, myRoles: boolean): string {
  return `${mode}|${mode === 'Goalkeepers' ? '' : category}|${myRoles}`;
}

/** A view's remembered sort on columns it still has; by name otherwise. */
export function matrixSorting(sorts: Readonly<Record<string, unknown>>, viewKey: string, columnIds: readonly string[]): SortingState {
  return storedSorting(sorts[viewKey], columnIds) ?? DEFAULT_SORTING;
}

export function writeMatrixFilter(storage: KeyValueStorage, saveId: string, filter: PlayerFilter): void {
  writeStored(storage, PREFIX + saveId, { filter: filterToStore(filter) });
}

export function writeMatrixControls(storage: KeyValueStorage, saveId: string, controls: MatrixControls): void {
  writeStored(storage, PREFIX + saveId, { controls });
}

export function writeMatrixSorting(storage: KeyValueStorage, saveId: string, viewKey: string, sorting: SortingState): void {
  const { sorts } = readStored(storage, PREFIX + saveId);
  writeStored(storage, PREFIX + saveId, { sorts: { ...(isObject(sorts) ? sorts : {}), [viewKey]: sorting } });
}

const searches = new Map<string, string>();

export function readMatrixSearch(saveId: string): string {
  return searches.get(saveId) ?? '';
}

export function writeMatrixSearch(saveId: string, search: string): void {
  searches.set(saveId, search);
}
