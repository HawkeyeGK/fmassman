import { describe, expect, it } from 'vitest';
import type { Tactic } from '../data/types';
import { resolveTacticChoice } from './tacticMemory';

const tactics: Tactic[] = [{ id: 'a', name: 'A', inRoles: [], outRoles: [] }];

describe('resolveTacticChoice', () => {
  it('resolveTacticChoice_KeepsARememberedTacticThatStillExists', () => {
    expect(resolveTacticChoice('a', tactics)).toBe('a');
  });

  it('resolveTacticChoice_FallsBackToNoTactic_WhenTheTacticWasDeleted', () => {
    expect(resolveTacticChoice('gone', tactics)).toBe('');
  });

  it('resolveTacticChoice_IsNoTactic_WhenNothingIsRemembered', () => {
    expect(resolveTacticChoice('', tactics)).toBe('');
  });
});
