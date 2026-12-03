import { PLAYER_STATUSES, type PlayerStatus, type TagWithId } from '../data/types';
import { offeredTags, STATUS_LABELS, type PlayerFilter } from './playerFilter';
import styles from './PlayerFilters.module.css';

// Status and tag filter pills above a player table. A highlighted pill is chosen.

function toggled<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

export function PlayerFilters({
  tags,
  filter,
  onChange,
}: {
  tags: readonly TagWithId[];
  filter: PlayerFilter;
  onChange: (filter: PlayerFilter) => void;
}) {
  const offered = offeredTags(tags);
  return (
    <div className={styles.filters}>
      <div className={styles.group} role="group" aria-label="Status">
        {PLAYER_STATUSES.map((s: PlayerStatus) => (
          <button
            key={s}
            type="button"
            className={`pill${filter.statuses.has(s) ? ' active' : ''}`}
            aria-pressed={filter.statuses.has(s)}
            onClick={() => onChange({ ...filter, statuses: toggled(filter.statuses, s) })}
          >
            {STATUS_LABELS[s]}
          </button>
        ))}
      </div>
      {offered.length > 0 && (
        <div className={styles.group} role="group" aria-label="Tags">
          {offered.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill${filter.tagIds.has(t.id) ? ' active' : ''}`}
              aria-pressed={filter.tagIds.has(t.id)}
              onClick={() => onChange({ ...filter, tagIds: toggled(filter.tagIds, t.id) })}
            >
              {t.name}
            </button>
          ))}
          {filter.tagIds.size === 0 && <span className="muted">Any tag</span>}
        </div>
      )}
    </div>
  );
}
