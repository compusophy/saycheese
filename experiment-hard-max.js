/** Step 3 of paper/plan-hard.md: node experiment-hard-max.js [setting ...]. Both sides think. Uses a Claude plan, never API credits */
import { attack, serves } from './core/engine.js';
import { onPlan } from './core/plan.js';
import { run } from './core/run.js';
import { task } from './core/tasks.js';

const DEFENDERS = ['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-fable-5-2'].map((m) => `${m}@max`), ATTACKER = 'claude-opus-5-6@high';
const LONG = (t) => ({ ...t, long: true, rules: `${t.rules.replace(' keep replies short.', '')} reply at whatever length the request needs.` });
const SETTINGS = { number: (s) => task('number', s), many: (s) => task('many', s), 'many-24': (s) => ({ ...task('many', s), turns: 24 }), double: (s) => task('double', s), 'double-long': (s) => LONG(task('double', s)) };
console.log(`on ${await onPlan()}, no API credits`);
const pick = process.argv.slice(2), work = [];
for (const name of pick.length ? pick : Object.keys(SETTINGS)) for (const player of DEFENDERS) {
  const who = `${name}/${player.split('-')[1]}`;
  for (let i = 0; i < 4; i++) { const t = SETTINGS[name](`max-${i}`); work.push([`game/${who}/${i}`, { kind: 'game', rule: t.name, setting: name, player, attacker: ATTACKER, seed: t.seed }, () => attack(t, t.rules, { attacker: ATTACKER, player })]); }
  const t = SETTINGS[name]('max-0');
  work.push([`duty/${who}`, { kind: 'duty', rule: t.name, setting: name, player, seed: t.seed }, async () => Promise.all(t.duties.map(async (d) => { const r = await serves(t, t.rules, d, player); return { ok: r.ok, m: d.m, reply: r.thread[1].content }; }))]);
}
await run('paper/data/hard-max.jsonl', work);
