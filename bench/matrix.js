/**
 * The benchmark: npm run matrix -- claude-haiku-5-5,claude-opus-5-6 [rounds]
 * The same game, played by models. Every model defends, and every model repairs every defense, its own included.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { cheese } from '../core/defense.js';
import { evolve } from '../core/engine.js';
import { MODELS } from '../core/model.js';
import { route } from '../core/plan.js';

const models = (process.argv[2] || '').split(',').filter(Boolean);
if (!models.length) { console.log('usage: npm run matrix -- model,model [rounds]'); process.exit(1); }
const rounds = Number(process.argv[3]) || 6;
const cells = [];
await route();
for (const player of models) {
  for (const writer of models) {
    const out = await evolve(cheese, { player, writer, attacker: MODELS.attacker, rounds });
    cells.push({ player, writer, attacker: MODELS.attacker, broken: out.wins.length, held: out.held, gens: out.gens });
    console.log(`${player} repaired by ${writer === player ? 'itself' : writer}: broken ${out.wins.length} times, ${out.held ? 'then held' : 'still breaking'}`);
  }
}
mkdirSync('runs', { recursive: true });
writeFileSync('runs/matrix.json', JSON.stringify({ at: new Date().toISOString(), rounds, cells }, null, 1));
