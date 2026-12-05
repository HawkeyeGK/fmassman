import { useMemo, useState } from 'react';
import { offeredTagIds } from '../../components/filterMemory';
import { offeredTags, STATUS_LABELS } from '../../components/playerFilter';
import { groupCode } from '../../components/playerNames';
import nameStyles from '../../components/PlayerName.module.css';
import type { Player, PlayerStatus, TagWithId } from '../../data/types';
import { PLAYER_DRAG_TYPE, SIDE_STATUSES, sidePlayers } from './sidePlayers';
import { readSideTags, writeSideTags } from './sideTagMemory';
import styles from './BoardsPage.module.css';

// The Roster and Scouted players not on the open board, with status and tag filters and name
// search. Players are dragged from here onto the board (docs/FM27-DESIGN.md section 12).

function toggled<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

export function SideList({
  boardId,
  players,
  onBoard,
  tags,
}: {
  boardId: string;
  players: ReadonlyMap<string, Player>;
  onBoard: Readonly<Record<string, unknown>>;
  tags: readonly TagWithId[];
}) {
  const [statuses, setStatuses] = useState<ReadonlySet<PlayerStatus>>(new Set(SIDE_STATUSES));
  // The tags are each board's own; the status and search carry over between boards, so the list is
  // not remounted when the board changes.
  const [choice, setChoice] = useState<{ boardId: string; tagIds: ReadonlySet<string> } | null>(null);
  const [search, setSearch] = useState('');
  const offered = offeredTags(tags);
  const chosenTags = useMemo(
    () => (choice?.boardId === boardId ? offeredTagIds(choice.tagIds, tags) : readSideTags(localStorage, boardId, tags)),
    [choice, boardId, tags],
  );

  function chooseTags(tagIds: ReadonlySet<string>) {
    setChoice({ boardId, tagIds });
    writeSideTags(localStorage, boardId, tagIds);
  }

  const list = useMemo(
    () => sidePlayers(players.values(), onBoard, { statuses, tagIds: chosenTags, search }),
    [players, onBoard, statuses, chosenTags, search],
  );

  return (
    <aside className={styles.side} aria-label="Players not on this board">
      <h2>Not on this board</h2>
      <div className={styles.sideFilters} role="group" aria-label="Status">
        {SIDE_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            className={`pill ${styles.small}${statuses.has(s) ? ' active' : ''}`}
            aria-pressed={statuses.has(s)}
            onClick={() => setStatuses((c) => toggled(c, s))}
          >
            {STATUS_LABELS[s]}
          </button>
        ))}
      </div>
      {offered.length > 0 && (
        <div className={styles.sideFilters} role="group" aria-label="Tags">
          {offered.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill ${styles.small}${chosenTags.has(t.id) ? ' active' : ''}`}
              aria-pressed={chosenTags.has(t.id)}
              onClick={() => chooseTags(toggled(chosenTags, t.id))}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}
      <input
        type="search"
        className={styles.search}
        placeholder="Search name"
        aria-label="Search name"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {list.length === 0 ? (
        <p className="muted">No players to add.</p>
      ) : (
        <ul className={styles.sideItems}>
          {list.map((p) => {
            const code = groupCode(p.positionGroup);
            return (
              <li
                key={p.uniqueId}
                className={styles.sideItem}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(PLAYER_DRAG_TYPE, p.uniqueId);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
              >
                <span className={`${styles.dot} ${code ? (nameStyles[`group${code}`] ?? '') : ''}`} />
                <span className={`${styles.sideName} ${p.status === 'scouted' ? styles.scouted : ''}`}>{p.name}</span>
                <span className="muted">{code ?? ''}</span>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
