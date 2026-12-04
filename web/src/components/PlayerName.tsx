import { Link } from 'react-router-dom';
import type { Player, PlayerStatus } from '../data/types';
import { groupCode } from './playerNames';
import styles from './PlayerName.module.css';

// A player's name in a table: a link to Player Details in the status colour, with the position
// group badge (BUSINESS-RULES section 5, FM27-DESIGN section 6).

const NAME_CLASS: Partial<Record<PlayerStatus, string>> = {
  scouted: styles.scouted,
  released: styles.cut,
  scoutedCuts: styles.cut,
};

/** link: false shows the name without a link, as on the player's own page. */
export function PlayerName({
  player,
  link = true,
}: {
  player: Pick<Player, 'uniqueId' | 'name' | 'status' | 'positionGroup'>;
  link?: boolean;
}) {
  const code = groupCode(player.positionGroup);
  const nameClass = `${styles.name} ${NAME_CLASS[player.status] ?? ''}`;
  return (
    <span className={styles.nameCell}>
      {link ? (
        <Link to={`/player/${encodeURIComponent(player.uniqueId)}`} className={nameClass}>
          {player.name}
        </Link>
      ) : (
        <span className={nameClass}>{player.name}</span>
      )}
      {code && (
        <span className={`${styles.badge} ${styles[`group${code}`] ?? ''}`} title={player.positionGroup ?? undefined}>
          {code}
        </span>
      )}
    </span>
  );
}
