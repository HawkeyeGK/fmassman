import type { Attrs } from '../calc/attrs';

// What the parser makes of one export row (docs/FM27-DESIGN.md section 4). It holds only what the
// file says; status, tags and whether the owner set the position group are decided when the
// import is saved. No Firebase or React here.

export type ExportKind = 'squad' | 'shortlist';

/** Whole dollars; an exact amount has lo === hi. The same shape as the stored Money. */
export type Money = { lo: number; hi: number };

export interface ImportedPlayer {
  uniqueId: string;
  name: string;
  dateOfBirth?: string; // ISO; absent when the cell is blank
  heightInches?: number;
  age?: number;
  personality?: string; // squad export only: the shortlist view cannot show it
  playingTime?: string; // absent when the export shows "-"
  onLoan?: boolean; // Playing Time is "Out On Loan"; absent with playingTime
  salary?: Money | 'none'; // 'none' = N/A, no professional contract
  contractExpires?: string | 'none'; // ISO; 'none' for N/A or blank
  transferValue?: Money | 'notForSale';
  positions: string;
  positionList: string[];
  isGoalkeeper: boolean;
  bestPos: string;
  /** The group Best Pos maps to (section 6); null when Best Pos is not in the mapping. */
  positionGroup: string | null;
  attrs: Attrs;
}

export interface SkippedRow {
  /** The row number, counting the header as 1 (the line in the file unless a cell holds a line break). */
  row: number;
  reason: string;
}

export type ParseResult =
  | { ok: true; kind: ExportKind; players: ImportedPlayer[]; skipped: SkippedRow[] }
  | { ok: false; error: string };

