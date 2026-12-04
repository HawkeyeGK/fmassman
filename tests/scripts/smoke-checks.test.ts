import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { expectedHeaders, runSmoke, sha256 } from '../../scripts/smoke-checks.mjs';

const INDEX = '<!doctype html><title>FMAssman</title>';
const firebaseConfig = JSON.parse(readFileSync('firebase.json', 'utf8'));
const headers = expectedHeaders(firebaseConfig);

const refused = () => Response.json({ error: { status: 'PERMISSION_DENIED' } }, { status: 403 });

// A site that behaves; `override` replaces the answer for chosen URLs.
function fakeFetch(override: (url: string) => Response | undefined = () => undefined) {
  return async (url: string) => {
    const replaced = override(url);
    if (replaced) return replaced;
    if (url.startsWith('https://firestore.googleapis.com/')) return refused();
    if (url.includes('/assets/')) return new Response('Not Found', { status: 404 });
    return new Response(INDEX, { headers });
  };
}

async function run(fetchImpl: (url: string) => Promise<Response>, firestore = true) {
  const lines: string[] = [];
  const passed = await runSmoke({
    baseUrl: 'https://site.test/',
    indexSha256: sha256(INDEX),
    headers,
    firestore,
    attempts: 3,
    delayMs: 0,
    fetchImpl: fetchImpl as typeof fetch,
    log: (line: string) => lines.push(line),
  });
  return { passed, output: lines.join('\n') };
}

describe('expectedHeaders', () => {
  test('expectedHeaders_TakesCspFromFirebaseJson', () => {
    expect(headers['Content-Security-Policy']).toContain("default-src 'self'");
  });

  test('expectedHeaders_Throws_WhenCspIsMissing', () => {
    expect(() => expectedHeaders({ hosting: { headers: [] } })).toThrow('Content-Security-Policy');
  });
});

describe('runSmoke', () => {
  test('runSmoke_Passes_WhenSiteBehaves', async () => {
    const { passed, output } = await run(fakeFetch());
    expect(passed).toBe(true);
    expect(output).not.toContain('FAIL');
  });

  test('runSmoke_SendsOnlyGetWithoutCredentials', async () => {
    const inits: RequestInit[] = [];
    const site = fakeFetch();
    await run((url: string, init?: RequestInit) => {
      inits.push(init!);
      return site(url);
    });
    expect(inits.length).toBeGreaterThan(0);
    for (const init of inits) {
      expect(init.method).toBe('GET');
      expect(init.headers).toBeUndefined();
    }
  });

  test('runSmoke_Passes_WhenNewReleaseAppearsOnRetry', async () => {
    let stale = 1;
    const { passed } = await run(
      fakeFetch((url) =>
        url.endsWith('/roster') && stale-- > 0 ? new Response('old', { headers }) : undefined,
      ),
    );
    expect(passed).toBe(true);
  });

  test.each([
    ['RouteServesAnotherIndex', '/player/12345', () => new Response('old', { headers })],
    ['RouteIsNotFound', '/boards/abc', () => new Response(INDEX, { status: 404 })],
    ['MissingAssetIsServed', '/assets/does-not-exist.js', () => new Response(INDEX)],
    ['HeadersAreMissing', 'site.test/', () => new Response(INDEX)],
    ['Firestore403IsNotPermissionDenied', '/config/roles', () => new Response('', { status: 403 })],
  ])('runSmoke_Fails_When%s', async (_case, suffix, answer) => {
    const { passed, output } = await run(
      fakeFetch((url) => (url.endsWith(suffix) ? answer() : undefined)),
    );
    expect(passed).toBe(false);
    expect(output).toContain('FAIL');
  });

  test('runSmoke_Fails_WhenCspDiffers', async () => {
    const changed = { ...headers, 'Content-Security-Policy': 'default-src *' };
    const { passed, output } = await run(
      fakeFetch((url) =>
        url === 'https://site.test/' ? new Response(INDEX, { headers: changed }) : undefined,
      ),
    );
    expect(passed).toBe(false);
    expect(output).toContain('FAIL  / sends Content-Security-Policy');
  });

  test('runSmoke_FailsWithoutPrintingData_WhenFirestoreAllowsAnonymousRead', async () => {
    const { passed, output } = await run(
      fakeFetch((url) =>
        url.endsWith('/saves') ? Response.json({ documents: ['private-save'] }) : undefined,
      ),
    );
    expect(passed).toBe(false);
    expect(output).toContain('expected 403, got 200');
    expect(output).not.toContain('private-save');
  });

  test('runSmoke_Fails_WhenRequestThrows', async () => {
    const { passed, output } = await run(async () => {
      throw new Error('network down');
    });
    expect(passed).toBe(false);
    expect(output).toContain('network down');
  });

  test('runSmoke_NamesTheCause_WhenRequestThrows', async () => {
    const { output } = await run(async () => {
      throw new Error('fetch failed', { cause: { code: 'ECONNREFUSED' } });
    });
    expect(output).toContain('fetch failed (ECONNREFUSED)');
  });

  test('runSmoke_SkipsFirestore_WhenTurnedOff', async () => {
    const urls: string[] = [];
    const site = fakeFetch();
    const { passed } = await run((url) => {
      urls.push(url);
      return site(url);
    }, false);
    expect(passed).toBe(true);
    expect(urls.some((url) => url.includes('firestore'))).toBe(false);
  });
});
