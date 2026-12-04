import { createColumnHelper, type ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable } from '../../components/DataTable';
import { matchesFilter, type PlayerFilter } from '../../components/playerFilter';
import { PlayerFilters } from '../../components/PlayerFilters';
import { PlayerName } from '../../components/PlayerName';
import { compareNames } from '../../components/playerNames';
import { PositionGroupSelect } from '../../components/PositionGroupSelect';
import { chooseGroup, setTag, type PlayerEdit } from '../../data/playerEdits';
import { useAppState, useAppStore } from '../../data/StoreProvider';
import type { Player, TagWithId } from '../../data/types';
import {
  addError,
  assignmentRows,
  canTick,
  countChange,
  groupSortKey,
  startFilter,
  tagColumns,
  type AssignmentRow,
  type SaveError,
} from './assignmentModel';
import styles from './TagAssignmentsPage.module.css';

// Player Tags: players by tag checkboxes, plus the position group override (docs/FM27-DESIGN.md
// section 1). Each change saves at once, and only that player's row is greyed out while it saves
// (owner decisions, 2026-12-03).

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

type Edit = (player: Player, change: (p: Player) => PlayerEdit) => void;

const col = createColumnHelper<AssignmentRow>();

function columnsFor(tags: readonly TagWithId[], edit: Edit): ColumnDef<AssignmentRow, any>[] {
  return [
    col.accessor('sortName', {
      id: 'name',
      header: 'Name',
      sortingFn: (a, b) => compareNames(a.original.sortName, b.original.sortName),
      cell: (c) => <PlayerName player={c.row.original.player} />,
    }),
    col.accessor((r) => groupSortKey(r.player), {
      id: 'group',
      header: 'Position group',
      cell: (c) => {
        const { player, busy } = c.row.original;
        return (
          <PositionGroupSelect
            className={styles.group}
            label={`Position group for ${player.name}`}
            player={player}
            disabled={busy}
            onChoose={(group) => edit(player, (p) => chooseGroup(p, group))}
          />
        );
      },
    }),
    ...tags.map((t) =>
      // A tag column sorts players who have the tag first; the rows' name order breaks ties.
      col.accessor((r) => (r.player.tagIds.includes(t.id) ? 1 : 0), {
        id: `tag:${t.id}`,
        header: t.isArchived ? `${t.name} (archived)` : t.name,
        sortDescFirst: true,
        cell: (c) => {
          const { player, busy } = c.row.original;
          if (!canTick(t, player)) return null;
          return (
            <span className={styles.tick}>
              <input
                type="checkbox"
                aria-label={`${t.name} for ${player.name}`}
                checked={player.tagIds.includes(t.id)}
                disabled={busy}
                onChange={(e) => {
                  // Read the tick now: the edit runs later, on the latest copy of the player.
                  const on = e.target.checked;
                  edit(player, (p) => setTag(p, t.id, on));
                }}
              />
            </span>
          );
        },
      }),
    ),
  ];
}

export function TagAssignmentsPage() {
  const { players, tags } = useAppState();
  const store = useAppStore();
  const [filter, setFilter] = useState<PlayerFilter | null>(null);
  // Running saves per player, so only that player's row is greyed out.
  const [saving, setSaving] = useState<ReadonlyMap<string, number>>(new Map());
  // Failed saves stay listed until dismissed, so a later tick never hides one (owner, 2026-12-03).
  const [errors, setErrors] = useState<readonly SaveError[]>([]);

  const columns = useMemo(() => {
    const edit: Edit = (player, change) => {
      const id = player.uniqueId;
      setSaving((s) => countChange(s, id, 1));
      store
        .editPlayer(id, change)
        .catch((e: unknown) => setErrors((list) => addError(list, `${player.name} was not saved: ${messageOf(e)}`)))
        .finally(() => setSaving((s) => countChange(s, id, -1)));
    };
    return columnsFor(tagColumns(tags ?? [], players?.values() ?? []), edit);
  }, [tags, players, store]);
  const rows = useMemo(() => assignmentRows(players?.values() ?? [], saving), [players, saving]);

  if (players === null || tags === null) return <p className="muted">Loading…</p>;
  const current = filter ?? startFilter();
  const shown = rows.filter((r) => matchesFilter(r.player, current));

  return (
    <section>
      <h1>Player Tags</h1>
      <PlayerFilters tags={tags} filter={current} onChange={setFilter} />
      <p className={styles.status} aria-live="polite">
        {saving.size > 0 ? 'Saving…' : ''}
      </p>
      {errors.length > 0 && (
        <ul role="alert" className={styles.errors}>
          {errors.map((e) => (
            <li key={e.id}>
              {e.text}{' '}
              <button
                type="button"
                className="pill"
                onClick={() => setErrors((list) => list.filter((x) => x.id !== e.id))}
              >
                Dismiss
              </button>
            </li>
          ))}
        </ul>
      )}
      {players.size === 0 ? (
        <p className="muted">
          No players in this save yet. <Link to="/import">Import an export</Link> to add them.
        </p>
      ) : (
        <>
          {tags.length === 0 && (
            <p className="muted">
              No tags in this save yet. <Link to="/tags">Add tags</Link> to tick them here.
            </p>
          )}
          <DataTable
            tableId="tag-assignments"
            rows={shown}
            columns={columns}
            rowKey={(r) => r.player.uniqueId}
            searchOf={(r) => r.player.name}
            initialSorting={[{ id: 'name', desc: false }]}
            emptyText="No players match the filters."
            columnChooser={false}
          />
        </>
      )}
    </section>
  );
}
