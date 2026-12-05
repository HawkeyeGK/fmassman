import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { TagWithId } from '../../data/types';
import { rosterColumns } from '../roster/rosterColumns';
import { readRosterSearch, readRosterSettings } from '../roster/rosterMemory';
import { neighbours, rosterOrder } from '../roster/rosterOrder';
import { useRosterRows } from '../roster/useRosterRows';
import styles from './PlayerPage.module.css';

// Previous and Next through the players in the order the Roster shows them, by the save's
// remembered filters, sort and search (docs/UI-DESIGN.md section 1).

function Step({ to, label }: { to: string | null; label: string }) {
  if (to === null) {
    return (
      <button type="button" className="pill" disabled>
        {label}
      </button>
    );
  }
  return (
    <Link to={`/player/${encodeURIComponent(to)}`} className="pill">
      {label}
    </Link>
  );
}

export function PlayerStepper({ uniqueId, saveId, tags }: { uniqueId: string; saveId: string; tags: readonly TagWithId[] }) {
  const rows = useRosterRows();
  const order = useMemo(() => {
    const columnIds = rosterColumns(tags).map((c) => c.id!);
    const settings = readRosterSettings(localStorage, saveId, tags, columnIds);
    return rosterOrder(rows, tags, { ...settings, search: readRosterSearch(saveId) }, uniqueId);
  }, [rows, tags, saveId, uniqueId]);
  const { position, total, previous, next } = neighbours(order, uniqueId);

  return (
    <div className={styles.stepper} role="group" aria-label="Players in Roster order">
      <Step to={previous} label="‹ Previous" />
      <span className="muted">
        {position} of {total}
      </span>
      <Step to={next} label="Next ›" />
    </div>
  );
}
