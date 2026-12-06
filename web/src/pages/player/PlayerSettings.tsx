import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { STATUS_LABELS } from '../../components/playerFilter';
import { COMBO_COLOURS, comboTitle, playerComboCode } from '../../calc/positionColours';
import { PositionGroupSelect } from '../../components/PositionGroupSelect';
import { tagColor } from '../../components/tagColor';
import { TagDot } from '../../components/TagDot';
import { chooseColour, chooseFoot, chooseGroup, FOOT_LABELS, setTag, type PlayerEdit } from '../../data/playerEdits';
import { useAppStore } from '../../data/StoreProvider';
import { PLAYER_STATUSES, type Player, type PlayerStatus, type TagWithId } from '../../data/types';
import { tagsShown } from './playerModel';
import styles from './PlayerSettings.module.css';

// The owner's edits on Player Details: status, position group and tags, each saved at once, and
// Delete behind a confirmation (owner decisions, 2026-12-03).

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function DeleteDialog({ open, name, onClose, onDelete }: { open: boolean; name: string; onClose: () => void; onDelete: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="delete-player-title" onClose={onClose}>
      <h2 id="delete-player-title">Delete {name}?</h2>
      <p>This removes the player and their attribute history from this save. It cannot be undone.</p>
      <form method="dialog" className={styles.dialogActions}>
        <button type="submit" className="pill" value="cancel">
          Cancel
        </button>
        <button type="submit" className={`pill ${styles.danger}`} value="delete" onClick={onDelete}>
          Delete
        </button>
      </form>
    </dialog>
  );
}

function FootSelect({ label, value, disabled, onChoose }: { label: string; value: number | null; disabled: boolean; onChoose: (level: number | null) => void }) {
  return (
    <label className={styles.field}>
      {label}
      <select
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => {
          // Read the choice now: the edit runs later, after React has put the select back.
          const level = e.target.value === '' ? null : Number(e.target.value);
          onChoose(level);
        }}
      >
        <option value="">Not set</option>
        {FOOT_LABELS.map((name, i) => (
          <option key={name} value={i + 1}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PlayerSettings({ player, tags }: { player: Player; tags: readonly TagWithId[] }) {
  const store = useAppStore();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  /** Shows that a save is running and any error it ends with. */
  function save(work: Promise<void>): Promise<boolean> {
    setSaving((n) => n + 1);
    setError(null);
    return work
      .then(
        () => true,
        (e: unknown) => {
          setError(messageOf(e));
          return false;
        },
      )
      .finally(() => setSaving((n) => n - 1));
  }

  function edit(change: (p: Player) => PlayerEdit) {
    void save(store.editPlayer(player.uniqueId, change));
  }

  function onDelete() {
    void save(store.deletePlayer(player.uniqueId)).then((deleted) => {
      if (deleted) navigate('/', { replace: true });
    });
  }

  // The controls are greyed out while a change is being saved, then show the stored value
  // (owner decision, 2026-12-03).
  const busy = saving > 0;
  const shownTags = tagsShown(tags, player);

  return (
    <div className={styles.panel}>
      <div className={styles.row}>
        <h2>Settings</h2>
        <label className={styles.field}>
          Status
          <select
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
        </label>
        <label className={styles.field}>
          Position group
          <PositionGroupSelect player={player} disabled={busy} onChoose={(group) => edit((p) => chooseGroup(p, group))} />
        </label>
        <label className={styles.field}>
          Position colour
          <select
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
        </label>
        <FootSelect label="Left foot" value={player.leftFoot ?? null} disabled={busy} onChoose={(level) => edit(() => chooseFoot('left', level))} />
        <FootSelect label="Right foot" value={player.rightFoot ?? null} disabled={busy} onChoose={(level) => edit(() => chooseFoot('right', level))} />
        <span className="muted" aria-live="polite">
          {busy ? 'Saving…' : ''}
        </span>
      </div>

      <div className={styles.row}>
        <span className={styles.label}>Tags</span>
        {shownTags.length === 0 ? (
          <span className="muted">No tags in this save yet.</span>
        ) : (
          shownTags.map((t) => (
            <label key={t.id} className={`${styles.tag} ${t.isArchived ? styles.archived : ''}`}>
              <input
                type="checkbox"
                checked={player.tagIds.includes(t.id)}
                disabled={busy}
                onChange={(e) => {
                  const on = e.target.checked;
                  edit((p) => setTag(p, t.id, on));
                }}
              />
              {!t.isArchived && <TagDot color={tagColor(t)} />}
              {t.name}
              {t.isArchived && ' (archived)'}
            </label>
          ))
        )}
        <button type="button" className={`pill ${styles.deleteButton}`} disabled={busy} onClick={() => setAsking(true)}>
          Delete player
        </button>
      </div>

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <DeleteDialog open={asking} name={player.name} onClose={() => setAsking(false)} onDelete={onDelete} />
    </div>
  );
}
