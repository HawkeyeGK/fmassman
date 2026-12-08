import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { heatColour } from '../../calc/heatmap';
import type { Phase } from '../../calc/roleFit';
import { toCalcRoles } from '../../data/roleConfig';
import { useAppState } from '../../data/StoreProvider';
import { TacticPicker } from '../../components/TacticPicker';
import { useTacticChoice } from '../tacticMemory';
import type { Player } from '../../data/types';
import { cellText } from '../matrix/matrixModel';
import { rosterRow } from '../roster/rosterRows';
import { colourScale, roleCells, roleColumns, roleGridRows } from './playerModel';
import styles from './PlayerPage.module.css';
import { PlayerHeader } from './PlayerHeader';

// Player Details (docs/FM27-DESIGN.md section 1; owner decisions, 2026-12-03 and 2026-12-06): the
// header (title row and a card of profile, position, contract, the attributes in the game's layout
// and ratings, with every edit in place) and the player's fit for every role, as a grid with a column for each role category.

const PHASES: readonly { value: Phase; label: string }[] = [
  { value: 'InPossession', label: 'In possession' },
  { value: 'OutPossession', label: 'Out of possession' },
];

export function PlayerPage() {
  const { uniqueId = '' } = useParams();
  const { players } = useAppState();
  if (players === null) return <p className="muted">Loading…</p>;
  const player = players.get(uniqueId);
  if (!player) {
    return (
      <section>
        <h1>Player not found</h1>
        <p className="muted">
          This player is not in the current save. <Link to="/saves">Open Saves</Link> to switch saves.
        </p>
      </section>
    );
  }
  return <PlayerDetails player={player} players={players} />;
}

function PlayerDetails({ player, players }: { player: Player; players: ReadonlyMap<string, Player> }) {
  const { roles, rolesStatus, saves, currentSaveId, tags } = useAppState();
  const [phase, setPhase] = useState<Phase>('InPossession');
  const lastGameDate = saves?.find((s) => s.id === currentSaveId)?.lastGameDate;

  const tactic = useTacticChoice('player');
  const preferredIds = tactic.preferredIds;
  const row = useMemo(() => {
    return rosterRow(player, roles ? toCalcRoles(roles) : null, preferredIds, lastGameDate);
  }, [player, roles, preferredIds, lastGameDate]);
  const columns = useMemo(
    () => (roles ? roleColumns(roleCells(player, roles, phase, preferredIds)) : []),
    [player, roles, phase, preferredIds],
  );
  const gridRows = useMemo(() => roleGridRows(columns), [columns]);
  const scale = useMemo(
    () => (roles ? colourScale(players.values(), player, roles, phase) : null),
    [players, player, roles, phase],
  );

  return (
    <section className={styles.page}>
      {/* Keyed by player, so Previous and Next never carry a message or dialog across. */}
      <PlayerHeader key={player.uniqueId} player={player} row={row} tags={tags} saveId={currentSaveId} />

      <div className={styles.rolesHead}>
        <h2>Roles</h2>
        <div className={styles.phases} role="group" aria-label="Phase">
          {PHASES.map((p) => (
            <button
              key={p.value}
              type="button"
              className={`pill${phase === p.value ? ' active' : ''}`}
              aria-pressed={phase === p.value}
              onClick={() => setPhase(p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <TacticPicker tactics={tactic.tactics} value={tactic.tacticId} onChange={tactic.setTacticId} error={tactic.error} />
      </div>
      {rolesStatus === 'loading' || rolesStatus === 'idle' ? (
        <p className="muted">Loading roles…</p>
      ) : roles === null || scale === null ? (
        <p role="alert">
          The roles could not be loaded. <Link to="/roles">Open Roles</Link>.
        </p>
      ) : (
        <>
          <p className={`muted ${styles.legend}`}>
            <span className={styles.star}>★</span> marks a role of the chosen tactic.
          </p>
          <div className={styles.gridScroll}>
            <table className={styles.grid}>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.category} scope="col">
                      {c.category}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gridRows.map((cells, i) => (
                  <tr key={i}>
                    {cells.map((cell, j) =>
                      cell === null ? (
                        <td key={columns[j]!.category} className={styles.empty}>
                          –
                        </td>
                      ) : (
                        <td key={cell.id} style={{ background: heatColour(scale, cell.score.value) }}>
                          <span className={styles.cellScore}>{cellText(cell.score)}</span>
                          <span className={styles.cellName}>
                            {cell.preferred && (
                              <span className={styles.star} title="Role of the chosen tactic" aria-label="Role of the chosen tactic">
                                ★{' '}
                              </span>
                            )}
                            {cell.name}
                          </span>
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
