import { useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { attrLabel } from '../../calc/attrs';
import { heatColour } from '../../calc/heatmap';
import type { Phase } from '../../calc/roleFit';
import { personalityTier, playingTimeTier, type Tier } from '../../calc/scouting';
import { plusMinus, type Score } from '../../calc/score';
import { PlayerName } from '../../components/PlayerName';
import { toCalcRoles } from '../../data/roleConfig';
import { useAppState } from '../../data/StoreProvider';
import type { Player } from '../../data/types';
import { cellText } from '../matrix/matrixModel';
import { rosterRow, usDate, type BestRole } from '../roster/rosterRows';
import { attrDisplay, attrSections, colourScale, gridRows, heightText } from './playerModel';
import styles from './PlayerPage.module.css';
import { PlayerSettings } from './PlayerSettings';
import { PlayerStepper } from './PlayerStepper';

// Player Details (docs/FM27-DESIGN.md section 1; owner decisions, 2026-12-03): the profile, the
// settings panel (status, position group, tags, Delete), the attributes in the game's layout, and
// the player's fit for every role.

const TIER_CLASS: Record<Tier, string> = {
  gold: styles.gold!,
  elite: styles.elite!,
  strong: styles.strong!,
  warn: styles.warn!,
};

const PHASES: readonly { value: Phase; label: string }[] = [
  { value: 'InPossession', label: 'In possession' },
  { value: 'OutPossession', label: 'Out of possession' },
];

/** A score with "±n" when it is uncertain (FM27-DESIGN section 7.1). */
function ScoreText({ score, decimals = 1 }: { score: Score; decimals?: number }) {
  const pm = plusMinus(score);
  return (
    <span className={styles.num}>
      {score.value.toFixed(decimals)}
      <span className={styles.pm}>{pm > 0 ? `±${pm}` : ''}</span>
    </span>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function BestLine({ label, best }: { label: string; best: BestRole | null }) {
  return (
    <Field label={label}>
      {best ? (
        <span
          className={best.preferred ? undefined : styles.fallback}
          title={best.preferred ? undefined : 'None of your preferred roles applies, so this is the best of all roles.'}
        >
          {best.name} <ScoreText score={best.score} />
        </span>
      ) : (
        <span className="muted">–</span>
      )}
    </Field>
  );
}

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

  const row = useMemo(() => {
    const preferredIds = new Set((roles ?? []).filter((r) => r.preferred).map((r) => r.id));
    return rosterRow(player, roles ? toCalcRoles(roles) : null, preferredIds, lastGameDate);
  }, [player, roles, lastGameDate]);
  const grid = useMemo(() => (roles ? gridRows(player, roles, phase) : []), [player, roles, phase]);
  const scale = useMemo(
    () => (roles ? colourScale(players.values(), player, roles, phase) : null),
    [players, player, roles, phase],
  );

  const personality = personalityTier(player.personality);
  const playingTime = playingTimeTier(player.playingTime);
  const d = row.derived;

  return (
    <section className={styles.page}>
      <div className={styles.title}>
        <h1>
          <PlayerName player={player} link={false} />
        </h1>
        <span className="muted">
          Data from {usDate(player.gameDate)} ({player.source} export)
        </span>
        {tags && currentSaveId && <PlayerStepper uniqueId={player.uniqueId} saveId={currentSaveId} tags={tags} />}
      </div>

      <div className={styles.card}>
        <div>
          <h2>Profile</h2>
          <dl className={styles.fields}>
            <Field label="Age">{player.age ?? ''}</Field>
            <Field label="Born">{player.dateOfBirth ? usDate(player.dateOfBirth) : ''}</Field>
            <Field label="Height">{heightText(player.heightInches)}</Field>
            <Field label="Positions">{player.positions}</Field>
            <Field label="Best Pos">{player.bestPos}</Field>
            <Field label="Personality">
              <span className={personality ? TIER_CLASS[personality] : undefined}>{player.personality ?? ''}</span>
            </Field>
            <Field label="Playing time">
              <span className={playingTime ? TIER_CLASS[playingTime] : undefined}>{player.playingTime ?? ''}</span>
              {player.onLoan && (
                <span className={styles.loan} title="On loan">
                  Loan
                </span>
              )}
            </Field>
          </dl>
        </div>
        <div>
          <h2>Contract</h2>
          <dl className={styles.fields}>
            <Field label="Expires">
              <span className={row.expiresSoon ? styles.expiring : undefined}>{row.expires}</span>
            </Field>
            <Field label="Salary/yr">{row.salary}</Field>
            <Field label="Value">{row.value}</Field>
          </dl>
        </div>
        <div>
          <h2>Ratings</h2>
          <dl className={styles.fields}>
            <Field label="Speed"><ScoreText score={d.speed} /></Field>
            <Field label="Athleticism"><ScoreText score={d.athleticism} /></Field>
            <Field label="DNA"><ScoreText score={d.dna} /></Field>
            <Field label="Gegenpress"><ScoreText score={d.gegenpress} /></Field>
            <Field label="Aggressive defense"><ScoreText score={d.aggressiveDefense} /></Field>
            <Field label="Cautious defense"><ScoreText score={d.cautiousDefense} /></Field>
            <Field label="Direct attack"><ScoreText score={d.directAttack} /></Field>
            <Field label="Possession attack"><ScoreText score={d.possessionAttack} /></Field>
            <Field label="Total attributes"><ScoreText score={row.total} decimals={0} /></Field>
          </dl>
        </div>
        <div>
          <h2>Best roles</h2>
          <dl className={styles.fields}>
            <BestLine label="In" best={row.bestIn} />
            <BestLine label="Out" best={row.bestOut} />
          </dl>
        </div>
      </div>

      {/* Keyed by player, so Previous and Next never carry a message or dialog across. */}
      {tags && <PlayerSettings key={player.uniqueId} player={player} tags={tags} />}

      <h2>Attributes</h2>
      <div className={styles.attrs}>
        {attrSections(player.isGoalkeeper).map((section) => (
          <div key={section.title}>
            <h3>{section.title}</h3>
            <dl className={styles.attrList}>
              {section.keys.map((key) => {
                const shown = attrDisplay(player.attrs[key]);
                return (
                  <Field key={key} label={attrLabel(key)}>
                    <span className={styles[shown.kind]}>{shown.text}</span>
                  </Field>
                );
              })}
            </dl>
          </div>
        ))}
      </div>

      <div className={styles.gridHead}>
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
      </div>
      {rolesStatus === 'loading' || rolesStatus === 'idle' ? (
        <p className="muted">Loading roles…</p>
      ) : roles === null || scale === null ? (
        <p role="alert">
          The roles could not be loaded. <Link to="/roles">Open Roles</Link>.
        </p>
      ) : (
        <table className={styles.grid}>
          <tbody>
            {grid.map((gridRow) => (
              <tr key={gridRow.category}>
                <th scope="row">{gridRow.category}</th>
                {gridRow.cells.map((cell) => (
                  <td
                    key={cell.id}
                    className={cell.preferred ? styles.preferred : undefined}
                    style={{ background: heatColour(scale, cell.score.value) }}
                    title={`${cell.name}${cell.preferred ? ' (preferred)' : ''}`}
                  >
                    <span className={styles.cellScore}>{cellText(cell.score)}</span>
                    <span className={styles.cellName}>{cell.name}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
