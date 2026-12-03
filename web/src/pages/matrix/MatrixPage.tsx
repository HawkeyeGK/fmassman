import { createColumnHelper, type ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_ORDER } from '../../calc/categories';
import { heatColour, heatScale } from '../../calc/heatmap';
import { DataTable } from '../../components/DataTable';
import { initialFilter, matchesFilter, type PlayerFilter } from '../../components/playerFilter';
import { PlayerFilters } from '../../components/PlayerFilters';
import { PlayerName } from '../../components/PlayerName';
import { compareNames } from '../../components/playerNames';
import { useAppState } from '../../data/StoreProvider';
import { cellText, matrixColumns, matrixRows, startsWithMyRoles, type MatrixMode, type MatrixRow } from './matrixModel';
import styles from './MatrixPage.module.css';

// Role Matrix: every player shown against every role shown, as a heatmap (docs/FM27-DESIGN.md
// sections 1 and 7.1; owner decisions, 2026-12-03).

const MODES: readonly { value: MatrixMode; label: string }[] = [
  { value: 'InPossession', label: 'In possession' },
  { value: 'OutPossession', label: 'Out of possession' },
  { value: 'Goalkeepers', label: 'Goalkeepers' },
];

const PHASE_SHORT = { InPossession: 'In', OutPossession: 'Out' } as const;
const PHASE_LONG = { InPossession: 'in possession', OutPossession: 'out of possession' } as const;

const col = createColumnHelper<MatrixRow>();

export function MatrixPage() {
  const { players, tags, roles, rolesStatus } = useAppState();
  const [mode, setMode] = useState<MatrixMode>('InPossession');
  const [category, setCategory] = useState('');
  const [group, setGroup] = useState('');
  const [myRolesChoice, setMyRolesChoice] = useState<boolean | null>(null);
  const [filter, setFilter] = useState<PlayerFilter | null>(null);

  const anyPreferred = roles !== null && startsWithMyRoles(roles);
  // My roles starts on when any role is preferred; with none it stays off.
  const myRoles = anyPreferred && (myRolesChoice ?? true);
  const columns = useMemo(
    () => (roles ? matrixColumns(roles, mode, { category, myRoles }) : []),
    [roles, mode, category, myRoles],
  );
  const allRows = useMemo(
    () => (players && roles ? matrixRows([...players.values()], columns, roles, mode, group) : []),
    [players, roles, columns, mode, group],
  );

  if (players === null || tags === null || rolesStatus === 'loading' || rolesStatus === 'idle') {
    return <p className="muted">Loading…</p>;
  }
  if (roles === null) {
    return (
      <p role="alert">
        The roles could not be loaded. <Link to="/roles">Open Roles</Link>.
      </p>
    );
  }

  const current = filter ?? initialFilter(tags);
  const rows = allRows.filter((r) => matchesFilter(r.player, current));
  // The colours are scaled to the players and roles shown (FM27-DESIGN section 7.1).
  const scale = heatScale(
    rows.flatMap((r) =>
      columns.flatMap((c) => {
        const score = r.scores.get(c.id);
        return score ? [score.value] : [];
      }),
    ),
  );

  const tableColumns: ColumnDef<MatrixRow, any>[] = [
    col.accessor('sortName', {
      id: 'name',
      header: 'Player',
      sortingFn: (a, b) => compareNames(a.original.sortName, b.original.sortName),
      cell: (c) => <PlayerName player={c.row.original.player} />,
    }),
    ...columns.map((c) =>
      col.accessor((r) => r.scores.get(c.id)?.value ?? -1, {
        id: c.id,
        header: () => (
          <span title={`${c.name} (${c.category}, ${PHASE_LONG[c.phase]})`}>
            {c.name}
            <span className={styles.headSub}>{mode === 'Goalkeepers' ? PHASE_SHORT[c.phase] : c.category}</span>
          </span>
        ),
        cell: (cell) => {
          const score = cell.row.original.scores.get(c.id);
          return score ? cellText(score) : '';
        },
        sortDescFirst: true,
        meta: {
          heat: (r: MatrixRow) => {
            const score = r.scores.get(c.id);
            return score ? heatColour(scale, score.value) : undefined;
          },
        },
      }),
    ),
  ];

  return (
    <section>
      <h1>Role Matrix</h1>
      <div className={styles.controls}>
        <div className={styles.group} role="group" aria-label="View">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              className={`pill${mode === m.value ? ' active' : ''}`}
              aria-pressed={mode === m.value}
              onClick={() => setMode(m.value)}
            >
              {m.label}
            </button>
          ))}
        </div>
        {mode !== 'Goalkeepers' && (
          <>
            <label className={styles.select}>
              Roles
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {CATEGORY_ORDER.filter((g) => g !== 'Goalkeeper').map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.select}>
              Players
              <select value={group} onChange={(e) => setGroup(e.target.value)}>
                <option value="">All groups</option>
                {CATEGORY_ORDER.filter((g) => g !== 'Goalkeeper').map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {anyPreferred ? (
          <button
            type="button"
            className={`pill${myRoles ? ' active' : ''}`}
            aria-pressed={myRoles}
            onClick={() => setMyRolesChoice(!myRoles)}
          >
            My roles
          </button>
        ) : (
          <span className="muted">
            My roles: none preferred yet. <Link to="/roles">Mark roles on Roles</Link>.
          </span>
        )}
      </div>
      <PlayerFilters tags={tags} filter={current} onChange={setFilter} />

      {columns.length === 0 ? (
        <p className="muted">
          No roles to show.{' '}
          {myRoles &&
            (mode === 'Goalkeepers'
              ? 'None of your preferred roles is a goalkeeper role: turn off My roles or mark goalkeeper roles as preferred on Roles.'
              : 'None of your preferred roles is in this view: turn off My roles or choose another category.')}
        </p>
      ) : (
        <DataTable
          // A new view starts with fresh sorting, since its role columns differ.
          key={`${mode}|${category}|${myRoles}`}
          tableId="matrix"
          rows={rows}
          columns={tableColumns}
          rowKey={(r) => r.player.uniqueId}
          searchOf={(r) => r.player.name}
          initialSorting={[{ id: 'name', desc: false }]}
          emptyText={mode === 'Goalkeepers' ? 'No goalkeepers match the filters.' : 'No players match the filters.'}
          columnChooser={false}
        />
      )}
    </section>
  );
}
