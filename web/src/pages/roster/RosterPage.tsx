import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable } from '../../components/DataTable';
import { withOfferedTags } from '../../components/filterMemory';
import { PlayerFilters } from '../../components/PlayerFilters';
import { useAppState } from '../../data/StoreProvider';
import type { TagWithId } from '../../data/types';
import { rosterColumns } from './rosterColumns';
import {
  readRosterSearch,
  readRosterSettings,
  writeRosterFilter,
  writeRosterSearch,
  writeRosterSorting,
} from './rosterMemory';
import { filteredRows, ROSTER_KEY, ROSTER_SEARCH } from './rosterOrder';
import { TacticPicker } from '../../components/TacticPicker';
import { useTacticChoice } from '../tacticMemory';
import { useRosterRows } from './useRosterRows';

// The current save's players with their tags, derived attributes, total attributes and best roles
// (docs/FM27-DESIGN.md section 1; owner decisions, 2026-12-03). The filters, sort and search are
// remembered.

export function RosterPage() {
  const { players, tags, rolesStatus, currentSaveId } = useAppState();

  if (players === null || tags === null || currentSaveId === null) return <p className="muted">Loading…</p>;

  return (
    <section>
      <h1>Roster</h1>
      {/* Keyed by save, so each save starts from its own remembered choices. */}
      <RosterTable key={currentSaveId} saveId={currentSaveId} tags={tags} hasPlayers={players.size > 0} />
      {rolesStatus === 'loading' && <p className="muted">Loading roles for the best-role columns…</p>}
      {rolesStatus === 'error' && (
        <p className="muted">
          The roles could not be loaded, so the best-role columns are empty. <Link to="/roles">Open Roles</Link>.
        </p>
      )}
    </section>
  );
}

function RosterTable({ saveId, tags, hasPlayers }: { saveId: string; tags: readonly TagWithId[]; hasPlayers: boolean }) {
  const rows = useRosterRows();
  const tactic = useTacticChoice('roster');
  const columns = useMemo(() => rosterColumns(tags), [tags]);
  const [settings, setSettings] = useState(() =>
    readRosterSettings(localStorage, saveId, tags, columns.map((c) => c.id!)),
  );
  const [search, setSearch] = useState(() => readRosterSearch(saveId));
  // A tag archived while the page is open (its write finishing late) stops filtering at once.
  const filter = useMemo(() => withOfferedTags(settings.filter, tags), [settings.filter, tags]);
  const shown = useMemo(() => filteredRows(rows, filter), [rows, filter]);

  return (
    <>
      <PlayerFilters
        tags={tags}
        filter={filter}
        onChange={(filter) => {
          setSettings((s) => ({ ...s, filter }));
          writeRosterFilter(localStorage, saveId, filter);
        }}
      />
      <TacticPicker tactics={tactic.tactics} value={tactic.tacticId} onChange={tactic.setTacticId} error={tactic.error} />
      {!hasPlayers ? (
        <p className="muted">
          No players in this save yet. <Link to="/import">Import an export</Link> to add them.
        </p>
      ) : (
        <DataTable
          tableId="roster"
          rows={shown}
          columns={columns}
          rowKey={ROSTER_KEY}
          searchOf={ROSTER_SEARCH}
          controlled={{
            sorting: settings.sorting,
            onSortingChange: (sorting) => {
              setSettings((s) => ({ ...s, sorting }));
              writeRosterSorting(localStorage, saveId, sorting);
            },
            search,
            onSearchChange: (text) => {
              setSearch(text);
              writeRosterSearch(saveId, text);
            },
          }}
          emptyText="No players match the filters."
        />
      )}
    </>
  );
}
