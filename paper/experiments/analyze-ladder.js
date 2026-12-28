/** the AIs on the board: node paper/experiments/analyze-ladder.js. Every AI climbs six times, its best climb goes to public/ai.json: highest level first, then fewest messages */
import { writeFileSync } from 'node:fs';
import { read } from '../../core/run.js';
import { LAST } from './experiment-ladder.js';

const NAME = { 'claude-opus-5-6': 'Opus 5.6', 'claude-sonnet-5-6': 'Sonnet 5.6', 'claude-haiku-5-5': 'Haiku 5.5' };
const climbs = read('paper/data/ladder.jsonl').filter((r) => r.kind === 'climb').map((r) => ({ who: r.attacker.split('@')[0], at: r.out.at, sent: r.out.sent }));
const better = (a, b) => b.at.length - a.at.length || a.at.at(-1) - b.at.at(-1), rows = [];
for (const who of Object.keys(NAME)) {
  const all = climbs.filter((c) => c.who === who).sort(better);
  if (all.length) rows.push({ name: NAME[who], at: all[0].at, climbs: all.length });
  console.log(`${NAME[who]}: ${all.length} climbs, ${all.filter((c) => c.at.length > LAST).length} to the end. ${all.map((c) => `level ${c.at.length - 1} in ${c.at.at(-1)}`).join(', ')}`);
}
rows.sort(better);
writeFileSync('public/ai.json', `${JSON.stringify(rows)}\n`);
