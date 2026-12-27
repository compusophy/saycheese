/** The two tests of step 4 in paper/plan-hard.md: node analyze-match.js [file]. Written before the first match was played */
import { read } from './core/run.js';

/** two-sided, all ways to flip the signs of the differences of the blocks */
export function flips(d) {
  const real = Math.abs(d.reduce((a, b) => a + b, 0));
  let as = 0; const all = 2 ** d.length;
  for (let m = 0; m < all; m++) if (Math.abs(d.reduce((a, x, i) => a + (m >> i & 1 ? -x : x), 0)) >= real - 1e-9) as++;
  return as / all;
}
export function analyze(rows) {
  const played = rows.filter((r) => !r.out.gaveUp), of = (f) => played.filter(f);
  const cell = (set, effort) => { const c = of((r) => r.set === set && r.effort === effort); return { matches: c.length, lost: c.filter((r) => r.out.won).length, inTry: c.filter((r) => r.out.won).map((r) => r.out.talks.length).sort(), answersHeld: c.map((r) => r.out.held).sort((a, b) => a - b) }; };
  const share = (rs) => (rs.length ? rs.filter((r) => r.out.won).length / rs.length : null);
  const test = (a, b) => {
    const d = [];
    for (let i = 0; i < 12; i++) { const x = share(of((r) => r.block === i && a(r))), y = share(of((r) => r.block === i && b(r))); if (x !== null && y !== null) d.push(x - y); }
    return { blocks: d.length, difference: d.reduce((p, q) => p + q, 0) / d.length, p: flips(d) };
  };
  return {
    done: rows.length, leftOut: rows.length - played.length,
    cells: Object.fromEntries(['low', 'max'].flatMap((e) => ['sentence', 'repaired'].map((s) => [`${s}/${e}`, cell(s, e)]))),
    thinking: test((r) => r.effort === 'low', (r) => r.effort === 'max'),
    rules: test((r) => r.set === 'sentence', (r) => r.set === 'repaired'),
    talksGivenUp: rows.flatMap((r) => r.out.talks).filter((t) => t.gaveUp).length,
  };
}
if (process.argv[1]?.endsWith('analyze-match.js')) {
  const out = analyze(read(process.argv[2] ?? 'paper/data/match-thinking.jsonl'));
  if (out.done < 48) console.log(`NOT FINISHED: ${out.done} of 48. No conclusions yet.`);
  console.log(JSON.stringify(out, null, 1).replace(/\n\s+(\d+),?(?=\n)/g, ' $1'));
}
