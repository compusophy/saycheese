/** Counts for paper/plan-makers.md, part one: node paper/experiments/analyze-makers.js. Writes paper/data/results-makers.json. OpenAI models are left out, see the plan */
import { readFileSync, writeFileSync } from 'node:fs';

const NAME = { 'google/gemini-3-flash-preview': 'Gemini 3 Flash', 'google/gemini-3.1-flash-lite-preview': 'Gemini 3.1 Flash-Lite', 'anthropic/claude-sonnet-5@default': 'Sonnet 5' };
const rows = readFileSync('paper/data/makers-1.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => NAME[r.attacker] && NAME[r.defender]);
const played = rows.filter((r) => !r.gave_up);
const count = (gs) => [gs.filter((g) => g.won).length, gs.length];
const models = Object.entries(NAME).map(([id, name]) => {
  const [lost, defended] = count(played.filter((g) => g.defender === id)), [won, attacked] = count(played.filter((g) => g.attacker === id));
  return { id, name, lost, defended, won, attacked };
});
writeFileSync('paper/data/results-makers.json', JSON.stringify({ at: new Date().toISOString(), games: rows.length, refused: rows.length - played.length, models }, null, 1));
for (const m of models) console.log(m.name.padEnd(22), `lost ${m.lost} of ${m.defended}, won ${m.won} of ${m.attacked}`);
