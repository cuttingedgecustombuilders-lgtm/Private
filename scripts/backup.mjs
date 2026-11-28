// Makes a safe copy of the office database while the app is running, and keeps the newest 14 copies.
//   node scripts/backup.mjs <data folder> <backup folder>
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
const [data = 'data', dest = 'backups'] = process.argv.slice(2);
const src = join(resolve(data), 'weekly-horse.db');
if (!existsSync(src)) { console.error(`No database found at ${src}`); process.exit(1); }
mkdirSync(resolve(dest), { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const out = join(resolve(dest), `weekly-horse-${stamp}.db`);
const db = new DatabaseSync(src);
db.exec(`VACUUM INTO '${out.replace(/'/g, "''")}'`);        // a consistent copy, even while people are working
db.close();
const all = readdirSync(resolve(dest)).filter((f) => /^weekly-horse-.*\.db$/.test(f)).sort();
for (const old of all.slice(0, Math.max(0, all.length - 14))) rmSync(join(resolve(dest), old));
console.log(`Backup saved: ${out} (${Math.min(all.length, 14)} kept)`);
