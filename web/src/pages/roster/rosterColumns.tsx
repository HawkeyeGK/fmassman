import { createColumnHelper } from '@tanstack/react-table';
import { personalityRank, personalityTier, playingTimeRank, playingTimeTier, type Tier } from '../../calc/scouting';
import type { Score } from '../../calc/score';
import { offeredTags } from '../../components/playerFilter';
import { PlayerName } from '../../components/PlayerName';
import { compareNames } from '../../components/playerNames';
import { ScoreCell } from '../../components/ScoreCell';
import { tagColor, tagColorStyle } from '../../components/tagColor';
import type { TagWithId } from '../../data/types';
import type { BestRole, RosterRow } from './rosterRows';
import styles from './RosterPage.module.css';

// The Roster's columns and how each sorts (docs/UI-DESIGN.md section 1). Player Details uses the
// same ones to work out the Roster's order.

const TIER_CLASS: Record<Tier, string> = {
  gold: styles.gold!,
  elite: styles.elite!,
  strong: styles.strong!,
  warn: styles.warn!,
};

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
    meta: { numeric: true, plusMinus: true },
  });
}

/** The player's tags in display order; archived tags and unknown ids are left out. */
function tagsColumn(tags: readonly TagWithId[]) {
  const offered = offeredTags(tags);
  const of = (r: RosterRow) => offered.filter((t) => r.player.tagIds.includes(t.id));
  return col.accessor(
    (r) => {
      // Sorts by the place of the player's first tag in display order.
      const first = offered.findIndex((t) => r.player.tagIds.includes(t.id));
      return first === -1 ? undefined : first;
    },
    {
      id: 'tags',
      header: 'Tags',
      cell: (c) => (
        <span className={styles.tags}>
          {of(c.row.original).map((t) => (
            <span key={t.id} className={styles.tag} style={tagColorStyle(tagColor(t))}>
              {t.name}
            </span>
          ))}
        </span>
      ),
      sortingFn: 'basic',
      sortDescFirst: false,
      // Untagged players come last whichever way the column is sorted.
      sortUndefined: 'last',
    },
  );
}

/** The Roster's columns for a save with these tags. */
export function rosterColumns(tags: readonly TagWithId[]) {
  return [
    col.accessor('sortName', {
      id: 'name',
      header: 'Name',
      sortingFn: (a, b) => compareNames(a.original.sortName, b.original.sortName),
      cell: (c) => <PlayerName player={c.row.original.player} />,
    }),
    tagsColumn(tags),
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
    scoreColumn('athleticism', 'ATH', (r) => r.derived.athleticism),
    col.accessor((r) => r.total.value, {
      id: 'total',
      header: 'TA',
      cell: (c) => <ScoreCell score={c.row.original.total} decimals={0} />,
      sortDescFirst: true,
      meta: { numeric: true, plusMinus: true },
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
}
