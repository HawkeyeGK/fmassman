import {
  createTable,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  type ColumnDef,
  type Row,
  type SortingState,
} from '@tanstack/react-table';
import { matchesSearch } from './search';

// The rules that decide which rows a table shows and in what order. DataTable draws with them, and
// orderedRows works out the same order without drawing, so there is one copy of each rule.

export interface RowRules<T> {
  rows: readonly T[];
  // TanStack's column type varies by value type, so the list is typed loosely.
  columns: ColumnDef<T, any>[];
  rowKey: (row: T) => string;
  /** The text name search matches, ignoring accents and capitals. */
  searchOf: (row: T) => string;
  /** The key of a row the search never leaves out. */
  keepKey?: string;
}

/** The TanStack options for the rules. */
export function rowOptions<T>({ rows, columns, rowKey, searchOf, keepKey }: RowRules<T>) {
  return {
    data: rows as T[],
    columns,
    globalFilterFn: (row: Row<T>, _columnId: string, value: string) =>
      row.id === keepKey || matchesSearch(searchOf(row.original), value),
    getRowId: (row: T) => rowKey(row),
    getCoreRowModel: getCoreRowModel<T>(),
    getFilteredRowModel: getFilteredRowModel<T>(),
    getSortedRowModel: getSortedRowModel<T>(),
    enableSortingRemoval: false,
  };
}

/** The rows a DataTable with these rules shows for the sort and search, in its order. */
export function orderedRows<T>(rules: RowRules<T>, sorting: SortingState, search: string): T[] {
  const table = createTable<T>({ ...rowOptions(rules), state: {}, onStateChange: () => {}, renderFallbackValue: null });
  table.setOptions((options) => ({ ...options, state: { ...table.initialState, sorting, globalFilter: search } }));
  return table.getRowModel().rows.map((r) => r.original);
}
