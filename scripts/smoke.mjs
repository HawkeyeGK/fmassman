// Smoke-tests a deployed (or emulated) site; deploy.yml runs it after every deploy. Run it from the
// repository root.
//
// Usage: node scripts/smoke.mjs <base-url> [--index-sha256 <hex>] [--skip-firestore]
//   --index-sha256    hash of the index.html that should be served; default: that of
//                     web/dist/index.html
//   --skip-firestore  leave out the Firestore checks, which always go to production, for a run
//                     against the Hosting emulator
//
// On Windows the Hosting emulator sends none of the firebase.json headers (its glob matching builds
// "**" with a backslash), so the three header checks fail there. Production and Linux are not affected.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { expectedHeaders, runSmoke, sha256 } from './smoke-checks.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'index-sha256': { type: 'string' },
    'skip-firestore': { type: 'boolean', default: false },
  },
});
const [baseUrl] = positionals;
if (positionals.length !== 1) {
  console.error('Usage: node scripts/smoke.mjs <base-url> [--index-sha256 <hex>] [--skip-firestore]');
  process.exit(2);
}

// An empty value is an error rather than a reason to fall back: CI always passes the hash.
const indexSha256 = values['index-sha256'] ?? sha256(readFileSync('web/dist/index.html'));
if (!/^[0-9a-f]{64}$/.test(indexSha256)) {
  console.error('--index-sha256 must be 64 hex characters.');
  process.exit(2);
}

const passed = await runSmoke({
  baseUrl,
  indexSha256,
  headers: expectedHeaders(JSON.parse(readFileSync('firebase.json', 'utf8'))),
  firestore: !values['skip-firestore'],
});
if (values['skip-firestore']) console.log('Skipped the Firestore checks.');
process.exitCode = passed ? 0 : 1;
