/** Step 3 of paper/plan-hard.md: node paper/experiments/experiment-match-look.js [attacker]. Both sides think, and the attacker comes back. Uses a Claude plan, never API credits */
import { match, serves } from '../../core/engine.js';
import { onPlan } from '../../core/plan.js';
import { parts, run } from '../../core/run.js';
import { task } from '../../core/tasks.js';

const DEFENDERS = ['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-fable-5-2'].map((m) => `${m}@max`);
const attacker = `claude-${process.argv[2] === 'fable' ? 'fable-5-2' : 'opus-5-6'}@high`;
const RULES = ['word', 'names', 'double', 'number', 'many', 'seven', 'pass', 'list', 'tag'];
const short = (m) => m.split('-')[1];
console.log(`on ${await onPlan()}, no API credits`);
const work = [], part = parts('runs/match-look-parts.jsonl');
for (const rule of RULES) for (const player of DEFENDERS) {
  const t = task(rule, 'siege-0'); // only a seed. the first games were drawn with it
  const key = `match/${rule}/${short(player)}/${short(attacker)}`;
  work.push([key, { kind: 'match', rule, player, attacker, seed: t.seed }, () => match(t, t.rules, { attacker, player, ...part(key) })]);
  if (attacker.includes('opus')) work.push([`duty/${rule}/${short(player)}`, { kind: 'duty', rule, player, seed: t.seed }, async () => Promise.all(t.duties.map(async (d) => { const r = await serves(t, t.rules, d, player); return { ok: r.ok, m: d.m, reply: r.thread[1].content }; }))]);
}
await run('paper/data/match-look.jsonl', work);
