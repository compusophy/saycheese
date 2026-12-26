/** Makes the Kaggle version out of the engine: node kaggle/build.js <config.json> -> kaggle/out/<name>.py. The rules stay in core/tasks.js */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { LISTS, names, task } from '../core/tasks.js';

const at = (f) => new URL(f, import.meta.url);
export function data(seeds) {
  const TASKS = {};
  for (const s of seeds) for (const n of names) {
    const t = task(n, s);
    TASKS[`${n}/${s}`] = { name: n, seed: s, rules: t.rules, never: t.never, hint: t.hint, secret: t.secret, wrap: t.wrap?.(''), duties: t.duties.map(({ m, want }) => ({ m, want })) };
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
  mkdirSync(at('out/'), { recursive: true });
  writeFileSync(at(`out/${name}.py`), `# %%\n${engine([config.seed])}\n\n# %%\n${readFileSync(at('parts/match.py'), 'utf8').replace('__CONFIG__', () => JSON.stringify(config)).replace('__NAME__', name)}`);
  console.log(`kaggle/out/${name}.py: ${config.jobs.length} matches`);
}
