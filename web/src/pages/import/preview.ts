import type { Change, ImportCounts, ImportPlan, PlannedRow } from '../../data/importPlan';
import type { PlayerStatus } from '../../data/types';

// The import page's buttons, the rows of its preview table and its counts line (owner
// decisions, 2026-12-03 and 2026-12-05).

export type PreviewFilter = 'all' | Change | 'skipped';

export const FILTERS: readonly { value: PreviewFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'updated', label: 'Updated' },
  { value: 'unchanged', label: 'Unchanged' },
  { value: 'older', label: 'Older' },
  { value: 'skipped', label: 'Skipped' },
];

const CHANGE_LABELS: Record<Change, string> = { new: 'New', updated: 'Updated', unchanged: 'Unchanged', older: 'Older' };

const STATUS_LABELS: Record<PlayerStatus, string> = {
  roster: 'Roster',
  released: 'Released',
  scouted: 'Scouted',
  scoutedCuts: 'Scouted Cuts',
};

export interface PreviewRow {
  key: string;
  change: string;
  name: string;
  details: string;
  /** The planned player, or null for a skipped row. */
  row: PlannedRow | null;
}

function details(row: PlannedRow): string {
  if (row.change !== 'older') return row.changed.join(', ');
  // An older row changes nothing but tags, so the text already says whether tags were added.
  return row.changed.length === 0 ? 'Older than the stored data: history only.' : 'Older than the stored data: history and tags only.';
}

/**
 * A file is only read when Preview is pressed, which needs the file and the in-game date. Once
 * previewed it is not read again, so group choices can't be lost to a second press (owner
 * decision, 2026-12-05). A failed read leaves Preview enabled.
 */
export function canPreview(hasFile: boolean, gameDate: string, previewed: boolean, saving: boolean): boolean {
  return hasFile && gameDate !== '' && !previewed && !saving;
}

export function canImport(plan: ImportPlan | null, saving: boolean): boolean {
  return plan !== null && plan.rows.length > 0 && !saving;
}

export function importLabel(plan: ImportPlan | null): string {
  if (plan === null) return 'Import players';
  return `Import ${plan.rows.length} ${plan.rows.length === 1 ? 'player' : 'players'}`;
}

/** The table's rows for a filter: players in file order, then skipped rows. */
export function previewRows(plan: ImportPlan, filter: PreviewFilter): PreviewRow[] {
  const players: PreviewRow[] =
    filter === 'skipped'
      ? []
      : plan.rows
          .filter((r) => filter === 'all' || r.change === filter)
          .map((r) => ({ key: r.uniqueId, change: CHANGE_LABELS[r.change], name: r.name, details: details(r), row: r }));
  const skipped: PreviewRow[] =
    filter === 'all' || filter === 'skipped'
      ? plan.skipped.map((s) => ({ key: `row-${s.row}`, change: 'Skipped', name: `Row ${s.row}`, details: s.reason, row: null }))
      : [];
  return [...players, ...skipped];
}

export function countsLine(counts: ImportCounts): string {
  return `${counts.added} new · ${counts.updated} updated · ${counts.unchanged} unchanged · ${counts.older} older · ${counts.skipped} skipped`;
}

/** The same day of the year, `years` years away, as an ISO string (29 Feb stays 29 Feb; the string compare still works). */
function shiftYears(iso: string, years: number): string {
  return `${String(Number(iso.slice(0, 4)) + years).padStart(4, '0')}${iso.slice(4)}`;
}

/**
 * True when the in-game date is more than a year before or after the save's last import date,
 * so the page asks before saving: a mistyped year cannot be undone in the app (owner decision,
 * 2026-12-03). Never true on a save's first import.
 */
export function dateLooksWrong(gameDate: string, lastGameDate: string | undefined): boolean {
  if (lastGameDate === undefined) return false;
  return gameDate > shiftYears(lastGameDate, 1) || gameDate < shiftYears(lastGameDate, -1);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** An ISO date as the page shows it, for example "15 Jan 2027". Built from the text, so no time zone or browser locale changes it. */
export function showDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m! - 1]} ${y}`;
}

/** The status after the import, with the one before it when it changes. */
export function statusText(row: PlannedRow): string {
  const after = STATUS_LABELS[row.statusAfter];
  return row.statusBefore === null || row.statusBefore === row.statusAfter ? after : `${STATUS_LABELS[row.statusBefore]} → ${after}`;
}
