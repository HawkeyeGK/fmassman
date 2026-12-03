import { collection, doc, FieldPath, serverTimestamp, writeBatch } from 'firebase/firestore';
import { ATTR_KEYS } from '../calc/attrs';
import { firebase } from './firebase';
import type { ImportPlan, PlannedRow } from './importPlan';
import type { ImportRecord, Save } from './types';
import { attrProblem, playerProblems } from './validate';

// Saving an import (docs/FM27-DESIGN.md section 4). Every player is checked before anything is
// written. The writes go in batches of up to 500; the import record and the save's last-import
// fields are written last, so a record means every player was written.

const BATCH_LIMIT = 500;
const MAX_FILE_NAME = 200;
// A record stays well inside Firestore's 1 MiB document limit.
const MAX_STORED_SKIPPED = 1000;

/** A new id for an import record. Made in the browser; nothing is written. */
export function newImportId(saveId: string): string {
  return doc(collection(firebase().db, 'saves', saveId, 'imports')).id;
}

function opsOf(row: PlannedRow): number {
  return (row.write ? 1 : 0) + (row.history ? 1 : 0);
}

/**
 * The rows with writes, grouped into batches of at most `limit` writes. A player's record and
 * history entry always share a batch, so a failed batch never leaves a record without its history
 * entry (which a later import of the same file would not repair).
 */
export function batchGroups(rows: readonly PlannedRow[], limit = BATCH_LIMIT): PlannedRow[][] {
  const groups: PlannedRow[][] = [];
  let ops = limit;
  for (const row of rows) {
    const count = opsOf(row);
    if (count === 0) continue;
    if (ops + count > limit) {
      groups.push([]);
      ops = 0;
    }
    ops += count;
    groups[groups.length - 1]!.push(row);
  }
  return groups;
}

/** Throws before any write when a player record or history entry would fail the check. */
function check(plan: ImportPlan): void {
  for (const row of plan.rows) {
    const problems = row.write ? playerProblems(row.write) : [];
    if (problems.length === 0 && row.history) {
      for (const key of ATTR_KEYS) {
        const problem = key in row.attrs ? attrProblem(row.attrs[key]) : 'is missing';
        if (problem) problems.push(`${key} ${problem}`);
      }
    }
    if (problems.length > 0) throw new Error(`Player ${row.uniqueId} was not saved: ${problems.join('; ')}.`);
  }
}

/**
 * Writes the import: each changed player record, each history entry for the in-game date, then
 * the import record and the save's lastImportAt and lastGameDate. lastGameDate is the save's
 * current one, so an older import does not move it back.
 */
export async function saveImport(
  saveId: string,
  plan: ImportPlan,
  fileName: string,
  lastGameDate: string | undefined,
): Promise<void> {
  check(plan);
  const { db } = firebase();
  const date = plan.gameDate;
  for (const group of batchGroups(plan.rows)) {
    const batch = writeBatch(db);
    for (const row of group) {
      if (row.write) {
        batch.set(doc(db, 'saves', saveId, 'players', row.uniqueId), { ...row.write, updatedAt: serverTimestamp() });
      }
      if (row.history) {
        // Only this date's entry is replaced; the other dates stay, and nothing is read first.
        const byDate = new FieldPath('byDate', date);
        batch.set(doc(db, 'saves', saveId, 'attributeHistory', row.uniqueId), { byDate: { [date]: row.attrs } }, { mergeFields: [byDate] });
      }
    }
    await batch.commit();
  }

  const record: Omit<ImportRecord, 'at'> = {
    gameDate: date,
    fileName: fileName.slice(0, MAX_FILE_NAME),
    kind: plan.kind,
    added: plan.counts.added,
    updated: plan.counts.updated,
    unchanged: plan.counts.unchanged,
    older: plan.counts.older,
    skipped: plan.skipped.slice(0, MAX_STORED_SKIPPED).map((s) => ({ row: s.row, reason: s.reason })),
  };
  const last = writeBatch(db);
  last.set(doc(db, 'saves', saveId, 'imports', plan.importId), { ...record, at: serverTimestamp() });
  const saveFields: Partial<Record<keyof Save, unknown>> = {
    lastImportAt: serverTimestamp(),
    lastGameDate: lastGameDate !== undefined && lastGameDate > date ? lastGameDate : date,
  };
  last.update(doc(db, 'saves', saveId), saveFields);
  await last.commit();
}
