import { useState, type ReactNode } from 'react';
import { attrLabel } from '../../calc/attrs';
import { COMBO_COLOURS, comboTitle, playerComboCode } from '../../calc/positionColours';
import { personalityTier, playingTimeTier, type Tier } from '../../calc/scouting';
import { plusMinus, type Score } from '../../calc/score';
import { PlayerName } from '../../components/PlayerName';
import { STATUS_LABELS } from '../../components/playerFilter';
import { PositionGroupSelect } from '../../components/PositionGroupSelect';
import { tagColorStyle, tagColor } from '../../components/tagColor';
import { chooseColour, chooseFoot, chooseGroup, FOOT_LABELS } from '../../data/playerEdits';
import { PLAYER_STATUSES, type Player, type PlayerStatus, type TagWithId } from '../../data/types';
import { rosterRow, usDate } from '../roster/rosterRows';
import { DeleteDialog } from './DeleteDialog';
import { appliedTags, attrDisplay, attrSections, heightText } from './playerModel';
import { Popover } from './Popover';
import { PlayerStepper } from './PlayerStepper';
import { TagPicker } from './TagPicker';
import { usePlayerEdits } from './usePlayerEdits';
import styles from './PlayerPage.module.css';

// Player Details' title row and header card (owner decisions, 2026-12-06): the name, the player's
// tags, Previous and Next and the … menu in the title row; one card of six columns below it. Every
// edit is saved at once from the control that shows the value. The page keys this component by
// player, so Previous and Next never carry a message or dialog across.

const TIER_CLASS: Record<Tier, string> = {
  gold: styles.gold!,
  elite: styles.elite!,
  strong: styles.strong!,
  warn: styles.warn!,
};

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

function FootSelect({ label, value, disabled, onChoose }: { label: string; value: number | null; disabled: boolean; onChoose: (level: number | null) => void }) {
  return (
    <select
      aria-label={label}
      value={value ?? ''}
      disabled={disabled}
      onChange={(e) => {
        // Read the choice now: the edit runs later, after React has put the select back.
        onChoose(e.target.value === '' ? null : Number(e.target.value));
      }}
    >
      <option value="">Not set</option>
      {FOOT_LABELS.map((name, i) => (
        <option key={name} value={i + 1}>
          {name}
        </option>
      ))}
    </select>
  );
}

function TagPill({ tag }: { tag: TagWithId }) {
  return tag.isArchived ? (
    <span className={`${styles.titleTag} ${styles.archivedTag}`} title="Archived tag">
      {tag.name} (archived)
    </span>
  ) : (
    <span className={styles.titleTag} style={tagColorStyle(tagColor(tag))}>
      {tag.name}
    </span>
  );
}

export function PlayerHeader({
  player,
  row,
  tags,
  saveId,
}: {
  player: Player;
  row: ReturnType<typeof rosterRow>;
  tags: readonly TagWithId[] | null;
  saveId: string | null;
}) {
  const edits = usePlayerEdits(player);
  const [asking, setAsking] = useState(false);
  const { busy, edit } = edits;
  const d = row.derived;
  const personality = personalityTier(player.personality);
  const playingTime = playingTimeTier(player.playingTime);

  return (
    <>
      <div className={styles.title}>
        <h1>
          <PlayerName player={player} link={false} />
        </h1>
        {tags && (
          <span className={styles.titleTags}>
            {appliedTags(tags, player).map((t) => (
              <TagPill key={t.id} tag={t} />
            ))}
            <TagPicker player={player} tags={tags} edits={edits} />
          </span>
        )}
        <span className="muted">
          Data from {usDate(player.gameDate)} ({player.source} export)
        </span>
        <span className={`muted ${styles.saving}`} aria-live="polite">
          {busy ? 'Saving…' : ''}
        </span>
        {tags && saveId && <PlayerStepper uniqueId={player.uniqueId} saveId={saveId} tags={tags} />}
        <Popover label="More actions" buttonText="…" role="menu" panelClass={styles.menuPanel} disabled={busy}>
          {(close) => (
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              onClick={() => {
                close();
                setAsking(true);
              }}
            >
              Delete player
            </button>
          )}
        </Popover>
      </div>
      {edits.error && (
        <p role="alert" className={styles.error}>
          {edits.error}
        </p>
      )}

      <div className={styles.card}>
        <section className={styles.wide}>
          <h2>Profile</h2>
          <dl className={styles.fields}>
            <Field label="Age">{player.age ?? ''}</Field>
            <Field label="Born">{player.dateOfBirth ? usDate(player.dateOfBirth) : ''}</Field>
            <Field label="Height">{heightText(player.heightInches)}</Field>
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
            <Field label="Left foot">
              <FootSelect label="Left foot" value={player.leftFoot ?? null} disabled={busy} onChoose={(level) => edit(() => chooseFoot('left', level))} />
            </Field>
            <Field label="Right foot">
              <FootSelect label="Right foot" value={player.rightFoot ?? null} disabled={busy} onChoose={(level) => edit(() => chooseFoot('right', level))} />
            </Field>
          </dl>
        </section>

        <div className={`${styles.stack} ${styles.wide}`}>
          <section>
            <h2>Position</h2>
            <dl className={styles.fields}>
              <Field label="Positions">{player.positions}</Field>
              <Field label="Best Pos">{player.bestPos}</Field>
              <Field label="Group">
                <PositionGroupSelect player={player} disabled={busy} label="Position group" onChoose={(group) => edit((p) => chooseGroup(p, group))} />
              </Field>
              <Field label="Colour">
                <select
                  aria-label="Position colour"
                  value={player.colourCombo ?? ''}
                  disabled={busy}
                  onChange={(e) => {
                    // Read the choice now: the edit runs later, after React has put the select back.
                    const code = e.target.value === '' ? null : e.target.value;
                    edit(() => chooseColour(code));
                  }}
                >
                  <option value="">Automatic (from positions: {playerComboCode({ ...player, colourCombo: null }) ?? 'no colour'})</option>
                  {COMBO_COLOURS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {comboTitle(c.code)}
                    </option>
                  ))}
                </select>
              </Field>
            </dl>
          </section>
          <section>
            <h2>Contract</h2>
            <dl className={styles.fields}>
              <Field label="Status">
                <select
                  aria-label="Status"
                  value={player.status}
                  disabled={busy}
                  onChange={(e) => {
                    // Read the choice now: the edit runs later, after React has put the select back.
                    const status = e.target.value as PlayerStatus;
                    edit(() => ({ status }));
                  }}
                >
                  {PLAYER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Expires">
                <span className={row.expiresSoon ? styles.expiring : undefined}>{row.expires}</span>
              </Field>
              <Field label="Salary/yr">{row.salary}</Field>
              <Field label="Value">{row.value}</Field>
            </dl>
          </section>
        </div>

        {attrSections(player.isGoalkeeper).map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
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
          </section>
        ))}

        <section className={styles.ratings}>
          <h2>Ratings</h2>
          <dl className={styles.attrList}>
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
        </section>
      </div>

      <DeleteDialog open={asking} name={player.name} onClose={() => setAsking(false)} onDelete={edits.remove} />
    </>
  );
}
