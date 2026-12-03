import type { PlayerStatus, TagWithId } from '../data/types';

// The status and tag filters above player tables (docs/BUSINESS-RULES.md section 5).

export interface PlayerFilter {
  statuses: ReadonlySet<PlayerStatus>;
  tagIds: ReadonlySet<string>;
}

export const STATUS_LABELS: Record<PlayerStatus, string> = {
  roster: 'Roster',
  released: 'Released',
  scouted: 'Scouted',
  scoutedCuts: 'Scouted Cuts',
};

/** Tags offered for filtering: archived tags are not (BUSINESS-RULES section 5). */
export function offeredTags(tags: readonly TagWithId[]): TagWithId[] {
  return tags.filter((t) => !t.isArchived);
}

/** Statuses start on Roster and Scouted; tags on the default tags, or none if no tag is a default. */
export function initialFilter(tags: readonly TagWithId[]): PlayerFilter {
  return {
    statuses: new Set<PlayerStatus>(['roster', 'scouted']),
    tagIds: new Set(offeredTags(tags).filter((t) => t.isDefault).map((t) => t.id)),
  };
}

/** True for a player with a chosen status and, when any tag is chosen, at least one chosen tag. No tags chosen means any tag. */
export function matchesFilter(player: { status: PlayerStatus; tagIds: readonly string[] }, filter: PlayerFilter): boolean {
  return filter.statuses.has(player.status) && (filter.tagIds.size === 0 || player.tagIds.some((t) => filter.tagIds.has(t)));
}

export function filterPlayers<P extends { status: PlayerStatus; tagIds: readonly string[] }>(
  players: readonly P[],
  filter: PlayerFilter,
): P[] {
  return players.filter((p) => matchesFilter(p, filter));
}
