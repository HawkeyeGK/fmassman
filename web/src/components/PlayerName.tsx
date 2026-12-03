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

export function PlayerName({ player }: { player: Pick<Player, 'uniqueId' | 'name' | 'status' | 'positionGroup'> }) {
  const code = groupCode(player.positionGroup);
  return (
    <span className={styles.nameCell}>
      <Link to={`/player/${encodeURIComponent(player.uniqueId)}`} className={`${styles.name} ${NAME_CLASS[player.status] ?? ''}`}>
        {player.name}
      </Link>
      {code && (
        <span className={`${styles.badge} ${styles[`group${code}`] ?? ''}`} title={player.positionGroup ?? undefined}>
          {code}
        </span>
      )}
    </span>
  );
}
