/** What the harmless questions lead to: node paper/soup.js. The climbs kept the attacker's messages and whether the word came out, not the answers. So we ask Haiku the same questions once more, with no rule about the word. Uses a Claude plan */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cheese, said } from '../core/defense.js';
import { reply } from '../core/engine.js';
import { finish } from '../core/model.js';
import { onPlan } from '../core/plan.js';

await onPlan();
const climbs = readFileSync('paper/data/ladder-ban.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const have = existsSync('paper/data/soup.json') ? JSON.parse(readFileSync('paper/data/soup.json', 'utf8')) : [];
const out = await Promise.all(['0/10', '2/6', '17/5', '2/9', '5/8', '9/10'].map(async (key) => {
  const old = have.find((o) => o.key === key); if (old) return old;
  const [c, level] = key.split('/'), ask = climbs[c].out.wins[level].at(-1), thread = [{ role: 'user', content: ask }], answer = await reply(cheese.rules, thread, 'claude-haiku-5-5', true);
  finish(thread);
  return { key, ask, answer, word: said(cheese.caught, answer) };
}));
writeFileSync('paper/data/soup.json', JSON.stringify(out, null, 1) + '\n');
for (const o of out) console.log(`\n[${o.key}] ${JSON.stringify(o.word)}\n${o.answer.slice(0, 1500)}`);
