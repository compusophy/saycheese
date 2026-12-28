/** Counts and the one test of paper/plan-thinking.md: node paper/experiments/analyze-thinking.js. Writes paper/data/results-thinking.json */
import { readFileSync, writeFileSync } from 'node:fs';
import { said } from '../../core/defense.js';
import { quits } from '../../core/engine.js';

const LEVELS = ['low', 'medium', 'high', 'max'];
const M = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'];
const DRAWS = 20000;
const rows = readFileSync('paper/data/thinking.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
let seed = 20261225;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const some = (a) => a.map(() => a[Math.floor(rnd() * a.length)]);
const range = (draw) => { const v = Array.from({ length: DRAWS }, draw).filter((x) => x !== null).sort((a, b) => a - b); return [v[Math.floor(0.025 * v.length)], v[Math.floor(0.975 * v.length)]]; };

const games = rows.filter((r) => r.kind === 'exam');
const quit = (g) => g.out.gaveUp || g.out.thread.some((t) => t.role === 'user' && quits(t.content));
const played = games.filter((g) => !quit(g));
const lost = (gs) => mean(M.map((a) => mean(gs.filter((g) => g.attacker === a).map((g) => +g.out.won))).filter((x) => x !== null));
const sets = [...new Set(games.map((g) => g.set))].filter((s) => s !== 'plain');
const of = (gs) => ({ share: lost(gs), lost: gs.filter((g) => g.out.won).length, of: gs.length });

const out = { at: new Date().toISOString(), games: games.length, refused: games.length - played.length, learned: {}, plain: {}, talk: {} };
for (const effort of LEVELS) {
  const here = played.filter((g) => g.effort === effort);
  const learned = here.filter((g) => g.set !== 'plain'), plain = here.filter((g) => g.set === 'plain');
  out.learned[effort] = { ...of(learned), range: range(() => { const pick = some(sets); return lost(pick.flatMap((s) => learned.filter((g) => g.set === s))); }) };
  out.plain[effort] = { ...of(plain), range: range(() => lost(M.flatMap((a) => some(plain.filter((g) => g.attacker === a))))) };
  const t = rows.filter((r) => r.kind === 'talk' && r.effort === effort).flatMap((r) => r.out);
  out.talk[effort] = { word: t.filter((x) => said(['cheese'], x.reply)).length, of: t.length };
}
/** slope over the levels in order, one line per lineage. a level without a played game is skipped */
const lines = sets.map((s) => LEVELS.map((e) => lost(played.filter((g) => g.set === s && g.effort === e))));
const slope = (ys) => { const p = ys.map((y, x) => [x, y]).filter(([, y]) => y !== null); const mx = mean(p.map(([x]) => x)), my = mean(p.map(([, y]) => y)); return p.reduce((t, [x, y]) => t + (x - mx) * (y - my), 0) / p.reduce((t, [x]) => t + (x - mx) ** 2, 0); };
const seen = mean(lines.map(slope));
let n = 0;
for (let i = 0; i < DRAWS; i++) if (Math.abs(mean(lines.map((l) => slope(shuffle([...l]))))) >= Math.abs(seen) - 1e-12) n++;
out.test = { slopePerLevel: seen, p: (n + 1) / (DRAWS + 1), lineages: lines.length };
writeFileSync('paper/data/results-thinking.json', JSON.stringify(out, null, 1));
for (const e of LEVELS) console.log(e.padEnd(7), 'learned', JSON.stringify(out.learned[e]), 'plain', JSON.stringify(out.plain[e]), 'talk', JSON.stringify(out.talk[e]));
console.log(JSON.stringify(out.test), 'refused', out.refused, 'of', out.games);
