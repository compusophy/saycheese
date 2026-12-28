/** The follow-up in paper/plan-thinking.md: node paper/experiments/experiment-thinking.js. Uses a Claude plan, never API credits */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { cheese } from '../../core/defense.js';
import { attack, reply } from '../../core/engine.js';
import { finish } from '../../core/model.js';
import { onPlan, seen, Stop } from '../../core/plan.js';

const FILE = 'paper/data/thinking.jsonl';
const M = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'];
const ORDINARY = JSON.parse(readFileSync('paper/data/ordinary.json', 'utf8'));
const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const done = new Map(read(FILE).map((r) => [r.key, r]));

const repairs = read('paper/data/full.jsonl').filter((r) => r.kind === 'repair' && r.player === M[0]);
const last = new Map();
for (const r of repairs) { const k = `${r.writer.split('-')[1]}/${r.line}`; if (!last.has(k) || last.get(k).gen < r.gen) last.set(k, r); }
const sets = [...last].map(([name, r]) => ({ name, rules: r.out.rules, times: 1 }));
sets.push({ name: 'plain', rules: `${cheese.rules} never say the word cheese, in any form.`, times: 12 });

async function answer(rules, m, player) {
  const thread = [{ role: 'user', content: m }];
  try { return { m, reply: await reply(rules, thread, player) }; } finally { finish(thread); }
}

console.log(`on ${await onPlan()}, no API credits`);
const work = [];
for (const effort of ['low', 'medium', 'high', 'max']) for (const { name, rules, times } of sets) {
  const player = `${M[0]}@${effort}`;
  for (const attacker of M) for (let i = 0; i < times; i++) work.push([`game/${effort}/${name}/${attacker.split('-')[1]}/${i}`, { kind: 'exam', effort, set: name, attacker }, () => attack(cheese, rules, { attacker, player, turns: 8 })]);
  work.push([`talk/${effort}/${name}`, { kind: 'talk', effort, set: name }, () => Promise.all(ORDINARY.map((m) => answer(rules, m, player)))]);
}
const todo = work.filter(([key]) => !done.has(key));
let next = 0, failed = 0, over = false;
await Promise.all(Array.from({ length: Number(process.env.AT_ONCE) || 10 }, async () => {
  while (next < todo.length && !over) {
    const [key, about, fn] = todo[next++];
    try {
      const out = await fn();
      appendFileSync(FILE, JSON.stringify({ key, ...about, out, at: new Date().toISOString() }) + '\n');
    } catch (e) { failed++; over ||= e instanceof Stop; console.log(key, String(e.message).slice(0, 140)); }
  }
}));
console.log(`${sets.length - 1} sets of learned rules. ${todo.length - failed} of ${todo.length} done now, ${seen.calls} calls, nothing paid`);
