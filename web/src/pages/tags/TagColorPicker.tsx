import { useRef, useState } from 'react';
import { tagColor, TAG_COLOR_LABELS } from '../../components/tagColor';
import { TagDot } from '../../components/TagDot';
import { TAG_COLORS, type TagColor, type TagWithId } from '../../data/types';
import styles from './TagsPage.module.css';

// A tag's colour dot, which opens a row of swatches. Choosing one saves at once (owner
// decision, 2026-12-05). Escape or moving elsewhere closes the row.

export function TagColorPicker({ tag, onChoose }: { tag: TagWithId; onChoose: (color: TagColor) => void }) {
  const [open, setOpen] = useState(false);
  const dot = useRef<HTMLButtonElement>(null);
  const current = tagColor(tag);

  function close() {
    setOpen(false);
    dot.current?.focus();
  }

  return (
    <div
      className={styles.picker}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) close();
      }}
    >
      <button
        ref={dot}
        type="button"
        className={styles.dotButton}
        aria-label={`Colour of ${tag.name}: ${TAG_COLOR_LABELS[current]}`}
        aria-expanded={open}
        title="Colour"
        onClick={() => setOpen(!open)}
      >
        <TagDot color={current} />
      </button>
      {open && (
        <div className={styles.swatches} role="group" aria-label={`Colours for ${tag.name}`}>
          {TAG_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={styles.swatch}
              aria-label={TAG_COLOR_LABELS[color]}
              aria-pressed={color === current}
              title={TAG_COLOR_LABELS[color]}
              onClick={() => {
                close();
                // Always saved: the stored colour is out of date while an earlier choice is saving.
                onChoose(color);
              }}
            >
              <TagDot color={color} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
