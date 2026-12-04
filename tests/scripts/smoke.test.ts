import { spawnSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';

// Argument handling only: each of these exits before any request is sent.
const run = (...args: string[]) =>
  spawnSync(process.execPath, ['scripts/smoke.mjs', ...args], { encoding: 'utf8' });

describe('smoke', () => {
  test('smoke_ExitsWithUsage_WhenBaseUrlIsMissing', () => {
    const result = run();
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('Usage');
  });

  test.each(['', 'abc'])('smoke_Refuses_WhenIndexHashIsMalformed "%s"', (hash) => {
    const result = run('http://127.0.0.1:1', '--index-sha256', hash);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('64 hex');
  });
});
