import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../../data/testing/emulator';
import { forgetView, readView, writeView } from './viewMemory';

describe('viewMemory', () => {
  it('writeView_ThenReadView_GivesTheViewBack_PerBoard', () => {
    const storage = memoryStorage();
    writeView(storage, 'b1', { x: 10, y: -20, zoom: 0.5 });
    expect(readView(storage, 'b1')).toEqual({ x: 10, y: -20, zoom: 0.5 });
    expect(readView(storage, 'b2')).toBeNull();
    expect(storage.items.get('fmassman.boardView.b1')).toBe('{"x":10,"y":-20,"zoom":0.5}');
  });

  it('readView_IgnoresUnreadableEntries', () => {
    const storage = memoryStorage({
      'fmassman.boardView.a': 'not json',
      'fmassman.boardView.b': '{"x":1,"y":"2","zoom":1}',
      'fmassman.boardView.c': 'null',
    });
    expect(readView(storage, 'a')).toBeNull();
    expect(readView(storage, 'b')).toBeNull();
    expect(readView(storage, 'c')).toBeNull();
  });

  it('readView_ClampsTheZoom', () => {
    const storage = memoryStorage({ 'fmassman.boardView.a': '{"x":0,"y":0,"zoom":9}' });
    expect(readView(storage, 'a')?.zoom).toBe(2);
  });

  it('forgetView_RemovesTheEntry', () => {
    const storage = memoryStorage({ 'fmassman.boardView.a': '{"x":0,"y":0,"zoom":1}' });
    forgetView(storage, 'a');
    expect(storage.items.size).toBe(0);
  });

  it('writeView_DoesNotThrow_WhenStorageFails', () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => undefined,
    };
    expect(() => writeView(storage, 'a', { x: 0, y: 0, zoom: 1 })).not.toThrow();
  });
});
