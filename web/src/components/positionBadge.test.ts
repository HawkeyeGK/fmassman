import { describe, expect, it } from 'vitest';
import { positionBadge } from './positionBadge';

const base = { bestPos: 'D (C)', positionList: ['D (C)', 'DM'], positionGroup: 'Center Back', colourCombo: undefined };

describe('positionBadge', () => {
  it('positionBadge_ShowsTheComboLabelAndColour', () => {
    expect(positionBadge(base)).toEqual({
      label: 'CB/DM',
      title: 'CB/DM: Center back, Defensive midfield',
      background: '#166534',
      color: '#ffffff',
    });
  });

  it('positionBadge_ShowsAGoalkeeperInSlateWithWhiteText', () => {
    const badge = positionBadge({ bestPos: 'GK', positionList: ['GK'], positionGroup: 'Goalkeeper' });
    expect(badge).toMatchObject({ label: 'GK', background: '#64748b', color: '#ffffff' });
  });

  it('positionBadge_UsesTheOverride_WhenSet', () => {
    expect(positionBadge({ ...base, colourCombo: 'CF' })).toMatchObject({ label: 'CF', background: '#f87171' });
  });

  it('positionBadge_FallsBackToThePositionGroup_WhenBestPosHasNoColour', () => {
    const badge = positionBadge({ bestPos: 'SW', positionList: ['SW'], positionGroup: 'Center Back' });
    expect(badge).toMatchObject({ label: 'CB', title: 'Center Back', background: '#60a5fa', color: '#0f172a' });
  });

  it('positionBadge_ReturnsNull_WhenThereIsNoColourAndNoGroup', () => {
    expect(positionBadge({ bestPos: 'SW', positionList: ['SW'], positionGroup: null })).toBeNull();
  });
});
