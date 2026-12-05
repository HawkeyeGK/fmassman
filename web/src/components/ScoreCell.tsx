import { plusMinus, type Score } from '../calc/score';
import styles from './DataTable.module.css';

/**
 * A score with a fixed slot for "±n", empty when the score is exact (FM27-DESIGN section 7.1).
 * A table column of these sets `plusMinus` in its meta, so its heading lines up with the number.
 */
export function ScoreCell({ score, decimals = 1 }: { score: Score; decimals?: number }) {
  const pm = plusMinus(score);
  return (
    <>
      {score.value.toFixed(decimals)}
      <span className={styles.pm}>{pm > 0 ? `±${pm}` : ''}</span>
    </>
  );
}
