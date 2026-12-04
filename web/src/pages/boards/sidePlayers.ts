import { compareNames, sortName } from '../../components/playerNames';
import { matchesSearch } from '../../components/search';
import type { Player, PlayerStatus } from '../../data/types';

// The list beside a board: the Roster and Scouted players not yet on it, with the tag filter and
// name search (docs/FM27-DESIGN.md section 12). Released and Scouted Cuts players are never
// offered (BUSINESS-RULES section 7).

/** The drag type a side-list player carries onto the board. */
export const PLAYER_DRAG_TYPE = 'application/x-fmassman-player';

export const SIDE_STATUSES: readonly PlayerStatus[] = ['roster', 'scouted'];

export interface SideFilter {
  /** Which of Roster and Scouted to show. */
  statuses: ReadonlySet<PlayerStatus>;
  /** No tags chosen means any tag. */
  tagIds: ReadonlySet<string>;
  search: string;
}

/** Players that can be added to the board, sorted by last name. */
export function sidePlayers(players: Iterable<Player>, onBoard: Readonly<Record<string, unknown>>, filter: SideFilter): Player[] {
  return [...players]
    .filter(
      (p) =>
        SIDE_STATUSES.includes(p.status) &&
        filter.statuses.has(p.status) &&
        !(p.uniqueId in onBoard) &&
        (filter.tagIds.size === 0 || p.tagIds.some((t) => filter.tagIds.has(t))) &&
        matchesSearch(p.name, filter.search),
    )
    .map((p) => ({ p, key: sortName(p.name) }))
    .sort((a, b) => compareNames(a.key, b.key))
    .map(({ p }) => p);
}
