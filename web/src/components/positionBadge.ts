import { comboColour, comboTitle, playerComboCode } from '../calc/positionColours';
import type { Player } from '../data/types';
import { groupCode } from './playerNames';

// What a player's position pill and board tile show: the combo colour and label from the game's
// positions or the owner's override (docs/UI-DESIGN.md, position colours), or, when Best Pos has
// no colour category, the position group's colour and code as before.

export interface PositionBadge {
  label: string;
  title: string;
  background: string;
  color: string;
}

const DARK = '#0f172a';

// The fallback, one colour family per area of the pitch (FM27-DESIGN section 6).
const GROUP_FALLBACK: Record<string, string> = {
  GK: '#f59e0b',
  CB: '#60a5fa',
  FB: '#60a5fa',
  WB: '#60a5fa',
  DM: '#4ade80',
  CM: '#4ade80',
  OM: '#4ade80',
  AM: '#c084fc',
  W: '#c084fc',
  ST: '#f87171',
};

export type BadgePlayer = Pick<Player, 'bestPos' | 'positionList' | 'positionGroup' | 'colourCombo'>;

/** The badge for a player, or null when there is no combo and no position group. */
export function positionBadge(player: BadgePlayer): PositionBadge | null {
  const combo = playerComboCode(player);
  const colour = combo === null ? null : comboColour(combo);
  if (combo !== null && colour !== null) {
    return { label: combo, title: comboTitle(combo), background: colour.background, color: colour.color };
  }
  const code = groupCode(player.positionGroup);
  const background = code === null ? undefined : GROUP_FALLBACK[code];
  if (code === null || background === undefined) return null;
  return { label: code, title: player.positionGroup ?? code, background, color: DARK };
}
