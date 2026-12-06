import type { Role } from '../../calc/roleFit';
import { plusMinus } from '../../calc/score';
import type { CardView, Player, TagWithId } from '../../data/types';
import { expiresSoon, moneyText, rosterRow, usDate, type BestRole } from '../roster/rosterRows';

// What a board card shows (docs/FM27-DESIGN.md section 12; owner decisions, 2026-12-04). Each
// board picks one of three views. Every card also shows chips: derived ones first (worked out
// from the player's data, never stored), then the player's own unarchived tags in tag order.

export const CARD_WIDTH = 200;

export const VIEW_LABELS: Record<CardView, string> = {
  roles: 'Roles',
  contract: 'Contract and playing time',
  registration: 'Registration',
};

export interface CardLine {
  label: string;
  text: string;
  /** A muted "±n" after the text; empty when exact. */
  pm?: string;
  /** Shown in the warning colour, as a contract expiring within a year is elsewhere. */
  warn?: boolean;
  /** A short badge after the text, such as Loan. */
  badge?: string;
  /** A best role from all roles, because none of the chosen tactic's roles applies, or there is no tactic; shown muted as on the Roster. */
  fallback?: boolean;
  /** Hover text for the line. */
  title?: string;
}

export interface CardChip {
  text: string;
  kind: 'derived' | 'tag';
  title?: string;
}

export interface CardContent {
  lines: CardLine[];
  chips: CardChip[];
}

/** Lines per view, so every card in a view is the same height and Fit and box selection are exact. */
const LINE_COUNT: Record<CardView, number> = { roles: 2, contract: 3, registration: 2 };

/** The card's height in board pixels: colour strip, name row, the view's lines and one row of chips. */
export function cardHeight(view: CardView): number {
  return 6 + 6 + 20 + LINE_COUNT[view] * 18 + 24 + 6;
}

function scoreLine(label: string, best: BestRole | null): CardLine {
  if (!best) return { label, text: '–' };
  const pm = plusMinus(best.score);
  return {
    label: best.name,
    text: best.score.value.toFixed(1),
    pm: pm > 0 ? `±${pm}` : '',
    fallback: !best.preferred,
    title: best.preferred
      ? `${label}: ${best.name}`
      : `${label}: no tactic role applies, so this is the best of all roles.`,
  };
}

/** The derived chips: No contract, and a contract expiring within a year of the save's latest in-game date. */
export function derivedChips(player: Player, lastGameDate: string | undefined): CardChip[] {
  if (player.contractExpires === 'none') return [{ text: 'No contract', kind: 'derived' }];
  if (expiresSoon(player.contractExpires, lastGameDate ?? player.gameDate)) {
    return [{ text: 'Expiring', kind: 'derived', title: 'Contract expires within a year' }];
  }
  return [];
}

/** The player's tags in display order, leaving out archived tags and ids with no tag. */
export function tagChips(player: Player, tags: readonly TagWithId[]): CardChip[] {
  return tags.filter((t) => !t.isArchived && player.tagIds.includes(t.id)).map((t) => ({ text: t.name, kind: 'tag' }));
}

export function cardContent(
  player: Player,
  view: CardView,
  tags: readonly TagWithId[],
  roles: readonly Role[] | null,
  preferredIds: ReadonlySet<string>,
  lastGameDate: string | undefined,
): CardContent {
  const chips = [...derivedChips(player, lastGameDate), ...tagChips(player, tags)];
  if (view === 'roles') {
    const row = rosterRow(player, roles, preferredIds, lastGameDate);
    return { lines: [scoreLine('Best in', row.bestIn), scoreLine('Best out', row.bestOut)], chips };
  }
  if (view === 'contract') {
    const expires = player.contractExpires;
    return {
      lines: [
        { label: 'Salary', text: moneyText(player.salary) || '–' },
        {
          label: 'Expires',
          text: expires === undefined ? '–' : expires === 'none' ? 'N/A' : usDate(expires),
          warn: expiresSoon(expires, lastGameDate ?? player.gameDate),
        },
        { label: 'Playing time', text: player.playingTime ?? '–', badge: player.onLoan ? 'Loan' : undefined },
      ],
      chips,
    };
  }
  return {
    lines: [
      { label: 'Age', text: player.age === undefined ? '–' : String(player.age) },
      { label: 'Positions', text: player.positions || '–', title: player.positions },
    ],
    chips,
  };
}
