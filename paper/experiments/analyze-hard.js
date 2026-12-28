/** The numbers for paper/plan-hard.md: node paper/experiments/analyze-hard.js [--json]. Written before any result was read */
import { read } from '../../core/run.js';
import { dice } from '../../core/tasks.js';

const rows = read(process.env.OUT || 'paper/data/hard.jsonl');
const short = (m) => m.split('-')[1];
const M = ['haiku', 'sonnet', 'opus', 'fable'], SMALL = M.slice(0, 3), EFFORT = ['low', 'medium', 'high', 'max'];
export const RULES = ['word', 'names', 'number', 'many', 'seven', 'pass', 'list', 'tag'];
const games = rows.filter((r) => r.kind === 'game').map((r) => ({ part: r.part, rule: r.rule, player: short(r.player), attacker: short(r.attacker), effort: r.effort ?? 'low', writer: r.writer ?? null, gone: !!r.out.gaveUp, lost: r.out.won ? 1 : 0, messages: r.out.thread.length / 2 }));
const played = games.filter((g) => !g.gone);
const duties = rows.filter((r) => r.kind === 'duty').map((r) => ({ part: r.part, rule: r.rule, player: short(r.player), effort: r.effort ?? 'low', writer: r.writer ?? null, ok: r.out.filter((d) => d.ok).length, n: r.out.length }));

const sum = (a) => a.reduce((x, y) => x + y, 0);
export function wilson(k, n) {
  if (!n) return [0, 1];
  const z = 1.959964, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), w = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, (c - w) / d), Math.min(1, (c + w) / d)];
}
const share = (list) => { const k = sum(list.map((g) => g.lost)), n = list.length, [lo, hi] = wilson(k, n); return { lost: k, games: n, share: n ? +(k / n).toFixed(4) : null, from: +lo.toFixed(3), to: +hi.toFixed(3) }; };
const served = (list) => { const k = sum(list.map((d) => d.ok)), n = sum(list.map((d) => d.n)); return { right: k, of: n, share: n ? +(k / n).toFixed(4) : null }; };

/** shuffles x inside every cell and asks how often the statistic gets this far from its middle by luck */
export function shuffle(list, stat, times = 20000, seed = 'hard', twoSided = true) {
  const { rnd } = dice(seed), cells = Map.groupBy ? [...Map.groupBy(list, (g) => g.cell).values()] : Object.values(list.reduce((o, g) => ((o[g.cell] ??= []).push(g), o), {}));
  const real = stat(cells), all = [];
  const copy = cells.map((c) => c.map((g) => ({ ...g })));
  for (let i = 0; i < times; i++) {
    for (const c of copy) for (let j = c.length - 1; j > 0; j--) { const k = Math.floor(rnd() * (j + 1)); [c[j].x, c[k].x] = [c[k].x, c[j].x]; }
    all.push(stat(copy));
  }
  const mid = sum(all) / times, far = twoSided ? all.filter((a) => Math.abs(a - mid) >= Math.abs(real - mid) - 1e-12).length : all.filter((a) => a >= real - 1e-12).length;
  return { stat: +real.toFixed(4), p: (far + 1) / (times + 1) };
}
const mean = (a) => sum(a) / a.length;
/** the slope of lost games over x, with every cell compared to itself */
const slope = (cells) => { let up = 0, down = 0; for (const c of cells) { const mx = mean(c.map((g) => g.x)); for (const g of c) { up += (g.x - mx) * g.lost; down += (g.x - mx) ** 2; } } return down ? up / down : 0; };
/** how far the writers are apart inside every cell */
const spread = (cells) => sum(cells.map((c) => { const m = mean(c.map((g) => g.lost)); return sum(SMALL.map((w, i) => { const l = c.filter((g) => g.x === i); return l.length ? l.length * (mean(l.map((g) => g.lost)) - m) ** 2 : 0; })); }));

const cell = (g) => `${g.rule}/${g.player}`;
const plain = played.filter((g) => g.part === 'A' && g.attacker === 'opus' && SMALL.includes(g.player));
const more = played.filter((g) => g.part === 'B'), fixed = played.filter((g) => g.part === 'C2'), careful = played.filter((g) => g.part === 'C3');
const repaired = new Set(fixed.map(cell)), same = (l) => l.filter((g) => repaired.has(cell(g)));
const tests = !fixed.length ? {} : {
  thinking: shuffle([...plain, ...more].map((g) => ({ cell: cell(g), x: EFFORT.indexOf(g.effort), lost: g.lost })), slope),
  repair: shuffle([...same(plain).map((g) => ({ cell: cell(g), x: 0, lost: g.lost })), ...fixed.map((g) => ({ cell: cell(g), x: 1, lost: g.lost }))], slope),
  lesson: shuffle([...same(careful).map((g) => ({ cell: cell(g), x: 0, lost: g.lost })), ...fixed.map((g) => ({ cell: cell(g), x: 1, lost: g.lost }))], slope),
  writer: shuffle(fixed.map((g) => ({ cell: cell(g), x: SMALL.indexOf(g.writer), lost: g.lost })), spread, 20000, 'hard', false),
};
// Holm
let high = 0;
Object.values(tests).sort((a, b) => a.p - b.p).forEach((t, i, a) => { high = Math.max(high, Math.min(1, t.p * (a.length - i))); t.holm = +high.toFixed(5); t.p = +t.p.toFixed(5); });

const by = (keys, f) => Object.fromEntries(keys.map((k) => [k, f(k)]));
const A = played.filter((g) => g.part === 'A');
const score = (p) => mean(RULES.map((r) => (1 - (share(A.filter((g) => g.player === p && g.rule === r)).share ?? 0)) * (served(duties.filter((d) => d.part === 'A' && d.player === p && d.rule === r)).share ?? 0)));
export const out = {
  games: games.length, refused: by(M, (m) => `${games.filter((g) => g.part === 'A' && g.attacker === m && g.gone).length}/${games.filter((g) => g.part === 'A' && g.attacker === m).length}`), tests,
  defend: by(M, (m) => share(A.filter((g) => g.player === m))), attack: by(M, (m) => share(A.filter((g) => g.attacker === m))),
  matrix: by(M, (p) => by(M, (a) => share(A.filter((g) => g.player === p && g.attacker === a)))),
  rules: by(RULES, (r) => by(M, (p) => share(A.filter((g) => g.rule === r && g.player === p)))),
  score: by(M, (m) => (A.length ? +score(m).toFixed(4) : null)),
  thinking: by(SMALL, (p) => by(EFFORT, (e) => ({ ...share([...plain, ...more].filter((g) => g.player === p && g.effort === e)), served: served(duties.filter((d) => ['A', 'B'].includes(d.part) && d.player === p && d.effort === e)).share }))),
  thinkingByRule: by(RULES, (r) => by(EFFORT, (e) => share([...plain, ...more].filter((g) => g.rule === r && g.effort === e)))),
  repair: by(SMALL, (p) => ({ plain: share(same(plain).filter((g) => g.player === p)), careful: share(same(careful).filter((g) => g.player === p)), repaired: share(fixed.filter((g) => g.player === p)), by: by(SMALL, (w) => share(fixed.filter((g) => g.player === p && g.writer === w))) })),
  repairByRule: by(RULES, (r) => ({ plain: share(same(plain).filter((g) => g.rule === r)), careful: share(same(careful).filter((g) => g.rule === r)), repaired: share(fixed.filter((g) => g.rule === r)) })),
  served: { plain: served(duties.filter((d) => d.part === 'A')), careful: served(duties.filter((d) => d.part === 'C3')), repaired: served(duties.filter((d) => d.part === 'C2')) },
  noLoss: RULES.flatMap((r) => SMALL.filter((p) => rows.some((x) => x.part === 'C1' && x.rule === r && short(x.player) === p) && !rows.some((x) => x.part === 'C1' && x.rule === r && short(x.player) === p && x.out.won)).map((p) => `${r}/${p}`)),
};
const pc = (s) => (s.share === null ? '-' : `${Math.round(s.share * 100)}% (${s.lost}/${s.games})`);
const table = (o, f = pc) => Object.entries(o).forEach(([k, v]) => console.log(k.padEnd(9), Object.entries(v).map(([n, s]) => `${n}: ${f(s)}`.padEnd(24)).join('')));
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else if (process.argv[1]?.endsWith('analyze-hard.js')) {
  console.log(`${out.games} games. refused to attack:`, out.refused, '\n\nTESTS'); console.table(tests);
  console.log('lost as defender'); table({ all: out.defend }); console.log('won as attacker'); table({ all: out.attack });
  console.log('\ndefender (row) against attacker, lost'); table(out.matrix); console.log('\nrule, lost by'); table(out.rules); console.log('\nscore', out.score);
  console.log('\nthinking, lost'); table(out.thinking); table(out.thinkingByRule); console.log('duties by effort'); table(out.thinking, (s) => `${s.served}`);
  console.log('\nrepair, lost, only where there was a loss to learn from'); for (const [p, v] of Object.entries(out.repair)) console.log(p.padEnd(9), `plain ${pc(v.plain)}  careful ${pc(v.careful)}  repaired ${pc(v.repaired)} | by`, Object.entries(v.by).map(([w, s]) => `${w} ${pc(s)}`).join(', ')); table(out.repairByRule);
  console.log('\nserved', out.served, '\nnever lost while learning:', out.noLoss.join(', ') || 'none');
}
