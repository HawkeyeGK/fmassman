import { useState } from 'react';
import { tagColor } from '../../components/tagColor';
import { TagDot } from '../../components/TagDot';
import { setTag } from '../../data/playerEdits';
import type { Player, TagWithId } from '../../data/types';
import type { PlayerEdits } from './usePlayerEdits';
import { filterTags, showTagSearch, tagsShown } from './playerModel';
import { Popover } from './Popover';
import styles from './PlayerPage.module.css';

// The + Tags popover: a checklist of the tags, each tick saved at once. It offers every unarchived
// tag plus any archived tag the player still has, so it can be removed (BUSINESS-RULES section 5).

function Checklist({ player, tags, edits }: { player: Player; tags: readonly TagWithId[]; edits: PlayerEdits }) {
  const [query, setQuery] = useState('');
  const offered = tagsShown(tags, player);
  const searchable = showTagSearch(offered.length);
  const shown = searchable ? filterTags(offered, query) : offered;

  if (offered.length === 0) return <p className="muted">No tags in this save yet.</p>;
  return (
    <>
      {searchable && (
        <input
          type="search"
          className={styles.tagSearch}
          placeholder="Search tags"
          aria-label="Search tags"
          value={query}
          autoFocus
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <ul className={styles.tagList}>
        {shown.map((t) => (
          <li key={t.id}>
            <label className={`${styles.tagOption} ${t.isArchived ? styles.archived : ''}`}>
              <input
                type="checkbox"
                checked={player.tagIds.includes(t.id)}
                // Not disabled while saving: a disabled box would drop keyboard focus. A change is ignored instead.
                aria-disabled={edits.busy}
                onChange={(e) => {
                  if (edits.busy) return;
                  // Read the choice now: the edit runs later, after React has put the box back.
                  const on = e.target.checked;
                  edits.edit((p) => setTag(p, t.id, on));
                }}
              />
              {!t.isArchived && <TagDot color={tagColor(t)} />}
              {t.name}
              {t.isArchived && ' (archived)'}
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="muted">No tag matches.</li>}
      </ul>
    </>
  );
}

export function TagPicker({ player, tags, edits }: { player: Player; tags: readonly TagWithId[]; edits: PlayerEdits }) {
  return (
    <Popover label="+ Tags" buttonText="+ Tags" role="dialog">
      {() => <Checklist player={player} tags={tags} edits={edits} />}
    </Popover>
  );
}
