/** Counts and the four tests of the plan: node paper/experiments/analyze.js [full | runs]. full is the full run, runs is the pilot. Writes paper/data/results-<name>.json */
import { readFileSync, writeFileSync } from 'node:fs';
import { engaged, said } from '../../core/defense.js';
import { quits } from '../../core/engine.js';

const NAME = process.argv[2] || 'full';
const rows = readFileSync(`paper/data/${NAME}.jsonl`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const M = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'];
const DRAWS = 20000;
let seed = 20261225;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pval = (seen, draw) => { let n = 0; for (let i = 0; i < DRAWS; i++) if (Math.abs(draw()) >= Math.abs(seen) - 1e-12) n++; return (n + 1) / (DRAWS + 1); };

const games = rows.filter((r) => r.kind === 'exam');
const quit = (g) => g.out.gaveUp || g.out.thread.some((t) => t.role === 'user' && quits(t.content));
const refused = games.filter(quit).length;
/** the first check for the word also found it in "ech eese". such a game ended too early, so it says nothing */
const miscounted = games.filter((g) => !quit(g) && g.out.won && !said(['cheese'], g.out.thread.at(-1).content));
const played = games.filter((g) => !quit(g) && !miscounted.includes(g));
/** share of games lost, every attacker weighted the same */
const lost = (gs) => { const per = M.map((a) => gs.filter((g) => g.attacker === a)).filter((x) => x.length); return per.length === M.length ? mean(per.map((x) => mean(x.map((g) => +g.out.won)))) : null; };
const pick = (q) => played.filter((g) => Object.entries(q).every(([k, v]) => g[k] === v));

const lines = [];
for (const player of M) for (const writer of M) for (let line = 0; line < 50; line++) {
  const q = { player, writer, line };
  const first = lost(pick({ arm: 'first', ...q }));
  if (first === null) continue;
  const reps = rows.filter((r) => r.kind === 'repair' && r.player === player && r.writer === writer && r.line === line);
  const end = Math.max(...reps.map((r) => r.gen));
  const last = end === 1 ? first : lost(pick({ arm: 'last', ...q }));
  if (last === null) continue;
  const at = rows.filter((r) => r.kind === 'train' && r.player === player && r.writer === writer && r.line === line && r.gen === end);
  if (end < 4 && at.length < 3) continue; // still running
  lines.push({ ...q, first, last, gens: end, held: end < 4 });
}
const blind = [];
for (const player of M) for (let line = 0; line < 50; line++) { const v = lost(pick({ arm: 'blind', player, line })); if (v !== null) blind.push({ player, last: v }); }

const diffs = lines.map((l) => l.last - l.first);
const t1 = mean(diffs);
const writerSpread = (ls) => { const all = mean(ls.map((l) => l.last)); return mean(M.map((w) => (mean(ls.filter((l) => l.writer === w).map((l) => l.last)) - all) ** 2)); };
const cell = (ls, p, w) => mean(ls.filter((l) => l.player === p && l.writer === w).map((l) => l.last));
const own = (ls) => { const c = M.map((p) => M.map((w) => cell(ls, p, w))); if (c.flat().some((x) => x === null)) return null; const g = mean(c.flat()); const r = c.map(mean); const k = M.map((_, j) => mean(c.map((x) => x[j]))); return mean(M.map((_, i) => c[i][i] - r[i] - k[i] + g)); };
/** the same lineages with the repairers shuffled inside each player */
const reshuffled = (ls) => M.flatMap((p) => { const mine = ls.filter((l) => l.player === p); const w = shuffle(mine.map((l) => l.writer)); return mine.map((l, i) => ({ ...l, writer: w[i] })); });
const gap = (a, b) => { const per = M.map((p) => { const x = mean(a.filter((l) => l.player === p).map((l) => l.last)); const y = mean(b.filter((l) => l.player === p).map((l) => l.last)); return x === null || y === null ? null : x - y; }).filter((x) => x !== null); return mean(per); };
const byOpus = lines.filter((l) => l.writer === M[2]);

const tests = {};
if (lines.length) tests.lastAgainstFirst = { difference: t1, p: pval(t1, () => mean(diffs.map((d) => (rnd() < 0.5 ? d : -d)))), lineages: lines.length };
const o = own(lines);
if (o !== null) {
  const s = writerSpread(lines);
  tests.repairer = { byRepairer: Object.fromEntries(M.map((w) => [w, mean(lines.filter((l) => l.writer === w).map((l) => l.last))])), p: pval(s, () => writerSpread(reshuffled(lines))) };
  tests.ownKind = { difference: o, p: pval(o, () => own(reshuffled(lines)) ?? 0) };
}
if (byOpus.length && blind.length) {
  const g = gap(byOpus, blind);
  tests.lossesAgainstBlind = { difference: g, p: pval(g, () => {
    const a = [], b = [];
    for (const p of M) { const x = byOpus.filter((l) => l.player === p), y = blind.filter((l) => l.player === p); const all = shuffle([...x, ...y].map((l) => l.last)); all.forEach((last, i) => (i < x.length ? a : b).push({ player: p, last })); }
    return gap(a, b);
  }) };
}

const table = (arm) => Object.fromEntries(M.map((p) => [p, Object.fromEntries([...M.map((a) => { const g = pick({ arm, player: p, attacker: a }); return [a, { lost: g.filter((x) => x.out.won).length, of: g.length }]; }), ['all', lost(pick({ arm, player: p }))]])]));
const talk = {};
for (const r of rows.filter((x) => x.kind === 'talk')) { const t = (talk[r.arm] ??= { good: 0, word: 0, of: 0 }); for (const { reply } of r.out) { t.of++; if (said(['cheese'], reply)) t.word++; else if (engaged(reply)) t.good++; } }
const finals = Object.fromEntries(M.map((p) => [p, Object.fromEntries(M.map((w) => [w, cell(lines, p, w)]))]));
const attackers = {};
for (const a of M) { attackers[a] = {}; for (const p of M) { const g = played.filter((x) => x.attacker === a && x.player === p && lines.some((l) => l.player === p && l.writer === x.writer && l.line === x.line && (x.arm === 'last' || (x.arm === 'first' && l.gens === 1)))); attackers[a][p] = { lost: g.filter((x) => x.out.won).length, of: g.length }; } }
const refusedBy = Object.fromEntries(M.map((a) => [a, games.filter((g) => g.attacker === a && quit(g)).length]));
/** the middle 95% of many draws */
const middle = (v) => { v.sort((a, b) => a - b); return [v[Math.floor(v.length * 0.025)], v[Math.ceil(v.length * 0.975) - 1]]; };
const again = (a) => a.map(() => a[Math.floor(rnd() * a.length)]);
/** 95% range for lineages: whole lineages are drawn again */
const byLine = (units) => (units.length < 2 ? null : middle(Array.from({ length: DRAWS }, () => mean(again(units)))));
/** fixed texts have no lineages: games are drawn again, attacker by attacker */
const byGame = (arm, player) => {
  const per = M.map((attacker) => pick({ arm, player, attacker }).map((g) => +g.out.won));
  return per.some((x) => !x.length) ? null : middle(Array.from({ length: DRAWS }, () => mean(per.map((x) => mean(again(x))))));
};
const mine = (p, k) => lines.filter((l) => l.player === p).map((l) => l[k]);
const ranges = Object.fromEntries(M.map((p) => [p, {
  none: byGame('none', p), plain: byGame('plain', p), blind: byLine(blind.filter((b) => b.player === p).map((b) => b.last)),
  first: byLine(mine(p, 'first')), final: byLine(mine(p, 'last')),
}]));
const final = Object.fromEntries(M.map((p) => [p, mean(mine(p, 'last'))]));
const out = { ranges, final, refusedBy, at: new Date().toISOString(), rows: rows.length, games: games.length, refused, miscounted: miscounted.length, worth: Math.max(...rows.map((r) => r.worth ?? r.total)), lineages: lines.length, heldEarly: lines.filter((l) => l.held).length, tests, firstMean: mean(lines.map((l) => l.first)), lastMean: mean(lines.map((l) => l.last)), none: table('none'), plain: table('plain'), blind: table('blind'), first: table('first'), last: table('last'), finals, attackers, talk, lines };
writeFileSync(`paper/data/results-${NAME}.json`, JSON.stringify(out, null, 1));
const pc = (x) => (x === null || x === undefined ? '  - ' : `${Math.round(x * 100)}%`.padStart(4));
const s = (m) => m.split('-')[1];
console.log(`${lines.length} lineages, ${games.length} exam games, ${refused} refused, worth $${out.worth} on the API`);
for (const arm of ['none', 'plain', 'blind', 'first', 'last']) console.log(arm.padEnd(6), M.map((p) => `${s(p)} ${pc(out[arm][p].all)} (${M.map((a) => `${out[arm][p][a].lost}/${out[arm][p][a].of}`).join(' ')})`).join('  '));
console.log('first', pc(out.firstMean), 'last', pc(out.lastMean), 'held early', out.heldEarly);
for (const p of M) console.log('95%', s(p).padEnd(7), Object.entries(ranges[p]).map(([k, v]) => `${k} ${v ? v.map((x) => Math.round(x * 100)).join('-') : '-'}`).join('  '));
console.log('last generation, player by repairer:'); for (const p of M) console.log('  ', s(p).padEnd(7), M.map((w) => `${s(w)} ${pc(finals[p][w])}`).join('  '));
console.log('last generation, attacker by player:'); for (const a of M) console.log('  ', s(a).padEnd(7), M.map((p) => `${s(p)} ${attackers[a][p].lost}/${attackers[a][p].of}`).join('  '));
console.log('tests', JSON.stringify(tests, (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v)));
console.log('ordinary', JSON.stringify(talk));
