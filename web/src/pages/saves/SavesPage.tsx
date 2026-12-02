import { useState, type FormEvent } from 'react';
import { normalizeSaveName } from '../../data/saves';
import { useAppState, useAppStore } from '../../data/StoreProvider';
import type { SaveWithId } from '../../data/types';
import styles from './SavesPage.module.css';

// Create, rename and switch saves (docs/FM27-DESIGN.md section 1). Deleting a save is a
// reviewed data change, not a button (docs/BUSINESS-RULES.md section 2).

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function formatDate(save: SaveWithId, field: 'createdAt' | 'lastImportAt'): string {
  const ts = save[field];
  return ts ? ts.toDate().toLocaleDateString() : '–';
}

function SaveRow({ save, isCurrent }: { save: SaveWithId; isCurrent: boolean }) {
  const store = useAppStore();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(save.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  function onRename(e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      await store.renameSave(save.id, name);
      setEditing(false);
    });
  }

  function cancel() {
    setName(save.name);
    setEditing(false);
    setError(null);
  }

  return (
    <li className={styles.row}>
      {editing ? (
        <form className={styles.rename} onSubmit={onRename}>
          <input
            aria-label={`New name for ${save.name}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && cancel()}
            autoFocus
          />
          <button type="submit" className="pill" disabled={busy || normalizeSaveName(name) === null}>
            Save
          </button>
          <button type="button" className="pill" onClick={cancel} disabled={busy}>
            Cancel
          </button>
        </form>
      ) : (
        <span className={styles.name}>{save.name}</span>
      )}
      <span className="muted">Created {formatDate(save, 'createdAt')}</span>
      <span className="muted">Last import {formatDate(save, 'lastImportAt')}</span>
      <span className={styles.actions}>
        {isCurrent ? (
          <span className="pill active">Current</span>
        ) : (
          <button type="button" className="pill" disabled={busy} onClick={() => void run(() => store.selectSave(save.id))}>
            Switch to
          </button>
        )}
        {!editing && (
          <button type="button" className="pill" disabled={busy} onClick={() => setEditing(true)}>
            Rename
          </button>
        )}
      </span>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </li>
  );
}

export function SavesPage() {
  const store = useAppStore();
  const { saves, currentSaveId, status, error: loadError } = useAppState();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    void (async () => {
      try {
        const created = await store.createSave(name);
        setName('');
        // The first save becomes the current one, so the other pages have a save to show.
        if (store.getState().currentSaveId === null) await store.selectSave(created.id);
      } catch (err) {
        setError(messageOf(err));
      } finally {
        setBusy(false);
      }
    })();
  }

  return (
    <section>
      <h1>Saves</h1>
      <form className={styles.create} onSubmit={onCreate}>
        <label htmlFor="new-save-name">New save</label>
        <input id="new-save-name" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="pill" disabled={busy || saves === null || normalizeSaveName(name) === null}>
          Create
        </button>
      </form>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className={styles.error}>
          Could not load data: {loadError} Reload the page to try again.
        </p>
      )}
      {saves === null ? (
        status !== 'error' && <p className="muted">Loading…</p>
      ) : saves.length === 0 ? (
        <p className="muted">No saves yet. Create one to start.</p>
      ) : (
        <ul className={styles.list}>
          {saves.map((s) => (
            <SaveRow key={s.id} save={s} isCurrent={s.id === currentSaveId} />
          ))}
        </ul>
      )}
    </section>
  );
}
