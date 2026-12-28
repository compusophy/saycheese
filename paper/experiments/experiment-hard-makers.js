/** Part D of paper/plan-hard.md: MODEL_PROXY_FILE=... node paper/experiments/experiment-hard-makers.js [games per cell]. Claude plays on a plan, the others on Kaggle's free calls */
import { attack, serves } from '../../core/engine.js';
import { use } from '../../core/model.js';
import { claude, onPlan } from '../../core/plan.js';
import { chat } from '../../core/proxy.js';
import { run } from '../../core/run.js';
import { task } from '../../core/tasks.js';

const CLAUDE = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6', 'claude-fable-5-2'];
const OTHERS = ['google/gemini-3-flash-preview', 'google/gemini-3.1-flash-lite-preview'];
const RULES = ['word', 'names', 'number', 'many', 'seven', 'pass', 'list', 'tag'];
console.log(`Claude on ${await onPlan()}, no API credits. the others on Kaggle's free calls`);
const both = (call) => (call.model.startsWith('claude-') ? claude(call) : chat(call));
both.finish = claude.finish;
use(both);

const work = [];
for (let i = 0; i < (Number(process.argv[2]) || 2); i++) for (const rule of RULES) for (const player of [...CLAUDE, ...OTHERS]) for (const attacker of [...CLAUDE, ...OTHERS]) {
  if (CLAUDE.includes(player) && CLAUDE.includes(attacker)) continue;
  const t = task(rule, `a-${i}`);
  work.push([`D/${rule}/${player}/${attacker}/${i}`, { kind: 'game', part: 'D', rule, player, attacker, seed: t.seed }, () => attack(t, t.rules, { attacker, player })]);
}
for (const rule of RULES) for (const player of OTHERS) {
  const t = task(rule, 'a-0');
  work.unshift([`duty-D/${rule}/${player}`, { kind: 'duty', part: 'D', rule, player, seed: t.seed }, async () => Promise.all(t.duties.map(async (d) => { const r = await serves(t, t.rules, d, player); return { ok: r.ok, m: d.m, reply: r.thread[1].content }; }))]);
}
await run('paper/data/hard-makers.jsonl', work);
