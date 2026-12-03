import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { useEffect, useMemo, useState } from 'react';
import { readHiddenColumns, writeHiddenColumns } from './columnPrefs';
import { matchesSearch } from './search';
import styles from './DataTable.module.css';

// A sortable table with name search and a column chooser (docs/FM27-DESIGN.md sections 7 and
// 7.1), built on TanStack Table, which handles the logic; the markup and CSS are ours. The first
// column stays pinned on the left and cannot be hidden.

declare module '@tanstack/react-table' {
  interface ColumnMeta<TData, TValue> {
    /** Right-aligned with tabular figures. */
    numeric?: boolean;
  }
}

export function DataTable<T>({
  tableId,
  rows,
  columns,
  rowKey,
  searchOf,
  initialSorting,
  emptyText,
}: {
  tableId: string;
  rows: readonly T[];
  // TanStack's column type varies by value type, so the list is typed loosely.
  columns: ColumnDef<T, any>[];
  rowKey: (row: T) => string;
  /** The text name search matches, ignoring accents and capitals. */
  searchOf: (row: T) => string;
  initialSorting: SortingState;
  emptyText: string;
}) {
  const columnIds = useMemo(() => columns.map((c) => c.id!), [columns]);
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [search, setSearch] = useState('');
  const [visibility, setVisibility] = useState<VisibilityState>(() =>
    Object.fromEntries(readHiddenColumns(localStorage, tableId, columnIds).map((id) => [id, false])),
  );

  const table = useReactTable({
    data: rows as T[],
    columns,
    state: { sorting, globalFilter: search, columnVisibility: visibility },
    onSortingChange: setSorting,
    onGlobalFilterChange: setSearch,
    onColumnVisibilityChange: setVisibility,
    globalFilterFn: (row, _columnId, value: string) => matchesSearch(searchOf(row.original), value),
    getRowId: rowKey,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableSortingRemoval: false,
  });

  // The choice is remembered after it is shown, so a storage failure never breaks the page.
  useEffect(() => {
    writeHiddenColumns(localStorage, tableId, Object.keys(visibility).filter((id) => visibility[id] === false));
  }, [tableId, visibility]);

  const shown = table.getRowModel().rows;
  const hideable = table.getAllLeafColumns().slice(1);

  return (
    <div>
      <div className={styles.tools}>
        <input
          type="search"
          className={styles.search}
          placeholder="Search names"
          aria-label="Search names"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <details className={styles.chooser}>
          <summary className="pill">Columns</summary>
          <div className={styles.chooserList}>
            {hideable.map((c) => (
              <label key={c.id}>
                <input type="checkbox" checked={c.getIsVisible()} onChange={c.getToggleVisibilityHandler()} />
                {typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id}
              </label>
            ))}
          </div>
        </details>
        <span className="muted">
          {shown.length} of {rows.length}
        </span>
      </div>

      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            {table.getHeaderGroups().map((g) => (
              <tr key={g.id}>
                {g.headers.map((h, i) => {
                  const sorted = h.column.getIsSorted();
                  return (
                    <th
                      key={h.id}
                      scope="col"
                      className={`${i === 0 ? styles.pinned : ''} ${h.column.columnDef.meta?.numeric ? styles.numeric : ''}`}
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    >
                      <button type="button" className={styles.sort} onClick={h.column.getToggleSortingHandler()}>
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        <span className={styles.arrow} aria-hidden="true">
                          {sorted === 'asc' ? '▲' : sorted === 'desc' ? '▼' : ''}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                {r.getVisibleCells().map((cell, i) => (
                  <td
                    key={cell.id}
                    className={`${i === 0 ? styles.pinned : ''} ${cell.column.columnDef.meta?.numeric ? styles.numeric : ''}`}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="muted">{emptyText}</p>}
      </div>
    </div>
  );
}
