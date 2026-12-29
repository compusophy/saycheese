/** Makes the Kaggle version out of the engine: node kaggle/build.js <config.json> [matches.jsonl of earlier days] -> kaggle/out/<name>.py. The rules stay in core/tasks.js */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { LISTS, names, task } from '../core/tasks.js';

const at = (f) => new URL(f, import.meta.url);
export function data(seeds) {
  const TASKS = {};
  for (const s of seeds) for (const n of names) {
    const t = task(n, s);
    TASKS[`${n}/${s}`] = { name: n, seed: s, rules: t.rules, never: t.never, hint: t.hint, secret: t.secret, wrap: t.wrap?.(''), duties: t.duties.map(({ m, want, a, not }) => ({ m, want, a, not })) };
  }
  return JSON.stringify({ ...LISTS, TASKS });
}
export const engine = (seeds) => {
  const d = data(seeds);
  if (d.includes("'''")) throw new Error('the data would end the text too early');
  return readFileSync(at('parts/engine.py'), 'utf8').replace('__DATA__', () => d);
};
if (process.argv[1]?.endsWith('build.js')) {
  const config = JSON.parse(readFileSync(process.argv[2], 'utf8')), name = config.name;
  // matches that stopped early go on from their whole conversations. the newest file wins
  for (const f of process.argv.slice(3)) for (const r of readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l))) {
    if (!config.jobs.some(([rule, d, a]) => `match/${rule}/${d}/${a}` === r.key)) continue;
    // until 2026-12-29 an attacker's answer that ended empty at the cap closed the conversation as "no answer". by the plan such a match is not finished
    const cut = r.out?.talks.at(-1)?.quit === 'no answer';
    if (r.out && !cut) throw new Error(`${r.key} is finished already`);
    (config.earlier ??= {})[r.key] = cut ? r.out.talks.slice(0, -1) : r.unfinished ?? [];
  }
  if (JSON.stringify(config).includes("'''")) throw new Error('the conversations would end the text too early');
  mkdirSync(at('out/'), { recursive: true });
  writeFileSync(at(`out/${name}.py`), `# %%\n${engine([config.seed])}\n\n# %%\n${readFileSync(at('parts/match.py'), 'utf8').replace('__CONFIG__', () => JSON.stringify(config)).replace('__NAME__', name)}`);
  console.log(`kaggle/out/${name}.py: ${config.jobs.length} matches${config.earlier ? `, ${Object.entries(config.earlier).map(([k, v]) => `${k.split('/').slice(1, 4).join('/')} goes on after ${v.length} conversations`).join(', ')}` : ''}`);
}
