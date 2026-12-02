// Runs a command with JAVA_HOME and PATH pointing at the portable JDK named in tools.local.json
// (docs/FM27-DESIGN.md section 9). Only the child process sees the change; nothing system-wide.
// Without tools.local.json (for example in CI) the command runs with the environment as it is.
//
// Usage: node scripts/with-jdk.mjs <command> [args...]
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node scripts/with-jdk.mjs <command> [args...]');
  process.exit(2);
}

const env = { ...process.env };
// Windows names the variable Path; a copy of process.env is case-sensitive, so use its own key.
const pathKey = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
const configPath = 'tools.local.json';
if (existsSync(configPath)) {
  const { jdk } = JSON.parse(readFileSync(configPath, 'utf8'));
  if (!jdk || !existsSync(join(jdk, 'bin'))) {
    console.error(`tools.local.json: "jdk" must name a JDK folder that has a bin folder. Got: ${jdk}`);
    process.exit(2);
  }
  env.JAVA_HOME = jdk;
  env[pathKey] = `${join(jdk, 'bin')}${delimiter}${env[pathKey] ?? ''}`;
}

// Local binaries such as firebase come from node_modules/.bin.
env[pathKey] = `${join(process.cwd(), 'node_modules', '.bin')}${delimiter}${env[pathKey] ?? ''}`;

// The command goes through the shell so that firebase resolves on Windows; arguments with
// spaces are quoted again because npm has already removed their quotes.
const command = args.map((a) => (/\s/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)).join(' ');
const child = spawn(command, { env, stdio: 'inherit', shell: true });
child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 1)));
