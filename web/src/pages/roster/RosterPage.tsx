import { createColumnHelper } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { personalityRank, personalityTier, playingTimeRank, playingTimeTier, type Tier } from '../../calc/scouting';
import { plusMinus, type Score } from '../../calc/score';
import { DataTable } from '../../components/DataTable';
import { initialFilter, matchesFilter, type PlayerFilter } from '../../components/playerFilter';
import { PlayerFilters } from '../../components/PlayerFilters';
import { toCalcRoles } from '../../data/roleConfig';
import { useAppState } from '../../data/StoreProvider';
import type { PlayerStatus } from '../../data/types';
import { compareNames, rosterRow, type BestRole, type RosterRow } from './rosterRows';
import styles from './RosterPage.module.css';

// The current save's players with their derived attributes, total attributes and best roles
// (docs/FM27-DESIGN.md section 1; owner decisions, 2026-12-03).

const TIER_CLASS: Record<Tier, string> = {
  gold: styles.gold!,
  elite: styles.elite!,
  strong: styles.strong!,
  warn: styles.warn!,
};

const NAME_CLASS: Partial<Record<PlayerStatus, string>> = {
  scouted: styles.scouted,
  released: styles.cut,
  scoutedCuts: styles.cut,
};

/** A score with a fixed slot for "±n", empty when the score is exact (FM27-DESIGN section 7.1). */
function ScoreCell({ score, decimals = 1 }: { score: Score; decimals?: number }) {
  const pm = plusMinus(score);
  return (
    <>
      {score.value.toFixed(decimals)}
      <span className={styles.pm}>{pm > 0 ? `±${pm}` : ''}</span>
    </>
  );
}

function BestRoleCell({ best }: { best: BestRole | null }) {
  if (!best) return <span className="muted">–</span>;
  return (
    <span
      className={`${styles.best} ${best.preferred ? '' : styles.fallback}`}
      title={best.preferred ? undefined : 'None of your preferred roles applies, so this is the best of all roles.'}
    >
      <span className={styles.roleName} title={best.name}>
        {best.name}
      </span>
      <span className={styles.roleScore}>
        <ScoreCell score={best.score} />
      </span>
    </span>
  );
}

const col = createColumnHelper<RosterRow>();

function scoreColumn(id: string, header: string, pick: (r: RosterRow) => Score) {
  return col.accessor((r) => pick(r).value, {
    id,
    header,
    cell: (c) => <ScoreCell score={pick(c.row.original)} />,
    sortDescFirst: true,
    meta: { numeric: true },
  });
}

const COLUMNS = [
  col.accessor('sortName', {
    id: 'name',
    header: 'Name',
    sortingFn: (a, b) => compareNames(a.original.sortName, b.original.sortName),
    cell: (c) => {
      const { player, groupCode } = c.row.original;
      return (
        <span className={styles.nameCell}>
          <Link to={`/player/${encodeURIComponent(player.uniqueId)}`} className={`${styles.name} ${NAME_CLASS[player.status] ?? ''}`}>
            {player.name}
          </Link>
          {groupCode && (
            <span className={`${styles.badge} ${styles[`group${groupCode}`] ?? ''}`} title={player.positionGroup ?? undefined}>
              {groupCode}
            </span>
          )}
        </span>
      );
    },
  }),
  col.accessor((r) => r.player.age ?? -1, {
    id: 'age',
    header: 'Age',
    cell: (c) => c.row.original.player.age ?? '',
    meta: { numeric: true },
  }),
  col.accessor((r) => personalityRank(r.player.personality), {
    id: 'personality',
    header: 'Personality',
    cell: (c) => {
      const p = c.row.original.player.personality;
      const tier = personalityTier(p);
      return <span className={tier ? TIER_CLASS[tier] : undefined}>{p ?? ''}</span>;
    },
  }),
  col.accessor((r) => playingTimeRank(r.player.playingTime), {
    id: 'playingTime',
    header: 'Playing time',
    cell: (c) => {
      const { playingTime, onLoan } = c.row.original.player;
      const tier = playingTimeTier(playingTime);
      return (
        <>
          <span className={tier ? TIER_CLASS[tier] : undefined}>{playingTime ?? ''}</span>
          {onLoan && (
            <span className={styles.loan} title="On loan">
              Loan
            </span>
          )}
        </>
      );
    },
  }),
  col.accessor('valueSort', { id: 'value', header: 'Value', cell: (c) => c.row.original.value, sortDescFirst: true, meta: { numeric: true } }),
  col.accessor('salarySort', { id: 'salary', header: 'Salary/yr', cell: (c) => c.row.original.salary, sortDescFirst: true, meta: { numeric: true } }),
  col.accessor('expiresSort', {
    id: 'expires',
    header: 'Expires',
    cell: (c) => <span className={c.row.original.expiresSoon ? styles.expiring : undefined}>{c.row.original.expires}</span>,
    meta: { numeric: true },
  }),
  scoreColumn('speed', 'Spd', (r) => r.derived.speed),
  col.accessor((r) => r.total.value, {
    id: 'total',
    header: 'TA',
    cell: (c) => <ScoreCell score={c.row.original.total} decimals={0} />,
    sortDescFirst: true,
    meta: { numeric: true },
  }),
  scoreColumn('dna', 'DNA', (r) => r.derived.dna),
  scoreColumn('press', 'Press', (r) => r.derived.gegenpress),
  scoreColumn('aggDef', 'Agg Def', (r) => r.derived.aggressiveDefense),
  scoreColumn('cauDef', 'Cau Def', (r) => r.derived.cautiousDefense),
  scoreColumn('dirAtt', 'Dir Att', (r) => r.derived.directAttack),
  scoreColumn('posAtt', 'Pos Att', (r) => r.derived.possessionAttack),
  col.accessor((r) => r.bestIn?.score.value ?? -1, {
    id: 'bestIn',
    header: 'Best in',
    cell: (c) => <BestRoleCell best={c.row.original.bestIn} />,
    sortDescFirst: true,
  }),
  col.accessor((r) => r.bestOut?.score.value ?? -1, {
    id: 'bestOut',
    header: 'Best out',
    cell: (c) => <BestRoleCell best={c.row.original.bestOut} />,
    sortDescFirst: true,
  }),
];

export function RosterPage() {
  const { players, tags, roles, rolesStatus, saves, currentSaveId } = useAppState();
  const [filter, setFilter] = useState<PlayerFilter | null>(null);
  const lastGameDate = saves?.find((s) => s.id === currentSaveId)?.lastGameDate;
  const calcRoles = useMemo(() => (roles ? toCalcRoles(roles) : null), [roles]);
  const preferredIds = useMemo(() => new Set((roles ?? []).filter((r) => r.preferred).map((r) => r.id)), [roles]);
  const rows = useMemo(
    () => [...(players?.values() ?? [])].map((p) => rosterRow(p, calcRoles, preferredIds, lastGameDate)),
    [players, calcRoles, preferredIds, lastGameDate],
  );

  if (players === null || tags === null) return <p className="muted">Loading…</p>;
  // The filter starts from the save's tags once they have loaded.
  const current = filter ?? initialFilter(tags);
  const shown = rows.filter((r) => matchesFilter(r.player, current));

  return (
    <section>
      <h1>Roster</h1>
      <PlayerFilters tags={tags} filter={current} onChange={setFilter} />
      {players.size === 0 ? (
        <p className="muted">
          No players in this save yet. <Link to="/import">Import an export</Link> to add them.
        </p>
      ) : (
        <DataTable
          tableId="roster"
          rows={shown}
          columns={COLUMNS}
          rowKey={(r) => r.player.uniqueId}
          searchOf={(r) => r.player.name}
          initialSorting={[{ id: 'name', desc: false }]}
          emptyText="No players match the filters."
        />
      )}
      {rolesStatus === 'loading' && <p className="muted">Loading roles for the best-role columns…</p>}
      {rolesStatus === 'error' && (
        <p className="muted">
          The roles could not be loaded, so the best-role columns are empty. <Link to="/roles">Open Roles</Link>.
        </p>
      )}
    </section>
  );
}
