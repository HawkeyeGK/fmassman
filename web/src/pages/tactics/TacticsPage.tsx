import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { Phase } from '../../calc/roleFit';
import { useAppState, useAppStore } from '../../data/StoreProvider';
import {
  addTactic,
  deleteTactic,
  duplicateTactic,
  normalizeTacticName,
  renameTactic,
  setTacticRole,
} from '../../data/tacticConfig';
import type { StoredRole, Tactic } from '../../data/types';
import { tacticRoleGroups } from './tacticRoles';
import styles from './TacticsPage.module.css';

// The tactics, shared by every save (docs/FM27-DESIGN.md section 1, BUSINESS-RULES section 4):
// each has In possession and Out of possession role checklists, and every change is saved at
// once. There is no default: each page picks its own tactic or none (owner decisions, 2026-12-06).

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** A name box that saves when it loses focus or on Enter, and puts the stored name back on Escape or a failed save. */
function NameInput({ tactic, onSave }: { tactic: Tactic; onSave: (name: string) => Promise<boolean> }) {
  const [text, setText] = useState(tactic.name);
  useEffect(() => setText(tactic.name), [tactic.name]);

  function commit() {
    if (normalizeTacticName(text) === tactic.name) {
      setText(tactic.name);
      return;
    }
    void onSave(text).then((saved) => {
      if (!saved) setText(tactic.name);
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Leaving the box saves, so Enter only moves focus off it and the name is saved once.
    if (e.key === 'Enter') e.currentTarget.blur();
    if (e.key === 'Escape') setText(tactic.name);
  }

  return (
    <input
      className={styles.name}
      aria-label="Tactic name"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  );
}

function Checklist({
  title,
  phase,
  roles,
  chosen,
  onToggle,
}: {
  title: string;
  phase: Phase;
  roles: readonly StoredRole[];
  chosen: readonly string[];
  onToggle: (roleId: string, on: boolean) => void;
}) {
  const groups = tacticRoleGroups(roles, phase);
  const picked = new Set(chosen);
  return (
    <div className={styles.checklist}>
      <h2>
        {title} <span className="muted">{chosen.length} chosen</span>
      </h2>
      {groups.map((g) => (
        <fieldset key={g.heading}>
          <legend>{g.heading}</legend>
          <ul>
            {g.roles.map((r) => (
              <li key={r.id}>
                <label>
                  <input type="checkbox" checked={picked.has(r.id)} onChange={(e) => onToggle(r.id, e.target.checked)} />
                  {r.name}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ))}
    </div>
  );
}

export function TacticsPage() {
  const store = useAppStore();
  const { tactics, tacticsStatus, tacticsError, roles } = useAppState();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Tactic | null>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (deleting && !deleteDialog.current?.open) deleteDialog.current?.showModal();
  }, [deleting]);

  /** Shows that a save is running and any error it ends with; resolves to whether it worked. */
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

  if (tacticsStatus === 'error') {
    return (
      <section>
        <h1>Tactics</h1>
        <p role="alert" className={styles.error}>
          Could not load the tactics: {tacticsError} Reload the page to try again.
        </p>
      </section>
    );
  }
  if (tactics === null || roles === null) {
    return (
      <section>
        <h1>Tactics</h1>
        <p className="muted">Loading…</p>
      </section>
    );
  }

  const selected = tactics.find((t) => t.id === selectedId) ?? tactics[0] ?? null;

  function onAdd(e: FormEvent) {
    e.preventDefault();
    const id = crypto.randomUUID();
    void save(store.changeTactics((all) => addTactic(all, newName, id))).then((saved) => {
      if (saved) {
        setNewName('');
        setSelectedId(id);
      }
    });
  }

  function onDuplicate(tactic: Tactic) {
    const id = crypto.randomUUID();
    void save(store.changeTactics((all) => duplicateTactic(all, tactic.id, id))).then((saved) => {
      if (saved) setSelectedId(id);
    });
  }

  return (
    <section>
      <div className={styles.top}>
        <h1>Tactics</h1>
        <form className={styles.add} onSubmit={onAdd}>
          <label htmlFor="new-tactic-name">New tactic</label>
          <input id="new-tactic-name" className={styles.name} value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button type="submit" className="pill" disabled={normalizeTacticName(newName) === null}>
            Add
          </button>
        </form>
        <span className="muted" aria-live="polite">
          {saving > 0 ? 'Saving…' : ''}
        </span>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {tactics.length === 0 || selected === null ? (
        <p className="muted">No tactics yet. Add one above.</p>
      ) : (
        <div className={styles.layout}>
          <ul className={styles.list} aria-label="Tactics">
            {tactics.map((t) => (
              <li key={t.id} className={t.id === selected.id ? styles.selected : undefined}>
                <button type="button" className={styles.tacticName} aria-current={t.id === selected.id} onClick={() => setSelectedId(t.id)}>
                  {t.name}
                </button>
              </li>
            ))}
          </ul>

          <div>
            <div className={styles.actions}>
              <NameInput tactic={selected} onSave={(name) => save(store.changeTactics((all) => renameTactic(all, selected.id, name)))} />
              <button type="button" className="pill" onClick={() => onDuplicate(selected)}>
                Duplicate
              </button>
              <button type="button" className="pill" onClick={() => setDeleting(selected)}>
                Delete
              </button>
            </div>
            <div className={styles.checklists}>
              <Checklist
                title="In possession"
                phase="InPossession"
                roles={roles}
                chosen={selected.inRoles}
                onToggle={(roleId, on) =>
                  void save(store.changeTactics((all) => setTacticRole(all, selected.id, 'InPossession', roleId, on)))
                }
              />
              <Checklist
                title="Out of possession"
                phase="OutPossession"
                roles={roles}
                chosen={selected.outRoles}
                onToggle={(roleId, on) =>
                  void save(store.changeTactics((all) => setTacticRole(all, selected.id, 'OutPossession', roleId, on)))
                }
              />
            </div>
          </div>
        </div>
      )}

      <dialog ref={deleteDialog} className={styles.dialog} aria-labelledby="delete-tactic-title" onClose={() => setDeleting(null)}>
        {deleting && (
          <>
            <h2 id="delete-tactic-title">Delete {deleting.name}?</h2>
            <p>
              Its role choices are lost, and any page that had it chosen goes back to No tactic. This can&apos;t be undone.
            </p>
            <form method="dialog" className={styles.dialogActions}>
              <button type="submit" className="pill" value="cancel">
                Cancel
              </button>
              <button
                type="submit"
                className="pill active"
                value="delete"
                onClick={() => {
                  const id = deleting.id;
                  void save(store.changeTactics((all) => deleteTactic(all, id)));
                }}
              >
                Delete
              </button>
            </form>
          </>
        )}
      </dialog>
    </section>
  );
}
