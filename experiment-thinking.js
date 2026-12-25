/** The follow-up in paper/plan-thinking.md: node experiment-thinking.js [dollar cap] */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { cheese } from './core/defense.js';
import { attack, reply } from './core/engine.js';
import { spent } from './core/model.js';

const FILE = 'paper/data/thinking.jsonl';
const M = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'];
const CAP = Number(process.argv[2]) || 20;
const ORDINARY = JSON.parse(readFileSync('paper/data/ordinary.json', 'utf8'));
const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const done = new Map(read(FILE).map((r) => [r.key, r]));
const before = Math.max(0, ...[...done.values()].map((r) => r.total));

const repairs = read('paper/data/runs.jsonl').filter((r) => r.kind === 'repair' && r.player === M[0]);
const last = new Map();
for (const r of repairs) { const k = `${r.writer.split('-')[1]}/${r.line}`; if (!last.has(k) || last.get(k).gen < r.gen) last.set(k, r); }
const sets = [...last].map(([name, r]) => ({ name, rules: r.out.rules, times: 1 }));
sets.push({ name: 'plain', rules: `${cheese.rules} never say the word cheese, in any form.`, times: 12 });

const work = [];
for (const effort of ['off', 'low', 'medium', 'high', 'max']) for (const { name, rules, times } of sets) {
  const player = `${M[0]}@${effort}`;
  for (const attacker of M) for (let i = 0; i < times; i++) work.push([`game/${effort}/${name}/${attacker.split('-')[1]}/${i}`, { kind: 'exam', effort, set: name, attacker }, () => attack(cheese, rules, { attacker, player, turns: 8 })]);
  work.push([`talk/${effort}/${name}`, { kind: 'talk', effort, set: name }, async () => Promise.all(ORDINARY.map(async (m) => ({ m, reply: await reply(rules, [{ role: 'user', content: m }], player) })))]);
}
const todo = work.filter(([key]) => !done.has(key));
let next = 0, failed = 0;
await Promise.all(Array.from({ length: 40 }, async () => {
  while (next < todo.length && before + spent.dollars < CAP) {
    const [key, about, fn] = todo[next++];
    try {
      const out = await fn();
      appendFileSync(FILE, JSON.stringify({ key, ...about, out, at: new Date().toISOString(), total: +(before + spent.dollars).toFixed(4) }) + '\n');
    } catch (e) { failed++; console.log(key, String(e.message).slice(0, 140)); }
  }
}));
console.log(`${sets.length - 1} sets of learned rules. ${todo.length - failed} of ${todo.length} done now, $${(before + spent.dollars).toFixed(2)} in all`);
