// Session studies (hour profile, range ahead, levels, Asia breaks, touch calibration) on 2 years of hourly gold, and the
// honesty check of the precedents on daily closes since 2000. Writes D1 kv 'studies'. Run it every month or two.
// usage: node scripts/studies.mjs [--remote | --dry]
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { yahooBars, yahooDaily } from '../sources.js';
import { session } from '../pages.js';
import * as T from '../studies.js';
import { precedentsCheck } from '../precedents.js';

const [hourly, daily] = await Promise.all([yahooBars('GC=F', '730d', '60m'), yahooDaily('GC=F', '2000-01-01')]);
const S = T.buildSessions(hourly, session), hours = T.hourProfile(S);
const now = session(Date.now()).date, done = daily.filter((r) => r.v > 0 && r.d < now);
const result = {
  generated: Date.now(), from: S[0].date, to: S.at(-1).date, days: S.length,
  hours, extremes: T.extremesDone(S), ahead: T.rangeAhead(S), follow: T.followThrough(S, hours.left), asia: T.asiaBreak(S), levels: T.levelTest(S), touch: T.touchCheck(S, hours.left),
  precedents: [5, 20, 60].map((h) => precedentsCheck(done, h)),
};
const f = (v, d = 1) => (v == null ? '—' : v.toFixed(d));
console.log('sesiones', S.length, S[0].date, S.at(-1).date);
console.log('hora  rango/ATR  % varianza  queda  max hecho  min hecho');
hours.range.forEach((r, h) => console.log(String(h).padStart(2), f(r, 2).padStart(8), f(hours.share[h]).padStart(9), f(hours.left[h], 2).padStart(9), f(result.extremes[h].hi, 0).padStart(8), f(result.extremes[h].lo, 0).padStart(8)));
console.log('asia', result.asia); console.table(result.levels); console.log('sigue?'); for (const k in result.follow) console.table(result.follow[k]);
console.log('toque', result.touch); console.log('precedentes', result.precedents); console.log('rango final a las 9 h', result.ahead[9]);
const sql = JSON.stringify(result, (_, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(4) : v)); // ponytail: 4 decimals keep the blob small
console.log('bytes', sql.length);
if (!process.argv.includes('--dry')) {
  mkdirSync('.wrangler', { recursive: true });
  writeFileSync('.wrangler/studies.sql', `INSERT OR REPLACE INTO kv (k, v, t) VALUES ('studies', '${sql.replace(/'/g, "''")}', ${Date.now()});`);
  execSync(`npx wrangler d1 execute DB ${process.argv.includes('--remote') ? '--remote' : '--local'} --yes --file .wrangler/studies.sql`, { stdio: 'inherit' });
}
