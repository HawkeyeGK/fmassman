import { Link } from 'react-router-dom';
import type { Player, PlayerStatus } from '../data/types';
import { positionBadge, type BadgePlayer } from './positionBadge';
import styles from './PlayerName.module.css';

// A player's name in a table: a link to Player Details in the status colour, with the position
// pill (BUSINESS-RULES section 5, docs/UI-DESIGN.md position colours).

const NAME_CLASS: Partial<Record<PlayerStatus, string>> = {
  scouted: styles.scouted,
  released: styles.cut,
  scoutedCuts: styles.cut,
};

/** The pill with the combo label in the combo colour; nothing when the player has no colour. */
export function PositionPill({ player, outlined = false }: { player: BadgePlayer; outlined?: boolean }) {
  const badge = positionBadge(player);
  if (!badge) return null;
  // On a tile of the same colour the pill is shown as an outline instead of a fill.
  const style = outlined
    ? { color: 'inherit', boxShadow: 'inset 0 0 0 1px currentColor' }
    : { background: badge.background, color: badge.color };
  return (
    <span className={styles.badge} style={style} title={badge.title}>
      {badge.label}
    </span>
  );
}

/**
 * link: false shows the name without a link, as on the player's own page. onTile: the name sits on
 * a position-coloured board tile, so it takes the tile's text colour and the pill is outlined.
 */
export function PlayerName({
  player,
  link = true,
  onTile = false,
}: {
  player: Pick<Player, 'uniqueId' | 'name' | 'status'> & BadgePlayer;
  link?: boolean;
  onTile?: boolean;
}) {
  const nameClass = `${styles.name} ${onTile ? styles.onTile : (NAME_CLASS[player.status] ?? '')}`;
  return (
    <span className={styles.nameCell}>
      {link ? (
        <Link to={`/player/${encodeURIComponent(player.uniqueId)}`} className={nameClass}>
          {player.name}
        </Link>
      ) : (
        <span className={nameClass}>{player.name}</span>
      )}
      <PositionPill player={player} outlined={onTile} />
    </span>
  );
}
