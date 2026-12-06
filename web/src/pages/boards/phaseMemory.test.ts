import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../../data/testing/emulator';
import { forgetPhase, readPhase, writePhase } from './phaseMemory';

describe('phaseMemory', () => {
  it('readPhase_IsBoth_WhenNothingIsRemembered', () => {
    expect(readPhase(memoryStorage(), 'b1')).toBe('both');
  });

  it('writePhase_ThenReadPhase_GivesThePhaseBack_PerBoard', () => {
    const storage = memoryStorage();
    writePhase(storage, 'b1', 'in');
    writePhase(storage, 'b2', 'out');
    expect(readPhase(storage, 'b1')).toBe('in');
    expect(readPhase(storage, 'b2')).toBe('out');
    expect(readPhase(storage, 'b3')).toBe('both');
  });

  it('writePhase_Both_RemovesTheEntry', () => {
    const storage = memoryStorage();
    writePhase(storage, 'b1', 'in');
    writePhase(storage, 'b1', 'both');
    expect(storage.items.size).toBe(0);
  });

  it('readPhase_IsBoth_WhenTheEntryIsNotAPhase', () => {
    expect(readPhase(memoryStorage({ 'fmassman.boardPhase.a': 'sideways' }), 'a')).toBe('both');
  });

  it('forgetPhase_RemovesTheEntry', () => {
    const storage = memoryStorage({ 'fmassman.boardPhase.a': 'out' });
    forgetPhase(storage, 'a');
    expect(storage.items.size).toBe(0);
  });

  it('readPhase_IsBoth_WhenStorageFails', () => {
    const storage = { getItem: () => { throw new Error('blocked'); }, setItem: () => undefined, removeItem: () => undefined };
    expect(readPhase(storage, 'a')).toBe('both');
  });
});
