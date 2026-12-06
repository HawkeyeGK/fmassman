import {
  flexRender,
  functionalUpdate,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { useEffect, useMemo, useState } from 'react';
import { readHiddenColumns, writeHiddenColumns } from './columnPrefs';
import { headerClasses } from './headerClasses';
import { rowOptions } from './tableModel';
import styles from './DataTable.module.css';

// A sortable table with name search and an optional column chooser (docs/FM27-DESIGN.md sections
// 7 and 7.1), built on TanStack Table, which handles the logic; the markup and CSS are ours. The
// first column stays pinned on the left and cannot be hidden. Heatmap columns are drawn as one
// solid block.

declare module '@tanstack/react-table' {
  interface ColumnMeta<TData, TValue> {
    /** Right-aligned with tabular figures. */
    numeric?: boolean;
    /** The cells are ScoreCells, which end in a "±" slot; the heading stops before it. */
    plusMinus?: boolean;
    /** A heatmap column: cells of one size, no gaps, painted with this colour (FM27-DESIGN section 7.1). */
    heat?: (row: TData) => string | undefined;
  }
}

export function DataTable<T>({
  tableId,
  rows,
  columns,
  rowKey,
  searchOf,
  initialSorting = [],
  emptyText,
  columnChooser = true,
  toolbar = true,
  controlled,
}: {
  /** Names the table; the column chooser remembers its hidden columns under it. */
  tableId: string;
  rows: readonly T[];
  // TanStack's column type varies by value type, so the list is typed loosely.
  columns: ColumnDef<T, any>[];
  rowKey: (row: T) => string;
  /** The text name search matches, ignoring accents and capitals. */
  searchOf: (row: T) => string;
  /** The sort a table starts with when it keeps its own sort and search. */
  initialSorting?: SortingState;
  emptyText: string;
  /** Offer the column chooser; without it every column shows. */
  columnChooser?: boolean;
  /** Show the name search and the row count above the table; a short fixed list leaves them out. */
  toolbar?: boolean;
  /** Given by a page that keeps the sort and search itself, to remember them; without it the table does. */
  controlled?: {
    sorting: SortingState;
    onSortingChange: (sorting: SortingState) => void;
    search: string;
    onSearchChange: (search: string) => void;
  };
}) {
  const columnIds = useMemo(() => columns.map((c) => c.id!), [columns]);
  const [ownSorting, setOwnSorting] = useState<SortingState>(initialSorting);
  const [ownSearch, setOwnSearch] = useState('');
  const sorting = controlled?.sorting ?? ownSorting;
  const search = controlled?.search ?? ownSearch;
  const setSearch = controlled?.onSearchChange ?? setOwnSearch;
  const [visibility, setVisibility] = useState<VisibilityState>(() =>
    columnChooser ? Object.fromEntries(readHiddenColumns(localStorage, tableId, columnIds).map((id) => [id, false])) : {},
  );

  const table = useReactTable({
    ...rowOptions({ rows, columns, rowKey, searchOf }),
    state: { sorting, globalFilter: search, columnVisibility: visibility },
    onSortingChange: (updater) => {
      if (controlled) controlled.onSortingChange(functionalUpdate(updater, controlled.sorting));
      else setOwnSorting(updater);
    },
    onColumnVisibilityChange: setVisibility,
  });

  // The choice is remembered after it is shown, so a storage failure never breaks the page.
  useEffect(() => {
    if (columnChooser) writeHiddenColumns(localStorage, tableId, Object.keys(visibility).filter((id) => visibility[id] === false));
  }, [columnChooser, tableId, visibility]);

  const shown = table.getRowModel().rows;
  const hideable = table.getAllLeafColumns().slice(1);

  return (
    <div>
      {toolbar && (
        <div className={styles.tools}>
          <input
            type="search"
            className={styles.search}
            placeholder="Search names"
            aria-label="Search names"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {columnChooser && (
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
          )}
          <span className="muted">
            {shown.length} of {rows.length}
          </span>
        </div>
      )}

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
                      className={headerClasses(h.column.columnDef.meta, i === 0)
                        .map((name) => styles[name])
                        .join(' ')}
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
                {r.getVisibleCells().map((cell, i) => {
                  const meta = cell.column.columnDef.meta;
                  const heat = meta?.heat?.(r.original);
                  return (
                    <td
                      key={cell.id}
                      className={`${i === 0 ? styles.pinned : ''} ${meta?.numeric ? styles.numeric : ''} ${meta?.heat ? styles.heat : ''}`}
                      style={heat ? { background: heat } : undefined}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="muted">{emptyText}</p>}
      </div>
    </div>
  );
}
