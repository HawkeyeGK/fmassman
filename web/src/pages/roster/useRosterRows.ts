import { useMemo } from 'react';
import { useAppState } from '../../data/StoreProvider';
import { useTacticChoice } from '../tacticMemory';
import { rosterRows, type RosterRow } from './rosterRows';

/** A row for every player of the current save, worked out from the store; empty while players load. */
export function useRosterRows(): RosterRow[] {
  const { players, roles, saves, currentSaveId } = useAppState();
  // The Roster's own tactic choice, which Player Details' Previous and Next also follow.
  const { preferredIds } = useTacticChoice('roster');
  const lastGameDate = saves?.find((s) => s.id === currentSaveId)?.lastGameDate;
  return useMemo(() => rosterRows(players?.values() ?? [], roles, preferredIds, lastGameDate), [players, roles, preferredIds, lastGameDate]);
}
