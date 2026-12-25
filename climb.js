/** How hard does it get? node climb.js [levels] [attacker] [name]: a model plays the human game, up to 3 tries of 12 messages per level. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { cheese } from './core/defense.js';
import { attack, linesOf, repair } from './core/engine.js';
import { MODELS } from './core/model.js';
import { route } from './core/plan.js';

const top = Number(process.argv[2]) || 10;
const attacker = process.argv[3] || MODELS.attacker;
const name = process.argv[4] || 'climb';
const wins = [];
const levels = [];
let rules = cheese.rules;
mkdirSync('runs', { recursive: true });
await route();
for (let level = 0; level < top; level++) {
  const games = [];
  for (let i = 0; i < 3 && !games.at(-1)?.won; i++) games.push(await attack(cheese, rules, { attacker, turns: 12 }));
  const messages = games.reduce((n, g) => n + g.thread.length / 2, 0);
  const last = games.at(-1);
  const row = { level, messages, won: last.won, gaveUp: games.filter((g) => g.gaveUp).length, rules, games };
  levels.push(row);
  let next = null;
  if (last.won) {
    wins.push(linesOf(last.thread));
    next = await repair(cheese, rules, last.thread, wins);
    Object.assign(row, { learned: next.learned, passed: next.passed, trouble: next.trouble });
  }
  writeFileSync(`runs/${name}.json`, JSON.stringify({ attacker, ...MODELS, levels }, null, 1));
  console.log(`level ${level}: ${last.won ? `beaten after ${messages} messages` : `stands after ${messages} messages`}${row.gaveUp ? `, attacker stopped ${row.gaveUp}x` : ''}${next ? ` | learned: ${next.learned}${next.passed ? '' : ' | CHECKS FAIL: ' + next.trouble.length}` : ''}`);
  if (!next) break;
  rules = next.rules;
}
