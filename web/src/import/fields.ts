import { UNKNOWN, type Attr } from '../calc/attrs';
import type { Money } from './types';

// Converting single export values (docs/FM27-DESIGN.md section 4, BUSINESS-RULES section 2).
// Imports assume the game's US English display settings. Each function returns null when the
// text is not in the expected form, so the row can be skipped with a reason.

/** `7` → 7, `13-18` → {lo: 13, hi: 18}, `-` → unknown (1-20). */
export function parseAttr(text: string): Attr | null {
  if (text === '-') return { ...(UNKNOWN as { lo: number; hi: number }) };
  const exact = /^(\d+)$/.exec(text);
  if (exact) {
    const v = Number(exact[1]);
    return v >= 1 && v <= 20 ? v : null;
  }
  const range = /^(\d+)-(\d+)$/.exec(text);
  if (!range) return null;
  const lo = Number(range[1]);
  const hi = Number(range[2]);
  return lo >= 1 && hi <= 20 && lo <= hi ? { lo, hi } : null;
}

// At most four digits before the point keeps every amount far inside safe integers.
const AMOUNT = String.raw`\$(\d{1,4}(?:\.\d{1,3})?)([KM]?)`;
const MONEY = new RegExp(`^${AMOUNT}(?: - ${AMOUNT})?$`);

function dollars(number: string, unit: string): number {
  const scale = unit === 'M' ? 1_000_000 : unit === 'K' ? 1_000 : 1;
  return Math.round(Number(number) * scale);
}

function parseMoney(text: string): Money | null {
  const m = MONEY.exec(text);
  if (!m) return null;
  const lo = dollars(m[1]!, m[2]!);
  const hi = m[3] === undefined ? lo : dollars(m[3], m[4]!);
  return lo <= hi ? { lo, hi } : null;
}

/** `$23.5K p/a`, `$43K - $52.5K p/a`; `N/A` means no professional contract. */
export function parseSalary(text: string): Money | 'none' | null {
  if (text === 'N/A') return 'none';
  if (!text.endsWith(' p/a')) return null;
  return parseMoney(text.slice(0, -' p/a'.length));
}

/** `$0`, `$1.2M`, `$2.5K - $26K`; `Not for Sale` is stored as such (owner decision, 2026-12-02). */
export function parseTransferValue(text: string): Money | 'notForSale' | null {
  if (text === 'Not for Sale') return 'notForSale';
  return parseMoney(text);
}

/** US month/day/year to ISO yyyy-mm-dd, without going through a time zone. */
export function parseUsDate(text: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const month = Number(m[1]);
  const day = Number(m[2]);
  const year = Number(m[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return `${m[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** A date, or 'none' for N/A or a blank cell, which mean the same (owner decision, 2026-12-02). */
export function parseExpires(text: string): string | 'none' | null {
  if (text === 'N/A' || text === '') return 'none';
  return parseUsDate(text);
}

/** `5'10"` → 70 inches. */
export function parseHeight(text: string): number | null {
  const m = /^(\d)'(\d{1,2})"$/.exec(text);
  if (!m) return null;
  const inches = Number(m[2]);
  return inches < 12 ? Number(m[1]) * 12 + inches : null;
}

/** The playing time text and whether the player is out on loan; both absent for `-`. */
export function parsePlayingTime(text: string): { playingTime?: string; onLoan?: boolean } {
  if (text === '-') return {};
  // Only "Out On Loan" marks a loan; the Inf column's "Loa" does not (owner decision, 2026-12-02).
  return { playingTime: text, onLoan: text === 'Out On Loan' };
}

const POSITION_PART = /^([A-Z]+(?:\/[A-Z]+)*)(?: \(([RLC]+)\))?$/;

/** `M (R), AM (RL), ST (C)` → ["M (R)", "AM (R)", "AM (L)", "ST (C)"]; `D/WB (L)` → ["D (L)", "WB (L)"]. */
export function parsePositions(text: string): string[] | null {
  const list: string[] = [];
  for (const part of text.split(', ')) {
    const m = POSITION_PART.exec(part);
    if (!m) return null;
    for (const role of m[1]!.split('/')) {
      const sides = m[2] === undefined ? [null] : [...m[2]];
      for (const side of sides) {
        const position = side === null ? role : `${role} (${side})`;
        if (!list.includes(position)) list.push(position);
      }
    }
  }
  return list;
}

// Best Pos to position group (docs/FM27-DESIGN.md section 6, BUSINESS-RULES section 6).
const GROUPS: Record<string, string> = {
  GK: 'Goalkeeper',
  'D (C)': 'Center Back',
  'D (L)': 'Full Back',
  'D (R)': 'Full Back',
  'WB (L)': 'Wing Back',
  'WB (R)': 'Wing Back',
  DM: 'Defensive Midfield',
  'M (C)': 'Central Midfield',
  'M (L)': 'Outside Midfield',
  'M (R)': 'Outside Midfield',
  'AM (C)': 'Attacking Midfield',
  'AM (L)': 'Wing',
  'AM (R)': 'Wing',
  'ST (C)': 'Striker',
};

/** The position group for a Best Pos, or null when it is not in the mapping. */
export function positionGroupOf(bestPos: string): string | null {
  return GROUPS[bestPos] ?? null;
}
