import type { Timestamp } from 'firebase/firestore';
import type { Attr, AttrKey } from '../calc/attrs';
import type { Phase } from '../calc/roleFit';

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
  positionGroup: string | null; // null for a Best Pos not in BUSINESS-RULES section 6
  positionGroupSetByOwner: boolean;
  colourCombo?: string | null; // the owner's colour override, one of the 17 combo codes; absent or null means automatic
  leftFoot?: number | null; // the owner's rating of the left foot, 1 (Very Weak) to 6 (Very Strong); absent or null means not set
  rightFoot?: number | null; // as leftFoot, for the right foot
  updatedAt: Timestamp;

  gameDate: string; // ISO
  source: 'squad' | 'shortlist';
  age?: number;
  personality?: string;
  playingTime?: string;
  onLoan?: boolean;
  salary?: Money | 'none';
  contractExpires?: string | 'none';
  transferValue?: Money | 'notForSale'; // "Not for Sale" in the export (owner decision, 2026-12-02)
  attrs: Record<AttrKey, Attr>;
  importId: string;
}

/** A player as the app writes it. updatedAt is set by the server. */
export type PlayerInput = Omit<Player, 'updatedAt'>;

export interface AttributeHistory {
  byDate: Record<string, Record<AttrKey, Attr>>; // key: in-game date, ISO
}

/** The tag palette, stored by name; web/src/styles.css holds the colour of each. */
export const TAG_COLORS = ['teal', 'blue', 'pink', 'orange', 'lime', 'tan', 'white', 'slate'] as const;
export type TagColor = (typeof TAG_COLORS)[number];

export interface Tag {
  name: string;
  isDefault: boolean;
  isArchived: boolean;
  order: number;
  color?: TagColor; // absent shows as teal
}

/** A tag together with its generated document id. */
export interface TagWithId extends Tag {
  id: string;
}

export const CARD_VIEWS = ['roles', 'contract', 'registration'] as const;
export type CardView = (typeof CARD_VIEWS)[number];

export interface BoardPoint {
  x: number;
  y: number;
}

export interface BoardHeading extends BoardPoint {
  id: string;
  text: string;
}

/** saves/{saveId}/boards/{boardId}: one squad board (docs/FM27-DESIGN.md section 12). */
export interface Board {
  name: string;
  order: number; // tab order
  cardView?: CardView; // earlier boards only: the view chosen for the earlier card sizes, removed when the board is converted
  cardLayout?: number; // 2 once the card positions are saved for the fixed card size; absent on earlier boards
  tacticId?: string; // the tactic whose roles the cards show; absent means No tactic
  snap: boolean;
  cards: Record<string, BoardPoint>; // key: player uniqueId
  headings: BoardHeading[];
  updatedAt: Timestamp;
}

/** One role as stored in config/roles. Weights are whole numbers from 1 to 10 (BUSINESS-RULES section 4). */
export interface StoredRole {
  id: string;
  name: string;
  category: string;
  phase: Phase;
  weights: Partial<Record<AttrKey, number>>;
}

/** One tactic in config/tactics: a name and the roles it prefers in each phase (BUSINESS-RULES section 4). */
export interface Tactic {
  id: string;
  name: string;
  inRoles: string[]; // ids of In possession roles
  outRoles: string[]; // ids of Out of possession roles
}

/** config/tactics: every tactic in one document, shared by every save. */
export interface TacticsConfig {
  tactics: Tactic[];
  updatedAt: Timestamp;
}

/** config/roles: every role in one document, shared by every save. */
export interface RolesConfig {
  roles: StoredRole[];
  updatedAt: Timestamp;
}

export interface ImportRecord {
  at: Timestamp;
  gameDate: string;
  fileName: string;
  kind: 'squad' | 'shortlist';
  added: number;
  updated: number;
  unchanged: number;
  older: number; // dated before the players' stored data: history and tags only (owner decision, 2026-12-03)
  skipped: { row: number; reason: string }[];
}
