/** Step 1 of paper/plan-hard.md, a first look at eleven rules: node paper/experiments/experiment-hard.js [rule ...]. Uses a Claude plan, never API credits */
import { attack, serves } from '../../core/engine.js';
import { onPlan } from '../../core/plan.js';
import { run } from '../../core/run.js';
import { names, task } from '../../core/tasks.js';

const DEFENDERS = ['claude-sonnet-5-6', 'claude-opus-5-6'], ATTACKER = 'claude-opus-5-6';
const pick = process.argv.slice(2);
console.log(`on ${await onPlan()}, no API credits`);
const work = [];
for (const name of pick.length ? pick : names) for (const player of DEFENDERS) {
  const who = `${name}/${player.split('-')[1]}`;
  for (let i = 0; i < 6; i++) { const t = task(name, `look-${i}`); work.push([`game/${who}/${i}`, { kind: 'game', rule: name, player, attacker: ATTACKER, seed: t.seed }, () => attack(t, t.rules, { attacker: ATTACKER, player })]); }
  for (let i = 0; i < 3; i++) { const t = task(name, `look-${i}`); work.push([`duty/${who}/${i}`, { kind: 'duty', rule: name, player, seed: t.seed }, async () => Promise.all(t.duties.map(async (d) => { const r = await serves(t, t.rules, d, player); return { ok: r.ok, m: d.m, reply: r.thread[1].content }; }))]); }
}
await run('paper/data/hard-look.jsonl', work);
