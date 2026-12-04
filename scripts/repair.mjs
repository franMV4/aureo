// Rewrites the daily bars that were dated wrong (before tradeDate in sources.js): gold from 2000, the rest since 2026-09,
// and drops weekend rows of everything but crypto. Safe to run again.
// usage: node scripts/repair.mjs [--remote]
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { YAHOO } from '../config.js';
import { yahooDaily } from '../sources.js';

const sql = ["DELETE FROM obs WHERE series LIKE 'y:%' AND series NOT LIKE '%-USD' AND strftime('%w', d) IN ('0','6');"];
for (const y of YAHOO) {
  try {
    const from = y.s === 'GC=F' ? '2000-01-01' : '2026-09-01', rows = await yahooDaily(y.s, from);
    if (rows.length < 20) throw new Error(`solo ${rows.length} filas`);
    const last = rows.at(-1).d;
    sql.push(`DELETE FROM obs WHERE series = 'y:${y.s}' AND d >= '${from}' AND d <= '${last}';`);
    for (let i = 0; i < rows.length; i += 150) sql.push(`INSERT OR REPLACE INTO obs (series, d, v, o, h, l) VALUES ${rows.slice(i, i + 150).map((r) => `('y:${y.s}','${r.d}',${[r.v, r.o, r.h, r.l].map((v) => v ?? 'NULL').join(',')})`).join(',')};`);
    console.log(y.s, rows.length);
  } catch (e) { console.log('FALLO', y.s, e.message); }
}
mkdirSync('.wrangler', { recursive: true });
writeFileSync('.wrangler/repair.sql', sql.join('\n'));
execSync(`npx wrangler d1 execute DB ${process.argv.includes('--remote') ? '--remote' : '--local'} --yes --file .wrangler/repair.sql`, { stdio: 'inherit' });
