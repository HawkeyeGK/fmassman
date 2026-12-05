import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useAppState, useAppStore } from '../../data/StoreProvider';
import { normalizeTagName } from '../../data/tagConfig';
import type { TagWithId } from '../../data/types';
import { TagColorPicker } from './TagColorPicker';
import styles from './TagsPage.module.css';

// The current save's tags (docs/FM27-DESIGN.md section 1, BUSINESS-RULES section 5). Every change
// is saved at once; archiving turns Default off; Delete asks first and is refused while players
// have the tag (owner decisions, 2026-12-02).

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** A name box that saves when it loses focus or on Enter, and puts the stored name back on Escape or a failed save. */
function NameInput({ tag, onSave }: { tag: TagWithId; onSave: (name: string) => Promise<boolean> }) {
  const [text, setText] = useState(tag.name);
  useEffect(() => setText(tag.name), [tag.name]);

  function commit() {
    // Only a real change is written; spacing alone is put back to the stored name.
    if (normalizeTagName(text) === tag.name) {
      setText(tag.name);
      return;
    }
    void onSave(text).then((saved) => {
      if (!saved) setText(tag.name);
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Leaving the box saves, so Enter only moves focus off it and the name is saved once.
    if (e.key === 'Enter') e.currentTarget.blur();
    if (e.key === 'Escape') setText(tag.name);
  }

  return (
    <input
      className={styles.name}
      aria-label={`Name of ${tag.name}`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  );
}

/** The tag being deleted and how many loaded players have it. */
interface Deleting {
  tag: TagWithId;
  count: number;
}

function DeleteDialog({
  deleting,
  onClose,
  onDelete,
  onArchive,
}: {
  deleting: Deleting | null;
  onClose: () => void;
  onDelete: (tag: TagWithId) => void;
  onArchive: (tag: TagWithId) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (deleting && !dialog.current?.open) dialog.current?.showModal();
  }, [deleting]);

  const inUse = deleting !== null && deleting.count > 0;
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="delete-title" onClose={onClose}>
      {deleting &&
        (inUse ? (
          <>
            <h2 id="delete-title">{deleting.tag.name} can&apos;t be deleted</h2>
            <p>
              {deleting.count} {deleting.count === 1 ? 'player has' : 'players have'} this tag, and a tag can&apos;t be
              deleted while players have it.
              {!deleting.tag.isArchived &&
                ' Archive it instead: it stays on its players but is no longer offered for tagging, filters or imports.'}
            </p>
            <form method="dialog" className={styles.dialogActions}>
              <button type="submit" className="pill" value="close">
                Close
              </button>
              {!deleting.tag.isArchived && (
                <button type="submit" className="pill active" value="archive" onClick={() => onArchive(deleting.tag)}>
                  Archive
                </button>
              )}
            </form>
          </>
        ) : (
          <>
            <h2 id="delete-title">Delete {deleting.tag.name}?</h2>
            <p>No player has this tag. Deleting it can&apos;t be undone.</p>
            <form method="dialog" className={styles.dialogActions}>
              <button type="submit" className="pill" value="cancel">
                Cancel
              </button>
              <button type="submit" className="pill active" value="delete" onClick={() => onDelete(deleting.tag)}>
                Delete
              </button>
            </form>
          </>
        ))}
    </dialog>
  );
}

export function TagsPage() {
  const store = useAppStore();
  const { tags, players } = useAppState();
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);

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

  function onAdd(e: FormEvent) {
    e.preventDefault();
    void save(store.addTag(newName)).then((saved) => {
      if (saved) setNewName('');
    });
  }

  function askDelete(tag: TagWithId) {
    // The dialog uses the players already loaded; the delete itself checks again on the server.
    const count = [...(players?.values() ?? [])].filter((p) => p.tagIds.includes(tag.id)).length;
    setDeleting({ tag, count });
  }

  if (tags === null) return <p className="muted">Loading…</p>;

  return (
    <section>
      <div className={styles.top}>
        <h1>Tags</h1>
        <form className={styles.add} onSubmit={onAdd}>
          <label htmlFor="new-tag-name">New tag</label>
          <input id="new-tag-name" className={styles.name} value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button type="submit" className="pill" disabled={normalizeTagName(newName) === null}>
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

      {tags.length === 0 ? (
        <p className="muted">No tags yet. Add one above.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Name</th>
              <th scope="col">Default</th>
              <th scope="col">Archived</th>
              <th scope="col">
                <span className={styles.hidden}>Delete</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {tags.map((t, i) => (
              <tr key={t.id} className={t.isArchived ? styles.archived : undefined}>
                <td className={styles.order}>
                  <button
                    type="button"
                    className="pill"
                    aria-label={`Move ${t.name} up`}
                    disabled={i === 0}
                    onClick={() => void save(store.moveTag(t.id, 'up'))}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="pill"
                    aria-label={`Move ${t.name} down`}
                    disabled={i === tags.length - 1}
                    onClick={() => void save(store.moveTag(t.id, 'down'))}
                  >
                    ↓
                  </button>
                </td>
                <td>
                  <div className={styles.nameCell}>
                    <TagColorPicker tag={t} onChoose={(color) => void save(store.setTagColor(t.id, color))} />
                    <NameInput tag={t} onSave={(name) => save(store.renameTag(t.id, name))} />
                  </div>
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Default: ${t.name}`}
                    checked={t.isDefault}
                    disabled={t.isArchived}
                    title={t.isArchived ? 'An archived tag cannot be a default.' : undefined}
                    onChange={(e) => void save(store.setTagDefault(t.id, e.target.checked))}
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Archived: ${t.name}`}
                    checked={t.isArchived}
                    onChange={(e) => void save(store.setTagArchived(t.id, e.target.checked))}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="pill"
                    aria-label={`Delete ${t.name}`}
                    disabled={players === null}
                    onClick={() => askDelete(t)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <DeleteDialog
        deleting={deleting}
        onClose={() => setDeleting(null)}
        onDelete={(tag) => void save(store.deleteTag(tag.id))}
        onArchive={(tag) => void save(store.setTagArchived(tag.id, true))}
      />
    </section>
  );
}
