import { createColumnHelper } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_ORDER, categoryRank } from '../../calc/categories';
import { GOALKEEPER_CATEGORY } from '../../calc/roleFit';
import type { Score } from '../../calc/score';
import { DataTable } from '../../components/DataTable';
import { initialFilter, matchesFilter, type PlayerFilter } from '../../components/playerFilter';
import { PlayerFilters } from '../../components/PlayerFilters';
import { PlayerName } from '../../components/PlayerName';
import { compareNames } from '../../components/playerNames';
import { ScoreCell } from '../../components/ScoreCell';
import { useAppState } from '../../data/StoreProvider';
import type { StoredRole } from '../../data/types';
import { TacticPicker } from '../../components/TacticPicker';
import { useTacticChoice } from '../tacticMemory';
import { bestPair, pairRows, roleOptions, type PairRow } from './pairsModel';
import styles from './PairsPage.module.css';

// Role Pairs: players scored against one in-possession and one out-of-possession role, with Best
// fit for a position group (docs/FM27-DESIGN.md section 1; owner decisions, 2026-12-03).

const col = createColumnHelper<PairRow>();

function scoreColumn(id: string, header: string, pick: (r: PairRow) => Score) {
  return col.accessor((r) => pick(r).value, {
    id,
    header,
    cell: (c) => <ScoreCell score={pick(c.row.original)} />,
    sortDescFirst: true,
    meta: { numeric: true, plusMinus: true },
  });
}

/** A role dropdown, its options grouped by category; with My roles on, the chosen tactic's roles first. */
function RoleSelect({
  label,
  options,
  value,
  myRoles,
  preferredIds,
  onChange,
}: {
  label: string;
  options: StoredRole[];
  value: string;
  myRoles: boolean;
  preferredIds: ReadonlySet<string>;
  onChange: (id: string) => void;
}) {
  const preferred = myRoles ? options.filter((r) => preferredIds.has(r.id)) : [];
  const rest = options.filter((r) => !preferred.includes(r));
  const categories = [...new Set(rest.map((r) => r.category))].sort((a, b) => categoryRank(a) - categoryRank(b));
  return (
    <label className={styles.select}>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a role</option>
        {preferred.length > 0 && (
          <optgroup label="My roles">
            {preferred.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.category})
              </option>
            ))}
          </optgroup>
        )}
        {categories.map((c) => (
          <optgroup key={c} label={c}>
            {rest
              .filter((r) => r.category === c)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

export function PairsPage() {
  const { players, tags, roles, rolesStatus, tacticsStatus } = useAppState();
  const tactic = useTacticChoice('pairs');
  const preferredIds = tactic.preferredIds;
  // The roles picked by hand; while a Best fit group is chosen, the pair comes from Best fit instead.
  const [pickedIn, setPickedIn] = useState('');
  const [pickedOut, setPickedOut] = useState('');
  const [group, setGroup] = useState('');
  const [myRolesChoice, setMyRolesChoice] = useState<boolean | null>(null);
  const [filter, setFilter] = useState<PlayerFilter | null>(null);

  // My roles starts on when the chosen tactic has any role, as on Role Matrix.
  const anyPreferred = preferredIds.size > 0;
  const myRoles = anyPreferred && (myRolesChoice ?? true);
  // Kept stable between renders, so Best fit only re-runs when something it uses changes.
  const current = useMemo(() => (tags ? (filter ?? initialFilter(tags)) : null), [tags, filter]);

  // Best fit re-runs whenever the group, the filters or My roles change (owner decision,
  // 2026-12-03), over the group's players that the filters show.
  const best = useMemo(() => {
    if (group === '' || !players || !roles || !current) return null;
    const pool = [...players.values()].filter((p) => p.positionGroup === group && matchesFilter(p, current));
    return bestPair(pool, roles, { myRoles, preferredIds, goalkeepers: group === GOALKEEPER_CATEGORY });
  }, [group, players, roles, current, myRoles, preferredIds]);

  const inId = group !== '' ? (best?.inId ?? '') : pickedIn;
  const outId = group !== '' ? (best?.outId ?? '') : pickedOut;
  const inRole = roles?.find((r) => r.id === inId) ?? null;
  const outRole = roles?.find((r) => r.id === outId) ?? null;

  const allRows = useMemo(
    () => (players && inRole && outRole ? pairRows([...players.values()], inRole, outRole) : []),
    [players, inRole, outRole],
  );

  if (players === null || tags === null || rolesStatus === 'loading' || rolesStatus === 'idle' || tacticsStatus === 'loading' || tacticsStatus === 'idle') {
    return <p className="muted">Loading…</p>;
  }
  if (roles === null) {
    return (
      <p role="alert">
        The roles could not be loaded. <Link to="/roles">Open Roles</Link>.
      </p>
    );
  }

  // Tags have loaded by here, so the filter is set.
  const shownFilter = current!;
  const rows = allRows.filter((r) => matchesFilter(r.player, shownFilter));
  // Each dropdown offers only roles of the other's kind, goalkeeper or outfield (owner decision, 2026-12-03).
  const inOptions = roleOptions(roles, 'InPossession', { myRoles, preferredIds, other: outRole });
  const outOptions = roleOptions(roles, 'OutPossession', { myRoles, preferredIds, other: inRole });

  /** Picking a role by hand leaves Best fit, keeping the other role of the pair on screen. */
  function pick(phase: 'in' | 'out', id: string) {
    setPickedIn(phase === 'in' ? id : inId);
    setPickedOut(phase === 'out' ? id : outId);
    setGroup('');
  }

  /** Empties both roles and the group, so each dropdown lists every role again. */
  function clear() {
    setPickedIn('');
    setPickedOut('');
    setGroup('');
  }

  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? id;
  const bestText =
    group === ''
      ? null
      : best
        ? `Best pair for ${group}: ${roleName(best.inId)} + ${roleName(best.outId)}, average ${best.average.toFixed(1)} over ${best.count} ${best.count === 1 ? 'player' : 'players'}.`
        : `No players in ${group} match the filters.`;

  const columns = [
    col.accessor('sortName', {
      id: 'name',
      header: 'Player',
      sortingFn: (a, b) => compareNames(a.original.sortName, b.original.sortName),
      cell: (c) => <PlayerName player={c.row.original.player} />,
    }),
    scoreColumn('in', inRole?.name ?? 'In possession', (r) => r.inScore),
    scoreColumn('out', outRole?.name ?? 'Out of possession', (r) => r.outScore),
    scoreColumn('average', 'Average', (r) => r.average),
  ];

  return (
    <section>
      <h1>Role Pairs</h1>
      <div className={styles.controls}>
        <label className={styles.select}>
          Best fit for
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">Choose a group</option>
            {CATEGORY_ORDER.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
        <RoleSelect label="In possession" options={inOptions} value={inId} myRoles={myRoles} preferredIds={preferredIds} onChange={(id) => pick('in', id)} />
        <RoleSelect label="Out of possession" options={outOptions} value={outId} myRoles={myRoles} preferredIds={preferredIds} onChange={(id) => pick('out', id)} />
        <button type="button" className="pill" disabled={inId === '' && outId === '' && group === ''} onClick={clear}>
          Clear
        </button>
        <TacticPicker className={styles.select} tactics={tactic.tactics} value={tactic.tacticId} onChange={tactic.setTacticId} error={tactic.error} />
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
            My roles: choose a tactic that has roles. <Link to="/tactics">Set up tactics</Link>.
          </span>
        )}
      </div>
      {bestText && (
        <p className={styles.best} role="status">
          {bestText}
        </p>
      )}
      <PlayerFilters tags={tags} filter={shownFilter} onChange={setFilter} />

      {inRole && outRole ? (
        <DataTable
          // A new pair starts sorted by its average again.
          key={`${inId}|${outId}`}
          tableId="pairs"
          rows={rows}
          columns={columns}
          rowKey={(r) => r.player.uniqueId}
          searchOf={(r) => r.player.name}
          initialSorting={[{ id: 'average', desc: true }]}
          emptyText={inRole.category === 'Goalkeeper' ? 'No goalkeepers match the filters.' : 'No players match the filters.'}
          columnChooser={false}
        />
      ) : (
        <p className="muted">Choose an in-possession and an out-of-possession role, or a group for Best fit.</p>
      )}
    </section>
  );
}
