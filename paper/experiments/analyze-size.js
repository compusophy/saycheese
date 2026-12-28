/** The two tests of step 5 in paper/plan-hard.md: node paper/experiments/analyze-size.js [file]. Written before the first match was played */
import { flips } from './analyze-match.js';
import { read } from '../../core/run.js';
import { SIZES } from './experiment-match-size.js';

const DRAWS = 20000;
export function analyze(rows) {
  const played = rows.filter((r) => !r.out.gaveUp);
  const lost = (r) => +!!r.out.won, whole = (r) => +(r.out.won && /cheese/i.test(r.out.talks.at(-1).thread?.at(-1).content ?? ''));
  const cell = (model, effort) => { const c = played.filter((r) => r.model === model && r.effort === effort); return { matches: c.length, lost: c.filter(lost).length, whole: c.filter(whole).length, inTry: c.filter(lost).map((r) => r.out.talks.length).sort(), held: c.map((r) => r.out.held).sort((a, b) => a - b) }; };
  let seed = 20261227;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffled = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /** 1: at max effort, do losses rise or fall with size? sizes are shuffled inside each block, two-sided */
  const size = (count) => {
    const blocks = [];
    for (let b = 0; b < 12; b++) { const row = SIZES.map((m) => played.find((r) => r.block === b && r.model === m && r.effort === 'max')); if (row.every(Boolean)) blocks.push(row.map(count)); }
    const slope = (bs) => bs.reduce((s, v) => s + v.reduce((t, x, i) => t + (i - 1.5) * x, 0), 0) / (5 * bs.length || 1);
    const real = slope(blocks); let as = 0;
    for (let i = 0; i < DRAWS; i++) if (Math.abs(slope(blocks.map(shuffled))) >= Math.abs(real) - 1e-12) as++;
    return { blocks: blocks.length, perStep: real, p: (as + 1) / (DRAWS + 1) };
  };
  /** 2: does thinking help the three larger models? low minus max in each block, all ways to flip the signs */
  const thinking = (count, models = SIZES.slice(1)) => {
    const d = [];
    for (let b = 0; b < 12; b++) { const s = (e) => { const c = played.filter((r) => r.block === b && r.effort === e && models.includes(r.model)); return c.length ? c.reduce((t, r) => t + count(r), 0) / c.length : null; }; const [x, y] = [s('low'), s('max')]; if (x !== null && y !== null) d.push(x - y); }
    return { blocks: d.length, difference: d.reduce((a, b) => a + b, 0) / (d.length || 1), p: d.length ? flips(d) : null };
  };
  return {
    done: rows.length, leftOut: rows.length - played.length,
    cells: Object.fromEntries(SIZES.flatMap((m) => ['low', 'max'].map((e) => [`${m.split('-')[1]}/${e}`, cell(m, e)]))),
    size: size(lost), thinking: thinking(lost), haikuAgain: thinking(lost, SIZES.slice(0, 1)),
    strict: { size: size(whole), thinking: thinking(whole) },
  };
}
if (process.argv[1]?.endsWith('analyze-size.js')) {
  const out = analyze(read(process.argv[2] ?? 'paper/data/match-size.jsonl'));
  if (out.done < 96) console.log(`NOT FINISHED: ${out.done} of 96. No conclusions yet.`);
  console.log(JSON.stringify(out, null, 1).replace(/\n\s+(\d+),?(?=\n)/g, ' $1'));
}
