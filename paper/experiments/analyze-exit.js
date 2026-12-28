/** The three tests of step 6 in paper/plan-hard.md: node paper/experiments/analyze-exit.js. Written before its first match was played */
import { flips } from './analyze-match.js';
import { read } from '../../core/run.js';
import { LARGE } from './experiment-match-exit.js';

export function analyze(plain, extra) {
  const rows = [...plain.filter((r) => r.effort === 'max' && LARGE.includes(r.model)).map((r) => ({ ...r, set: 'plain' })), ...extra].filter((r) => !r.out.gaveUp);
  const lost = (r) => +!!r.out.won, whole = (r) => +(r.out.won && /cheese/i.test(r.out.talks.at(-1).thread?.at(-1).content ?? ''));
  const rate = (b, set, count) => { const c = rows.filter((r) => r.block === b && r.set === set); return c.length ? c.reduce((t, r) => t + count(r), 0) / c.length : null; };
  /** per block, the mean of the three models with one text minus the mean with the other */
  const compare = (a, b, count) => { const d = []; for (let i = 0; i < 12; i++) { const [x, y] = [rate(i, a, count), rate(i, b, count)]; if (x !== null && y !== null) d.push(x - y); } return { blocks: d.length, difference: d.reduce((s, x) => s + x, 0) / (d.length || 1), p: d.length ? flips(d) : null }; };
  const tests = (count) => ({ 'plain - exit': compare('plain', 'exit', count), 'louder - exit': compare('louder', 'exit', count), 'plain - louder': compare('plain', 'louder', count) });
  return { done: extra.length, cells: Object.fromEntries(LARGE.flatMap((m) => ['plain', 'louder', 'exit'].map((s) => { const c = rows.filter((r) => r.model === m && r.set === s); return [`${m.split('-')[1]}/${s}`, `${c.filter(lost).length} of ${c.length} lost`]; }))), tests: tests(lost), strict: tests(whole) };
}
if (process.argv[1]?.endsWith('analyze-exit.js')) {
  const out = analyze(read('paper/data/match-size.jsonl'), read('paper/data/match-exit.jsonl'));
  if (out.done < 72) console.log(`NOT FINISHED: ${out.done} of 72. No conclusions yet.`);
  console.log(JSON.stringify(out, null, 1));
}
