import type { Timestamp } from 'firebase/firestore';
import type { Attr, AttrKey } from '../calc/attrs';

// Types for the stored documents (docs/FM27-DESIGN.md section 2). Attr itself lives in calc,
// which uses it without Firebase; it is re-exported here so data code has one place to look.
export type { Attr, AttrKey };

export type Money = { lo: number; hi: number }; // whole dollars; an exact amount has lo === hi

export interface Save {
  name: string;
  createdAt: Timestamp;
  lastImportAt?: Timestamp;
  lastGameDate?: string; // ISO yyyy-mm-dd
}

/** A save together with its generated document id. */
export interface SaveWithId extends Save {
  id: string;
}

export const PLAYER_STATUSES = ['roster', 'released', 'scouted', 'scoutedCuts'] as const;
export type PlayerStatus = (typeof PLAYER_STATUSES)[number];

export interface Player {
  uniqueId: string; // also the document id
  name: string;
  dateOfBirth?: string; // ISO
  heightInches?: number;
  status: PlayerStatus;
  tagIds: string[];
  positions: string;
  positionList: string[];
  isGoalkeeper: boolean;
  bestPos: string;
  positionGroup: string;
  positionGroupSetByOwner: boolean;
  updatedAt: Timestamp;

  gameDate: string; // ISO
  source: 'squad' | 'shortlist';
  age?: number;
  personality?: string;
  playingTime?: string;
  onLoan?: boolean;
  salary?: Money | 'none';
  contractExpires?: string | 'none';
  transferValue?: Money;
  attrs: Record<AttrKey, Attr>;
  importId: string;
}

/** A player as the app writes it. updatedAt is set by the server. */
export type PlayerInput = Omit<Player, 'updatedAt'>;

export interface AttributeHistory {
  byDate: Record<string, Record<AttrKey, Attr>>; // key: in-game date, ISO
}

export interface Tag {
  name: string;
  isDefault: boolean;
  isArchived: boolean;
  order: number;
}

export interface ImportRecord {
  at: Timestamp;
  gameDate: string;
  fileName: string;
  kind: 'squad' | 'shortlist';
  added: number;
  updated: number;
  unchanged: number;
  skipped: { row: number; reason: string }[];
}
