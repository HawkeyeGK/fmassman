import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { attrLabel, type AttrKey } from '../../calc/attrs';
import { DEFAULT_NEW_WEIGHT, MAX_WEIGHT, MIN_WEIGHT, removeWeight, setPreferred, setWeight } from '../../data/roleConfig';
import { useAppState, useAppStore } from '../../data/StoreProvider';
import type { StoredRole } from '../../data/types';
import { addableAttrs, parseWeight, roleGroups, weightedAttrs, type RoleView } from './roleList';
import styles from './RolesPage.module.css';

// Roles and their weights, shared by every save (docs/FM27-DESIGN.md section 1, BUSINESS-RULES
// section 4). Every change is saved at once; Reset asks first (owner decisions, 2026-12-02).

const VIEWS: { view: RoleView; label: string }[] = [
  { view: 'in', label: 'In possession' },
  { view: 'out', label: 'Out of possession' },
  { view: 'goalkeepers', label: 'Goalkeepers' },
];

const PHASE_LABEL: Record<StoredRole['phase'], string> = {
  InPossession: 'In possession',
  OutPossession: 'Out of possession',
};

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * A weight box that saves when it loses focus or on Enter, and puts the stored value back on
 * Escape or when the save fails.
 */
function WeightInput({ attr, weight, onSave }: { attr: AttrKey; weight: number; onSave: (weight: number) => Promise<boolean> }) {
  const [text, setText] = useState(String(weight));
  const [invalid, setInvalid] = useState(false);
  useEffect(() => setText(String(weight)), [weight]);

  function commit() {
    const parsed = parseWeight(text);
    if (parsed === null) {
      setInvalid(true);
      setText(String(weight));
      return;
    }
    setInvalid(false);
    if (parsed !== weight) {
      void onSave(parsed).then((saved) => {
        if (!saved) setText(String(weight));
      });
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Leaving the box saves, so Enter only moves focus off it and the weight is saved once.
    if (e.key === 'Enter') e.currentTarget.blur();
    if (e.key === 'Escape') {
      setInvalid(false);
      setText(String(weight));
    }
  }

  return (
    <>
      <input
        type="number"
        className={styles.weight}
        aria-label={`Weight for ${attrLabel(attr)}`}
        min={MIN_WEIGHT}
        max={MAX_WEIGHT}
        step={1}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setInvalid(false);
        }}
        onBlur={commit}
        onKeyDown={onKeyDown}
      />
      {invalid && (
        <span role="alert" className={styles.error}>
          Use a whole number from {MIN_WEIGHT} to {MAX_WEIGHT}.
        </span>
      )}
    </>
  );
}

/** Applies a change to the roles and saves it; resolves to whether the save worked. */
type ChangeRoles = (change: (roles: readonly StoredRole[]) => StoredRole[]) => Promise<boolean>;

function RoleEditor({ role, onChange }: { role: StoredRole; onChange: ChangeRoles }) {
  const offered = addableAttrs(role);
  const [toAdd, setToAdd] = useState<AttrKey | ''>('');
  const weighted = weightedAttrs(role);
  const lastOne = weighted.length === 1;
  // Once added, the picked attribute is no longer offered, so the select falls back to its prompt.
  const pick = toAdd !== '' && offered.includes(toAdd) ? toAdd : '';

  return (
    <div className={styles.editor}>
      <h2>{role.name}</h2>
      <p className="muted">
        {role.category} · {PHASE_LABEL[role.phase]}
      </p>
      <table className={styles.weights}>
        <thead>
          <tr>
            <th scope="col">Attribute</th>
            <th scope="col">Weight</th>
            <th scope="col">
              <span className={styles.hidden}>Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {weighted.map(([attr, weight]) => (
            <tr key={attr}>
              <td>{attrLabel(attr)}</td>
              <td className={styles.weightCell}>
                <WeightInput attr={attr} weight={weight} onSave={(w) => onChange((roles) => setWeight(roles, role.id, attr, w))} />
              </td>
              <td>
                <button
                  type="button"
                  className="pill"
                  disabled={lastOne}
                  title={lastOne ? 'A role needs at least one weighted attribute.' : undefined}
                  aria-label={`Remove ${attrLabel(attr)}`}
                  onClick={() => void onChange((roles) => removeWeight(roles, role.id, attr))}
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {offered.length > 0 && (
        <form
          className={styles.add}
          onSubmit={(e) => {
            e.preventDefault();
            if (pick === '') return;
            void onChange((roles) => setWeight(roles, role.id, pick, DEFAULT_NEW_WEIGHT));
            setToAdd('');
          }}
        >
          <select aria-label="Attribute to add" value={pick} onChange={(e) => setToAdd(e.target.value as AttrKey | '')}>
            <option value="">Add an attribute…</option>
            {offered.map((attr) => (
              <option key={attr} value={attr}>
                {attrLabel(attr)}
              </option>
            ))}
          </select>
          <button type="submit" className="pill" disabled={pick === ''}>
            Add
          </button>
        </form>
      )}
    </div>
  );
}

/** Asks before Reset, which replaces every role's weights with the baseline. */
function ResetDialog({ dialog, onReset }: { dialog: RefObject<HTMLDialogElement | null>; onReset: () => void }) {
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="reset-title">
      <h2 id="reset-title">Reset to baseline?</h2>
      <p>
        Every role&apos;s weights go back to the baseline that ships with the app. Preferred ticks are kept for roles
        still in the baseline.
      </p>
      <form method="dialog" className={styles.dialogActions}>
        <button type="submit" className="pill" value="cancel">
          Cancel
        </button>
        <button type="submit" className="pill active" value="reset" onClick={onReset}>
          Reset
        </button>
      </form>
    </dialog>
  );
}

export function RolesPage() {
  const store = useAppStore();
  const { roles, rolesStatus, rolesError, rolesInvalid } = useAppState();
  const [view, setView] = useState<RoleView>('in');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const resetDialog = useRef<HTMLDialogElement>(null);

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

  if (rolesStatus === 'error') {
    return (
      <section>
        <h1>Roles</h1>
        <p role="alert" className={styles.error}>
          Could not load the roles: {rolesError}{' '}
          {rolesInvalid ? 'Reset to baseline replaces them; preferred ticks that can still be read are kept.' : 'Reload the page to try again.'}
        </p>
        {rolesInvalid && (
          <button type="button" className="pill" disabled={saving > 0} onClick={() => resetDialog.current?.showModal()}>
            Reset to baseline
          </button>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <ResetDialog dialog={resetDialog} onReset={() => void save(store.resetRoles())} />
      </section>
    );
  }
  if (roles === null) {
    return (
      <section>
        <h1>Roles</h1>
        <p className="muted">Loading…</p>
      </section>
    );
  }

  const groups = roleGroups(roles, view);
  const shown = groups.flatMap((g) => g.roles);
  const selected = shown.find((r) => r.id === selectedId) ?? null;
  const preferredCount = roles.filter((r) => r.preferred).length;

  return (
    <section>
      <div className={styles.top}>
        <h1>Roles</h1>
        <div role="group" aria-label="Roles shown" className={styles.views}>
          {VIEWS.map((v) => (
            <button
              key={v.view}
              type="button"
              className={`pill${v.view === view ? ' active' : ''}`}
              aria-pressed={v.view === view}
              onClick={() => setView(v.view)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <span className="muted">{preferredCount} preferred</span>
        <span className={`muted ${styles.status}`} aria-live="polite">
          {saving > 0 ? 'Saving…' : ''}
        </span>
        <button type="button" className="pill" onClick={() => resetDialog.current?.showModal()}>
          Reset to baseline
        </button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <div className={styles.layout}>
        <div className={styles.list}>
          {groups.map((g) => (
            <div key={g.heading}>
              <h2 className={styles.groupHeading}>{g.heading}</h2>
              <ul>
                {g.roles.map((r) => (
                  <li key={r.id} className={r.id === selectedId ? styles.selected : undefined}>
                    <input
                      type="checkbox"
                      aria-label={`Preferred: ${r.name}, ${PHASE_LABEL[r.phase]}`}
                      title="Preferred"
                      checked={r.preferred}
                      onChange={(e) => {
                        const preferred = e.target.checked;
                        void save(store.changeRoles((all) => setPreferred(all, r.id, preferred)));
                      }}
                    />
                    <button type="button" className={styles.roleName} onClick={() => setSelectedId(r.id)}>
                      {r.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {selected ? (
          <RoleEditor key={selected.id} role={selected} onChange={(change) => save(store.changeRoles(change))} />
        ) : (
          <p className="muted">Select a role to edit its weights. Tick a role to mark it as preferred.</p>
        )}
      </div>

      <ResetDialog dialog={resetDialog} onReset={() => void save(store.resetRoles())} />
    </section>
  );
}
