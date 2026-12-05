import { useMemo } from 'react';
import { useAppState } from '../../data/StoreProvider';
import { rosterRows, type RosterRow } from './rosterRows';

/** A row for every player of the current save, worked out from the store; empty while players load. */
export function useRosterRows(): RosterRow[] {
  const { players, roles, saves, currentSaveId } = useAppState();
  const lastGameDate = saves?.find((s) => s.id === currentSaveId)?.lastGameDate;
  return useMemo(() => rosterRows(players?.values() ?? [], roles, lastGameDate), [players, roles, lastGameDate]);
}
