import Papa from 'papaparse';
import type { Attrs } from '../calc/attrs';
import {
  parseAttr,
  parseExpires,
  parseHeight,
  parsePlayingTime,
  parsePositions,
  parseSalary,
  parseTransferValue,
  parseUsDate,
  positionGroupOf,
} from './fields';
import { ATTR_HEADERS } from './headers';
import type { ExportKind, ImportedPlayer, ParseResult, SkippedRow } from './types';

// Reads one FM View Exporter CSV (docs/FM27-DESIGN.md section 4, steps 3 to 5). The kind comes
// from the headers. Every column the app imports must be in the file, because the owner chooses
// the columns in the game's view; a missing one stops the import so the view can be fixed and
// the file exported again (owner decision, 2026-12-02). A bad row is skipped with its row
// number and reason while the other rows continue. Columns the app does not capture are ignored
// (BUSINESS-RULES section 2).

const NAME_HEADER: Record<ExportKind, string> = { squad: 'Player', shortlist: 'Name' };

// Limits far above a real export (a squad is about 100 rows, a shortlist a few hundred), so a
// wrong or damaged file is refused instead of freezing the page.
export const MAX_FILE_CHARS = 5_000_000;
export const MAX_ROWS = 10_000;
const MAX_TEXT = 100;

/** The text without the byte-order mark the exporter writes at the start. */
export function withoutBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Cell text for a message, shortened so a huge cell cannot flood the page. */
function shown(text: string): string {
  return text.length > 40 ? `${text.slice(0, 40)}…` : text;
}

/** Row numbers for a message, at most five. */
function rowList(rows: readonly number[]): string {
  return rows.length > 5 ? `${rows.slice(0, 5).join(', ')} and ${rows.length - 5} more` : rows.join(', ');
}

// The name column tells the kinds apart; any other missing column is then reported by name.
function detectKind(headers: readonly string[]): ExportKind | null {
  if (headers.includes('Player')) return 'squad';
  if (headers.includes('Name')) return 'shortlist';
  return null;
}

// The profile columns the app imports. The shortlist view cannot show Personality, so a
// shortlist never has it (owner, 2026-12-02).
const PROFILE_HEADERS: Record<ExportKind, readonly string[]> = {
  squad: ['DOB', 'Height', 'Age', 'Personality', 'Playing Time', 'Salary', 'Expires', 'Transfer Value'],
  shortlist: ['DOB', 'Height', 'Age', 'Playing Time', 'Salary', 'Expires', 'Transfer Value'],
};

function requiredHeaders(kind: ExportKind): string[] {
  return [
    'Unique ID',
    NAME_HEADER[kind],
    'Position',
    'Best Pos',
    ...PROFILE_HEADERS[kind],
    ...ATTR_HEADERS.map(([header]) => header),
  ];
}

/** The player in one row, or every problem that stops it being imported. */
function convertRow(kind: ExportKind, column: ReadonlyMap<string, number>, row: readonly string[]): ImportedPlayer | string[] {
  // A column the export does not have reads as undefined; a blank cell reads as ''.
  const cell = (header: string): string | undefined => {
    const i = column.get(header);
    return i === undefined ? undefined : row[i]!.trim();
  };
  const problems: string[] = [];
  const nameHeader = NAME_HEADER[kind];

  const uniqueId = cell('Unique ID') ?? '';
  if (uniqueId === '') problems.push('Unique ID is blank');
  // The game's ids are numbers. The id is also the Firestore document id, so nothing else is
  // accepted: no "/", ".", "..", "__x__" or overlong ids reach a write.
  else if (!/^\d{1,20}$/.test(uniqueId)) problems.push(`Unique ID "${shown(uniqueId)}" is not a number`);
  /** A required or free-text cell: blank and overlong text are problems. */
  function text(header: string, required: boolean): string | undefined {
    const value = cell(header);
    if (value === undefined || value === '') {
      if (required) problems.push(`${header} is blank`);
      return undefined;
    }
    if (value.length > MAX_TEXT) {
      problems.push(`${header} is longer than ${MAX_TEXT} characters`);
      return undefined;
    }
    return value;
  }
  const name = text(nameHeader, true) ?? '';
  const positions = text('Position', true) ?? '';
  const positionList = positions === '' ? null : parsePositions(positions);
  if (positions !== '' && positionList === null) problems.push(`Position "${shown(positions)}" is not a list of positions`);
  const bestPos = text('Best Pos', true) ?? '';

  const optional: Partial<ImportedPlayer> = {};
  /** Reads an optional column: absent when the export lacks it or the cell is blank. */
  function read<T>(header: string, parse: (text: string) => T | null, wrong: string, blank?: T): T | undefined {
    const text = cell(header);
    if (text === undefined) return undefined;
    if (text === '') return blank;
    const value = parse(text);
    if (value === null) {
      problems.push(`${header} "${shown(text)}" ${wrong}`);
      return undefined;
    }
    return value;
  }

  const dateOfBirth = read('DOB', parseUsDate, 'is not a month/day/year date');
  if (dateOfBirth !== undefined) optional.dateOfBirth = dateOfBirth;
  const heightInches = read('Height', parseHeight, 'is not feet and inches');
  if (heightInches !== undefined) optional.heightInches = heightInches;
  const age = read('Age', (t) => (/^\d{1,2}$/.test(t) ? Number(t) : null), 'is not a whole number from 0 to 99');
  if (age !== undefined) optional.age = age;
  // Only the squad view can show Personality.
  const personality = kind === 'squad' ? text('Personality', false) : undefined;
  if (personality !== undefined) optional.personality = personality;
  const playingTime = text('Playing Time', false);
  if (playingTime !== undefined) Object.assign(optional, parsePlayingTime(playingTime));
  const salary = read('Salary', parseSalary, 'is not a yearly amount, a range or N/A');
  if (salary !== undefined) optional.salary = salary;
  // A blank Expires means the same as N/A (owner decision, 2026-12-02).
  const contractExpires = read('Expires', parseExpires, 'is not a month/day/year date or N/A', 'none');
  if (contractExpires !== undefined) optional.contractExpires = contractExpires;
  const transferValue = read('Transfer Value', parseTransferValue, 'is not an amount, a range or Not for Sale');
  if (transferValue !== undefined) optional.transferValue = transferValue;

  const attrs: Partial<Attrs> = {};
  for (const [header, key] of ATTR_HEADERS) {
    const text = cell(header) ?? '';
    const value = parseAttr(text);
    if (value === null) problems.push(`${header} "${shown(text)}" is not a value from 1 to 20, a range or -`);
    else attrs[key] = value;
  }

  if (problems.length > 0 || positionList === null) return problems;
  return {
    uniqueId,
    name,
    ...optional,
    positions,
    positionList,
    isGoalkeeper: positionList.includes('GK'),
    bestPos,
    // An unknown Best Pos still imports, with no group (owner decision, 2026-12-02).
    positionGroup: positionGroupOf(bestPos),
    attrs: attrs as Attrs,
  };
}

/** Parses an export's text into players and skipped rows, or says why the file cannot be imported. */
export function parseExport(text: string): ParseResult {
  if (text.length > MAX_FILE_CHARS) return { ok: false, error: 'The file is too large to be an export (over 5 MB).' };
  // Exports are comma-separated, so the delimiter is not guessed. Blank lines are kept here and
  // skipped below, so each row's index gives its row number.
  const { data, errors } = Papa.parse<string[]>(withoutBom(text), { delimiter: ',', skipEmptyLines: false });
  // An unclosed quote swallows every row after it, so the file is refused rather than half read.
  const quote = errors.find((e) => e.type === 'Quotes');
  if (quote) {
    const where = quote.row === undefined ? '' : ` on row ${quote.row + 1}`;
    return { ok: false, error: `The file has a quote that is never closed${where}, so it cannot be read.` };
  }
  const [headerRow, ...rows] = data;
  if (rows.filter((cells) => !(cells.length === 1 && cells[0]!.trim() === '')).length > MAX_ROWS) return { ok: false, error: `The file has more than ${MAX_ROWS} rows, too many for an export.` };
  const headers = (headerRow ?? []).map((h) => h.trim());
  const kind = detectKind(headers);
  if (kind === null) {
    return {
      ok: false,
      error: 'This is not a squad or shortlist export from FM View Exporter: it has neither a Player nor a Name column.',
    };
  }
  const missing = requiredHeaders(kind).filter((h) => !headers.includes(h));
  if (missing.length > 0) {
    return {
      ok: false,
      error: `The file is missing these columns: ${missing.join(', ')}. Add them to the view in the game and export the file again.`,
    };
  }

  const column = new Map<string, number>();
  headers.forEach((h, i) => {
    if (!column.has(h)) column.set(h, i);
  });

  const idColumn = column.get('Unique ID')!;
  const fullRows: { row: number; cells: string[] }[] = [];
  const skipped: SkippedRow[] = [];
  rows.forEach((cells, i) => {
    const row = i + 2;
    if (cells.length === 1 && cells[0]!.trim() === '') return;
    if (cells.length !== headers.length) skipped.push({ row, reason: `has ${cells.length} columns; the header has ${headers.length}` });
    else fullRows.push({ row, cells });
  });

  // The same Unique ID on two rows cannot be told apart, so every such row is skipped, whether
  // or not its other values are valid (owner decision, 2026-12-02). A row with the wrong number
  // of columns is not counted: which cell holds its id cannot be trusted.
  const rowsById = new Map<string, number[]>();
  for (const { row, cells } of fullRows) {
    const id = cells[idColumn]!.trim();
    if (id === '') continue;
    const seen = rowsById.get(id);
    if (seen) seen.push(row);
    else rowsById.set(id, [row]);
  }

  const players: ImportedPlayer[] = [];
  for (const { row, cells } of fullRows) {
    const id = cells[idColumn]!.trim();
    const seen = rowsById.get(id);
    if (seen && seen.length > 1) {
      skipped.push({ row, reason: `Unique ID ${shown(id)} is on more than one row (${rowList(seen)})` });
      continue;
    }
    const result = convertRow(kind, column, cells);
    if (Array.isArray(result)) skipped.push({ row, reason: result.join('; ') });
    else players.push(result);
  }

  if (players.length === 0 && skipped.length === 0) return { ok: false, error: 'The file has no players.' };
  skipped.sort((a, b) => a.row - b.row);
  return { ok: true, kind, players, skipped };
}
