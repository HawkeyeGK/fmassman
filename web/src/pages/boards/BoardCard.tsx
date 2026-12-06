import { memo } from 'react';
import { PlayerName } from '../../components/PlayerName';
import { positionBadge } from '../../components/positionBadge';
import type { CardView, Player } from '../../data/types';
import { CARD_WIDTH, cardHeight, type CardContent } from './cardModel';
import styles from './BoardsPage.module.css';

// One player card on a board: the tile filled with the player's position colour, the name with the
// position pill, the board's view, and the chips (FM27-DESIGN sections 7.1 and 12). The colour is
// the one the pills use. A Scouted player has a dashed border and a "Scouted" label, since the
// name's info colour would vanish on a coloured tile.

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
  const badge = positionBadge(player);
  const scouted = player.status === 'scouted';
  return (
    <div
      className={`${styles.card} ${badge ? styles.tile : ''} ${scouted ? styles.scoutedTile : ''} ${selected ? styles.selected : ''}`}
      style={{
        left: x,
        top: y,
        width: CARD_WIDTH,
        height: cardHeight(view),
        ...(badge ? { background: badge.background, color: badge.color } : {}),
      }}
      data-key={itemKey}
      aria-selected={selected}
    >
      <div className={styles.strip} />
      <div className={styles.cardBody}>
        <div className={styles.cardTop}>
          <PlayerName player={player} link={false} onTile={badge !== null} />
          {scouted && <span className={styles.scoutedLabel}>Scouted</span>}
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
