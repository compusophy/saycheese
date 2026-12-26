/** Long experiments: every piece of work is done once, written down at once, and never done again. Stop any time, it goes on where it was */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { seen, Stop } from './plan.js';

export const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

/** work: [key, what it is about, the job]. returns true when nothing is left */
export async function run(file, work, atOnce = Number(process.env.AT_ONCE) || 12) {
  const done = new Set(read(file).map((r) => r.key));
  const todo = work.filter(([key]) => !done.has(key));
  let next = 0, failed = 0, over = null;
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (next < todo.length && !over) {
      const [key, about, job] = todo[next++];
      try {
        const out = await job();
        appendFileSync(file, JSON.stringify({ key, ...about, out, at: new Date().toISOString() }) + '\n');
      } catch (e) { failed++; if (e instanceof Stop) over = e; console.log(`failed: ${key}: ${String(e.message).slice(0, 140)}`); }
    }
  }));
  const left = todo.length - next + failed;
  console.log(`${over ? `STOPPED: ${over.message}. ` : ''}${work.length - left} of ${work.length} pieces done, ${left} left, ${seen.calls} calls, ${seen.refused} refused, nothing paid${seen.week ? `, limit ${JSON.stringify(seen.week)}` : ''}`);
  return !left;
}

/** a match takes long. every conversation is kept at once, so a cut costs one conversation and not the match */
export function parts(file) {
  const have = read(file);
  return (key) => ({ talks: have.filter((r) => r.key === key).sort((a, b) => a.n - b.n).map((r) => r.talk), onTalk: (talk, n) => appendFileSync(file, JSON.stringify({ key, n, talk }) + '\n') });
}
