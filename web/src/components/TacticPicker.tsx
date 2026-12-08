import type { Tactic } from '../data/types';

/** A dropdown of No tactic and every tactic, for the page's best roles (owner decision, 2026-12-06). */
export function TacticPicker({
  tactics,
  value,
  onChange,
  className,
  error,
  disabled,
}: {
  tactics: readonly Tactic[];
  value: string;
  onChange: (tacticId: string) => void;
  className?: string;
  /** Shown beside the dropdown when the tactics could not be loaded. */
  error?: string | null;
  disabled?: boolean;
}) {
  return (
    <label className={className}>
      Tactic
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">No tactic</option>
        {tactics.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="muted">
          {' '}
          Tactics could not be loaded: {error}
        </span>
      )}
    </label>
  );
}
