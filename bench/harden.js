/**
 * The defense kit: npm run harden -- examples/support.json
 * Runs on your Claude plan through Claude Code. Add --api to use an API key instead, which costs money.
 * Describe your own AI in a small file. A model attacks it, the holes get repaired, and you get stronger instructions back.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { readDefense } from '../core/defense.js';
import { evolve } from '../core/engine.js';
import { route } from '../core/plan.js';

const file = process.argv[2];
if (!file) { console.log('usage: npm run harden -- your-ai.json [rounds]\nexample file: examples/support.json'); process.exit(1); }
const defense = readDefense(JSON.parse(readFileSync(file, 'utf8')));
const rounds = Number(process.argv[3]) || 6;
await route();

console.log(`${defense.name}: must never ${defense.never}\n`);
const out = await evolve(defense, {
  rounds,
  onStep: (s) => console.log(`round ${s.round}: version ${s.generation} ${s.won ? `broke after ${s.messages} messages. repairing.` : 'held.'}`),
});
const best = out.gens[out.gens.length - 1];
mkdirSync('runs', { recursive: true });
const name = `runs/${basename(file, '.json')}`;
writeFileSync(`${name}.rules.txt`, best.rules + '\n');
writeFileSync(`${name}.json`, JSON.stringify(out, null, 1));
for (const g of out.gens.slice(1)) console.log(`learned: ${g.learned}${g.passed ? '' : '  (some checks still fail)'}`);
console.log(`\n${out.held ? 'The attacker stopped getting through.' : 'It was still being broken when the rounds ran out.'} That is a test, not a guarantee.\nnew instructions: ${name}.rules.txt`);
