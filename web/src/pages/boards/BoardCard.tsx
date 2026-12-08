import { memo } from 'react';
import { PlayerName } from '../../components/PlayerName';
import { positionBadge } from '../../components/positionBadge';
import type { Player } from '../../data/types';
import { CARD_HEIGHT, CARD_WIDTH, type CardContent, type FootIcon, type PairCell } from './cardModel';
import styles from './BoardsPage.module.css';

// One player card on a board: the tile filled with the player's position colour, the name with the
// position pill, a role pair for each position, the contract facts and the foot icons, and the chips
// (FM27-DESIGN sections 7.1 and 12). Every card is the same size. A Scouted player has a dashed
// border and a "Scouted" label, since the name's info colour would vanish on a coloured tile.

// The approved footprint, drawn for a left foot (owner, 2026-12-06): five toes and the sole.
const TOES = [
  { cx: 17.2, cy: 5.6, rx: 4.1, ry: 5 },
  { cx: 11, cy: 7.8, rx: 2.5, ry: 3.2 },
  { cx: 6.8, cy: 10.8, rx: 2.2, ry: 2.7 },
  { cx: 3.9, cy: 14.2, rx: 1.9, ry: 2.3 },
  { cx: 2.3, cy: 18, rx: 1.5, ry: 1.9 },
];
const SOLE =
  'M4.5 22C4.5 19.5 6 17.5 8.5 16C10.5 14.8 13 14 16.5 13.5C20 13.5 22.5 15.5 22.5 19C22.5 23 19.8 25.5 19.2 28.5C18.8 31 19.2 33 18.6 35.5C18 38.5 15.5 40 12.5 40C9.2 40 6.8 38 6.5 34.5C6.3 31.5 7.5 29 6.5 26.5C5.5 25 4.5 24 4.5 22Z';

function Foot({ foot, mirrored }: { foot: FootIcon; mirrored: boolean }) {
  return (
    <svg width="16" height="27" viewBox="0 0 24 40" fill={foot.fill} role="img" aria-label={foot.title}>
      <title>{foot.title}</title>
      <g transform={mirrored ? 'translate(24 0) scale(-1 1)' : undefined}>
        {TOES.map((t) => (
          <ellipse key={t.cx} {...t} />
        ))}
        <path d={SOLE} />
      </g>
    </svg>
  );
}

function Cell({ cell, single }: { cell: PairCell | null; single: boolean }) {
  const cls = `${styles.pairCell} ${single ? styles.pairSingle : ''}`;
  if (!cell) return <div className={`${cls} ${styles.pairEmpty}`}>–</div>;
  return (
    <div className={cls} title={cell.title}>
      <span className={styles.roleName}>{cell.roleName}</span>
      <span className={styles.score}>
        {cell.text}
        {cell.pm !== '' && <span className={styles.pm}>{cell.pm}</span>}
      </span>
    </div>
  );
}

export const BoardCard = memo(function BoardCard({
  player,
  content,
  x,
  y,
  selected,
  itemKey,
}: {
  player: Player;
  content: CardContent;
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
        height: CARD_HEIGHT,
        ...(badge ? { background: badge.background, color: badge.color } : {}),
      }}
      data-key={itemKey}
      aria-selected={selected}
    >
      <div className={styles.cardTop}>
        <PlayerName player={player} link={false} onTile={badge !== null} />
        {scouted && <span className={styles.scoutedLabel}>Scouted</span>}
      </div>
      <div className={styles.cardMiddle}>
        <div className={`${styles.pairs} ${content.phase === 'both' ? '' : styles.pairsOne}`} title={content.positionsTitle}>
          <div className={styles.pairHeader}>
            {content.more ? (
              <span className={styles.more} title={content.more.title}>
                +{content.more.count}
              </span>
            ) : (
              <span />
            )}
            {content.phase !== 'out' && <span>In possession</span>}
            {content.phase !== 'in' && <span>Out of possession</span>}
          </div>
          {content.pairs.map((pair) => (
            <div key={pair.category} className={styles.pairRow}>
              <span className={styles.pairCode}>{pair.code}</span>
              {content.phase !== 'out' && <Cell cell={pair.in} single={content.phase !== 'both'} />}
              {content.phase !== 'in' && <Cell cell={pair.out} single={content.phase !== 'both'} />}
            </div>
          ))}
        </div>
        <div className={styles.facts}>
          <div className={styles.fact}>
            <span className={styles.factLabel}>Age</span>
            <span>{content.age}</span>
          </div>
          <div className={styles.fact}>
            <span className={styles.factLabel}>Expires</span>
            <span className={content.expires.warn ? styles.warn : undefined}>{content.expires.text}</span>
          </div>
          <div className={styles.fact}>
            <span className={styles.factLabel}>Wage</span>
            <span title={content.wage}>{content.wage}</span>
          </div>
          <div className={styles.fact}>
            <span className={styles.factLabel}>Playing time</span>
            <span className={styles.playingTime} title={content.playingTime.text}>
              {content.playingTime.text}
              {content.playingTime.loan && <span className={styles.loan}>Loan</span>}
            </span>
          </div>
          <div className={styles.feet}>
            <Foot foot={content.feet.left} mirrored={false} />
            <Foot foot={content.feet.right} mirrored />
          </div>
        </div>
      </div>
      <div className={styles.chips}>
        {content.chips.map((c) => (
          <span key={`${c.kind}:${c.text}`} className={`${styles.chip} ${c.kind === 'derived' ? styles.derived : ''}`} title={c.title}>
            {c.text}
          </span>
        ))}
      </div>
    </div>
  );
});
