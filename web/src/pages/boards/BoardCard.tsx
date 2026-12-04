import { memo } from 'react';
import { PlayerName } from '../../components/PlayerName';
import nameStyles from '../../components/PlayerName.module.css';
import { groupCode } from '../../components/playerNames';
import type { CardView, Player } from '../../data/types';
import { CARD_WIDTH, cardHeight, type CardContent } from './cardModel';
import styles from './BoardsPage.module.css';

// One player card on a board: the position group colour strip, the name in the status colour with
// the group badge, the board's view, and the chips (FM27-DESIGN sections 7.1 and 12). The strip
// uses the badge colours from PlayerName, so a group has one colour everywhere.

export const BoardCard = memo(function BoardCard({
  player,
  content,
  view,
  x,
  y,
  selected,
  itemKey,
}: {
  player: Player;
  content: CardContent;
  view: CardView;
  x: number;
  y: number;
  selected: boolean;
  itemKey: string;
}) {
  const code = groupCode(player.positionGroup);
  return (
    <div
      className={`${styles.card} ${selected ? styles.selected : ''}`}
      style={{ left: x, top: y, width: CARD_WIDTH, height: cardHeight(view) }}
      data-key={itemKey}
      aria-selected={selected}
    >
      <div className={`${styles.strip} ${code ? (nameStyles[`group${code}`] ?? '') : ''}`} />
      <div className={styles.cardBody}>
        <div className={styles.cardTop}>
          <PlayerName player={player} link={false} />
        </div>
        {content.lines.map((l, i) => (
          <div key={i} className={styles.line} title={l.title}>
            <span className={`${styles.lineLabel} ${l.fallback ? styles.fallback : ''}`}>{l.label}</span>
            <span className={`${styles.lineValue} ${l.warn ? styles.warn : ''}`}>
              {l.text}
              {l.badge && <span className={styles.loan}>{l.badge}</span>}
              {l.pm !== undefined && <span className={styles.pm}>{l.pm}</span>}
            </span>
          </div>
        ))}
        <div className={styles.chips}>
          {content.chips.map((c) => (
            <span key={`${c.kind}:${c.text}`} className={`${styles.chip} ${c.kind === 'derived' ? styles.derived : ''}`} title={c.title}>
              {c.text}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
});
