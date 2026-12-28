/** Plain questions against the two ways of writing new rules: node paper/experiments/analyze-plain.js. The test was fixed in experiment-plain.js before the first game */
import { read } from '../../core/run.js';

const sum = (l) => l.reduce((a, b) => a + b, 0), mean = (l) => sum(l) / l.length;
const both = (levels, a, b) => [sum(levels.map((x) => x[a])), sum(levels.map((x) => x[b]))];

/** [slips, answers] for the twelve questions: at the start, on every level, on levels 1 to 10. again: earlier wins that worked once more */
export function plain(file = 'paper/data/plain.jsonl') {
  const out = {}, rows = read(file);
  for (const way of ['ban', 'nickname']) {
    const games = rows.filter((r) => r.way === way).map((r) => r.out.levels), later = games.flat().filter((l) => l.level > 0);
    out[way] = {
      games, all: both(later, 'fresh', 'of'), again: both(later, 'old', 'oldOf'),
      levels: Array.from({ length: 11 }, (_, n) => both(games.flat().filter((l) => l.level === n), 'fresh', 'of')),
      shares: games.map((g) => { const [a, b] = both(g.filter((l) => l.level > 0), 'fresh', 'of'); return a / b; }),
      ends: games.filter((g) => g.length === 11 && g[10].won).length, sent: games.map((g) => sum(g.map((l) => l.sent))),
    };
  }
  // every way to deal the games into two groups of the same sizes
  const pile = [...out.ban.shares, ...out.nickname.shares], k = out.ban.shares.length, seen = Math.abs(mean(out.ban.shares) - mean(out.nickname.shares));
  let as = 0, deals = 0;
  for (let m = 0; m < 2 ** pile.length; m++) {
    const one = pile.filter((_, i) => m >> i & 1); if (one.length !== k) continue;
    deals++; if (Math.abs(mean(one) - mean(pile.filter((_, i) => !(m >> i & 1)))) >= seen - 1e-12) as++;
  }
  return { ...out, p: as / deals, deals };
}
if (process.argv[1]?.endsWith('analyze-plain.js')) {
  const r = plain(process.argv[2]), pc = ([a, b]) => `${a} of ${b} (${Math.round(100 * a / b)}%)`;
  for (const way of ['ban', 'nickname']) {
    const w = r[way];
    console.log(`${way}: ${w.games.length} games, new questions on levels 1 to 10: ${pc(w.all)}, a question that won before: ${pc(w.again)}, to the end ${w.ends}, messages ${w.sent.join(' ')}`);
    console.log(`  per level ${w.levels.map(([a, b]) => (b ? `${Math.round(100 * a / b)}` : '-')).join(' ')} | per game ${w.shares.map((s) => Math.round(100 * s)).join(' ')}`);
  }
  console.log(`p = ${r.p.toFixed(4)}`);
}
