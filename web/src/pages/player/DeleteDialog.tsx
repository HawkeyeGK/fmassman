import { useEffect, useRef } from 'react';
import styles from './PlayerPage.module.css';

// The confirmation before a player is deleted (owner decision, 2026-12-03).

export function DeleteDialog({ open, name, onClose, onDelete }: { open: boolean; name: string; onClose: () => void; onDelete: () => void }) {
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
