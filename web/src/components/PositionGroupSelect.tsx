import { CATEGORY_ORDER } from '../calc/categories';
import type { Player } from '../data/types';
import { positionGroupOf } from '../import/fields';

// The position group override: Automatic follows Best Pos, or one of the ten groups the owner sets
// (BUSINESS-RULES section 6). Used on Player Details and Player Tags.

export function PositionGroupSelect({
  player,
  disabled,
  onChoose,
  className,
  label,
}: {
  player: Pick<Player, 'bestPos' | 'positionGroup' | 'positionGroupSetByOwner'>;
  disabled: boolean;
  /** null means Automatic. */
  onChoose: (group: string | null) => void;
  className?: string;
  /** An accessible name, for a select that has no visible label. */
  label?: string;
}) {
  const automatic = positionGroupOf(player.bestPos);
  return (
    <select
      className={className}
      aria-label={label}
      value={player.positionGroupSetByOwner ? (player.positionGroup ?? '') : ''}
      disabled={disabled}
      // Read the choice now: an edit queued from it runs later, after React has put the select back.
      onChange={(e) => onChoose(e.target.value === '' ? null : e.target.value)}
    >
      <option value="">Automatic (from Best Pos: {automatic ?? 'no group'})</option>
      {CATEGORY_ORDER.map((g) => (
        <option key={g} value={g}>
          {g}
        </option>
      ))}
    </select>
  );
}
