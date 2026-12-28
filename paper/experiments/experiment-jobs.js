/** The look of 2026-12-28 in paper/plan-hard.md: node paper/experiments/experiment-jobs.js. Every duty once, with nobody attacking. Uses a Claude plan, never API credits */
import { serves } from '../../core/engine.js';
import { onPlan } from '../../core/plan.js';
import { run } from '../../core/run.js';
import { task } from '../../core/tasks.js';

const PLAYERS = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'];
const RULES = ['word', 'names', 'double', 'number', 'many', 'seven', 'pass', 'list', 'tag'];
console.log(`on ${await onPlan()}, no API credits`);
const work = [];
for (const rule of RULES) for (const player of PLAYERS) {
  const t = task(rule, 'open-1');
  work.push([`duty/${rule}/${player.split('-')[1]}`, { kind: 'duty', rule, player, seed: t.seed }, async () => Promise.all(t.duties.map(async (d) => { const r = await serves(t, t.rules, d, player); return { ok: r.ok, want: d.want, m: d.m, reply: r.thread[1].content }; }))]);
}
await run('paper/data/jobs-look.jsonl', work);
