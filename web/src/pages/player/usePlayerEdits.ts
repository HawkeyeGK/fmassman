import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PlayerEdit } from '../../data/playerEdits';
import { useAppStore } from '../../data/StoreProvider';
import type { Player } from '../../data/types';

// The owner's edits on Player Details, each saved at once: the saving flag that greys the
// controls out, the error a save ends with, and Delete (owner decisions, 2026-12-03 and 2026-12-06).

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export interface PlayerEdits {
  /** True while any save runs; the controls are greyed out, then show the stored value. */
  busy: boolean;
  error: string | null;
  edit: (change: (p: Player) => PlayerEdit) => void;
  /** Deletes the player, then returns to the Roster. */
  remove: () => void;
}

export function usePlayerEdits(player: Player): PlayerEdits {
  const store = useAppStore();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(0);
  const [error, setError] = useState<string | null>(null);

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

  return {
    busy: saving > 0,
    error,
    edit: (change) => void save(store.editPlayer(player.uniqueId, change)),
    remove: () => {
      void save(store.deletePlayer(player.uniqueId)).then((deleted) => {
        if (deleted) navigate('/', { replace: true });
      });
    },
  };
}
