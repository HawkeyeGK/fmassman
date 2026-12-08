import { createColumnHelper, type ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { heatColour, heatScale } from '../../calc/heatmap';
import { DataTable } from '../../components/DataTable';
import { withOfferedTags } from '../../components/filterMemory';
import { matchesFilter } from '../../components/playerFilter';
import { PlayerFilters } from '../../components/PlayerFilters';
import { PlayerName } from '../../components/PlayerName';
import { compareNames } from '../../components/playerNames';
import { useAppState } from '../../data/StoreProvider';
import { TacticPicker } from '../../components/TacticPicker';
import { useTacticChoice } from '../tacticMemory';
import type { Player, StoredRole, TagWithId } from '../../data/types';
import {
  matrixSorting,
  matrixViewKey,
  OUTFIELD_CATEGORIES,
  readMatrixSearch,
  readMatrixSettings,
  writeMatrixControls,
  writeMatrixFilter,
  writeMatrixSearch,
  writeMatrixSorting,
  type MatrixControls,
} from './matrixMemory';
import { cellText, matrixColumns, matrixRows, startsWithMyRoles, type MatrixMode, type MatrixRow } from './matrixModel';
import styles from './MatrixPage.module.css';

// Role Matrix: every player shown against every role shown, as a heatmap (docs/FM27-DESIGN.md
// sections 1 and 7.1; owner decisions, 2026-12-03). The filters, view controls, sort and search are
// remembered.

const MODES: readonly { value: MatrixMode; label: string }[] = [
  { value: 'InPossession', label: 'In possession' },
  { value: 'OutPossession', label: 'Out of possession' },
  { value: 'Goalkeepers', label: 'Goalkeepers' },
];

const PHASE_SHORT = { InPossession: 'In', OutPossession: 'Out' } as const;
const PHASE_LONG = { InPossession: 'in possession', OutPossession: 'out of possession' } as const;

const col = createColumnHelper<MatrixRow>();

export function MatrixPage() {
  const { players, tags, roles, rolesStatus, tacticsStatus, currentSaveId } = useAppState();
  const tacticsLoading = tacticsStatus === 'loading' || tacticsStatus === 'idle';

  if (players === null || tags === null || currentSaveId === null || rolesStatus === 'loading' || rolesStatus === 'idle' || tacticsLoading) {
    return <p className="muted">Loading…</p>;
  }
  if (roles === null) {
    return (
      <p role="alert">
        The roles could not be loaded. <Link to="/roles">Open Roles</Link>.
      </p>
    );
  }

  // Keyed by save, so each save starts from its own remembered choices.
  return <Matrix key={currentSaveId} saveId={currentSaveId} players={players} tags={tags} roles={roles} />;
}

function Matrix({
  saveId,
  players,
  tags,
  roles,
}: {
  saveId: string;
  players: ReadonlyMap<string, Player>;
  tags: readonly TagWithId[];
  roles: readonly StoredRole[];
}) {
  const [settings, setSettings] = useState(() => readMatrixSettings(localStorage, saveId, tags));
  const [search, setSearch] = useState(() => readMatrixSearch(saveId));
  const { mode, category, group } = settings.controls;

  const tactic = useTacticChoice('matrix');
  const preferredIds = tactic.preferredIds;
  const anyPreferred = startsWithMyRoles(preferredIds);
  // My roles starts on when the chosen tactic has any role; with none it stays off.
  const myRoles = anyPreferred && (settings.controls.myRoles ?? true);
  const columns = useMemo(() => matrixColumns(roles, mode, { category, myRoles, preferredIds }), [roles, mode, category, myRoles, preferredIds]);
  const allRows = useMemo(
    () => matrixRows([...players.values()], columns, roles, mode, group),
    [players, roles, columns, mode, group],
  );
  // A tag archived while the page is open (its write finishing late) stops filtering at once.
  const filter = useMemo(() => withOfferedTags(settings.filter, tags), [settings.filter, tags]);
  const viewKey = matrixViewKey(mode, category, myRoles);
  const sorting = matrixSorting(settings.sorts, viewKey, ['name', ...columns.map((c) => c.id)]);

  function setControls(change: Partial<MatrixControls>) {
    const controls = { ...settings.controls, ...change };
    setSettings((s) => ({ ...s, controls }));
    writeMatrixControls(localStorage, saveId, controls);
  }

  const rows = allRows.filter((r) => matchesFilter(r.player, filter));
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
              onClick={() => setControls({ mode: m.value })}
            >
              {m.label}
            </button>
          ))}
        </div>
        {mode !== 'Goalkeepers' && (
          <>
            <label className={styles.select}>
              Roles
              <select value={category} onChange={(e) => setControls({ category: e.target.value })}>
                <option value="">All categories</option>
                {OUTFIELD_CATEGORIES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.select}>
              Players
              <select value={group} onChange={(e) => setControls({ group: e.target.value })}>
                <option value="">All groups</option>
                {OUTFIELD_CATEGORIES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <TacticPicker className={styles.select} tactics={tactic.tactics} value={tactic.tacticId} onChange={tactic.setTacticId} error={tactic.error} />
        {anyPreferred ? (
          <button
            type="button"
            className={`pill${myRoles ? ' active' : ''}`}
            aria-pressed={myRoles}
            onClick={() => setControls({ myRoles: !myRoles })}
          >
            My roles
          </button>
        ) : (
          <span className="muted">
            My roles: choose a tactic that has roles. <Link to="/tactics">Set up tactics</Link>.
          </span>
        )}
      </div>
      <PlayerFilters
        tags={tags}
        filter={filter}
        onChange={(filter) => {
          setSettings((s) => ({ ...s, filter }));
          writeMatrixFilter(localStorage, saveId, filter);
        }}
      />

      {columns.length === 0 ? (
        <p className="muted">
          No roles to show.{' '}
          {myRoles &&
            (mode === 'Goalkeepers'
              ? 'The chosen tactic has no goalkeeper role: turn off My roles or add goalkeeper roles to the tactic on Tactics.'
              : "None of the chosen tactic's roles is in this view: turn off My roles or choose another category.")}
        </p>
      ) : (
        <DataTable
          // A new view starts at the left of the table, since its role columns differ.
          key={viewKey}
          tableId="matrix"
          rows={rows}
          columns={tableColumns}
          rowKey={(r) => r.player.uniqueId}
          searchOf={(r) => r.player.name}
          controlled={{
            sorting,
            onSortingChange: (sorting) => {
              setSettings((s) => ({ ...s, sorts: { ...s.sorts, [viewKey]: sorting } }));
              writeMatrixSorting(localStorage, saveId, viewKey, sorting);
            },
            search,
            onSearchChange: (text) => {
              setSearch(text);
              writeMatrixSearch(saveId, text);
            },
          }}
          emptyText={mode === 'Goalkeepers' ? 'No goalkeepers match the filters.' : 'No players match the filters.'}
          columnChooser={false}
        />
      )}
    </section>
  );
}
