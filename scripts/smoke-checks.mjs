// The post-deploy smoke checks (scripts/smoke.mjs runs them). GET requests only, no credentials.
// Failure messages never include a response body: if Firestore were open, the body would be the
// owner's data, and this output ends up in the CI log.
import { createHash } from 'node:crypto';

export const APP_PATHS = ['/', '/roster', '/player/12345', '/boards/abc'];
export const MISSING_ASSET = '/assets/does-not-exist.js';
export const FIRESTORE_DOCUMENTS =
  'https://firestore.googleapis.com/v1/projects/fmassman/databases/(default)/documents';
export const CLOSED_PATHS = ['/saves', '/config/roles'];

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// The headers the root response must carry. The CSP is read from firebase.json, so a change to it
// there needs no change here.
export function expectedHeaders(firebaseConfig) {
  const csp = firebaseConfig.hosting?.headers
    ?.find((entry) => entry.source === '**')
    ?.headers.find((header) => header.key === 'Content-Security-Policy')?.value;
  if (!csp) throw new Error('firebase.json has no Content-Security-Policy header for "**"');
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': csp,
  };
}

// Each check is { name, url, verify }, where verify returns what is wrong, or null.
function buildChecks({ baseUrl, indexSha256, headers, firestore }) {
  const base = baseUrl.replace(/\/+$/, '');

  const appChecks = APP_PATHS.map((path) => ({
    name: `${path} serves the app`,
    url: base + path,
    verify: async (response) => {
      if (response.status !== 200) return `expected 200, got ${response.status}`;
      const actual = sha256(Buffer.from(await response.arrayBuffer()));
      return actual === indexSha256 ? null : 'the body is not the index.html that was built';
    },
  }));

  const assetCheck = {
    name: `${MISSING_ASSET} is not found`,
    url: base + MISSING_ASSET,
    verify: async (response) =>
      response.status === 404 ? null : `expected 404, got ${response.status}`,
  };

  const headerChecks = Object.entries(headers).map(([key, value]) => ({
    name: `/ sends ${key}`,
    url: `${base}/`,
    verify: async (response) => {
      const actual = response.headers.get(key);
      if (actual === value) return null;
      return actual === null ? 'the header is missing' : `expected "${value}", got "${actual}"`;
    },
  }));

  const firestoreChecks = (firestore ? CLOSED_PATHS : []).map((path) => ({
    name: `Firestore refuses an anonymous read of ${path}`,
    url: FIRESTORE_DOCUMENTS + path,
    verify: async (response) => {
      if (response.status !== 403) return `expected 403, got ${response.status}`;
      const body = await response.json().catch(() => null);
      return body?.error?.status === 'PERMISSION_DENIED'
        ? null
        : 'got 403 without PERMISSION_DENIED';
    },
  }));

  return [...appChecks, assetCheck, ...headerChecks, ...firestoreChecks];
}

async function runCheck(check, fetchImpl, timeoutMs) {
  try {
    const response = await fetchImpl(check.url, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { name: check.name, problem: await check.verify(response) };
  } catch (error) {
    // Node's fetch says only "fetch failed"; the cause code names the DNS, TLS or socket error.
    const code = error.cause?.code ? ` (${error.cause.code})` : '';
    return { name: check.name, problem: `the request failed: ${error.message}${code}` };
  }
}

// Runs every check, and while any fails, waits and runs them all again, because Hosting can take a
// moment to serve a new release. Passes only when every check passes in the same round.
export async function runSmoke({
  attempts = 6,
  delayMs = 10_000,
  timeoutMs = 10_000,
  fetchImpl = fetch,
  log = console.log,
  ...target
}) {
  const checks = buildChecks(target);
  let results = [];
  for (let attempt = 1; attempt <= attempts; attempt++) {
    results = await Promise.all(checks.map((check) => runCheck(check, fetchImpl, timeoutMs)));
    const failed = results.filter((result) => result.problem);
    if (failed.length === 0) break;
    if (attempt < attempts) {
      log(`Attempt ${attempt} of ${attempts}: ${failed.length} failing, retrying.`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  for (const { name, problem } of results) {
    log(problem ? `FAIL  ${name}: ${problem}` : `pass  ${name}`);
  }
  return results.every((result) => !result.problem);
}
