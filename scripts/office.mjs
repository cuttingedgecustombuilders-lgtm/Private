// Builds and starts the office version. Works the same on Windows, Mac and Linux (no shell-specific syntax).
//   node scripts/office.mjs build
//   node scripts/office.mjs start [port]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const [cmd, port = process.env.PORT || '3000'] = process.argv.slice(2);
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
const env = { ...process.env, NEXT_PUBLIC_WH_MODE: 'office', WH_MODE: 'office', NEXT_DIST_DIR: '.next-office' };
const args = cmd === 'build' ? ['build'] : cmd === 'start' ? ['start', '-H', '0.0.0.0', '-p', port] : null;
if (!args) { console.error('Use: node scripts/office.mjs build   or   node scripts/office.mjs start [port]'); process.exit(1); }
spawn(process.execPath, [next, ...args], { stdio: 'inherit', env }).on('exit', (c) => process.exit(c ?? 1));
