/** The DataTable.module.css classes of a column's heading, so it lines up with the column's cells. */
export function headerClasses(
  meta: { numeric?: boolean; plusMinus?: boolean; heat?: unknown } | undefined,
  first: boolean,
): ('pinned' | 'numeric' | 'scoreHead' | 'heatHead')[] {
  const classes: ReturnType<typeof headerClasses> = [];
  if (first) classes.push('pinned');
  if (meta?.numeric) classes.push('numeric');
  if (meta?.plusMinus) classes.push('scoreHead');
  if (meta?.heat) classes.push('heatHead');
  return classes;
}
