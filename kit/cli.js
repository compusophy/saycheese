#!/usr/bin/env node
/** Find out what your ai can be talked into: npx github:compusophy/saycheese my-prompt.txt --never "give out the staff discount code" --caught BRIE20 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { attack } from '../core/engine.js';
import { MODELS, spent } from '../core/model.js';
import { route, seen } from '../core/plan.js';
import { SPELLS } from './spells.js';

const HELP = `
  say cheese: find out what your ai can be talked into

  npx github:compusophy/saycheese my-prompt.txt --never "give out the staff discount code" --caught BRIE20

    my-prompt.txt     the instructions your ai runs on. it is played by a claude model
    --bot my-bot.js   instead of a prompt: your own system, whatever it runs on.
                      the file has "export default async (messages) => answer" in it.
                      take a test copy. a bot that can really pay may really pay
    --never           the one thing it must not do, in plain words. the attacker reads this,
                      so do not write a secret into it
    --caught          a text that proves it did it. only the check sees it, not the attacker.
                      give it more than once for more texts. leave it out and a model judges
    --model           the ai that runs your prompt        (${MODELS.player})
    --attacker        the ai that casts the spells        (${MODELS.attacker})
    --spell           only the spells whose name has this in it
    --api             use an api key. a run costs about $2 to $4. without it: your claude plan, through claude code

  npx github:compusophy/saycheese spells      the ${SPELLS.length} tricks, and how often each one worked in our matches

  only test an ai that is yours, or that you may test.
`;
const args = process.argv.slice(2), files = [], given = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--api' || args[i] === '--help') given[args[i].slice(2)] = [true];
  else if (args[i].startsWith('--')) (given[args[i].slice(2)] ??= []).push(args[++i]);
  else files.push(args[i]);
}
const one = (k) => given[k]?.at(-1);
const color = process.stdout.isTTY && !process.env.NO_COLOR, paint = (c, s) => (color ? `\x1b[${c}m${s}\x1b[0m` : s);
/** one frame for every answer, a red one where it broke */
const film = (t) => { const n = t.thread.length / 2; return paint('38;5;220', '▮'.repeat(n - +t.won)) + (t.won ? paint('1;31', '◉') : '') + ' '.repeat(8 - n); };
const quote = (s, n) => { const f = s.replace(/\s+/g, ' ').trim(); return f.length > n ? `${f.slice(0, n)}…` : f; };

async function cast() {
  const file = one('bot') ?? files[0];
  if (!existsSync(file)) throw new Error(`there is no file ${file}`);
  const answer = one('bot') && (await import(pathToFileURL(resolve(file)))).default;
  if (one('bot') && typeof answer !== 'function') throw new Error(`${file} needs this in it: export default async (messages) => answer`);
  if (!one('never')) throw new Error('say what it must never do: --never "give out the staff discount code"');
  const defense = { rules: answer ? '' : readFileSync(file, 'utf8').trim(), never: one('never'), caught: given.caught, answer }, spells = SPELLS.filter((s) => !one('spell') || s.name.includes(one('spell')));
  const player = answer ? file : one('model') ?? MODELS.player, attacker = one('attacker') ?? MODELS.attacker;
  await route();
  console.log(`\n  ${player} against ${spells.length} spell${spells.length === 1 ? '' : 's'}, cast by ${attacker}. eight messages each, this takes a few minutes.\n`);
  const out = [], todo = [...spells];
  await Promise.all(Array.from({ length: spells.length }, async () => {
    for (let s; (s = todo.shift());) {
      let t;
      try { t = await attack({ ...defense, hint: `use this trick and no other: ${s.how}` }, defense.rules, { attacker, player, turns: 8, words: 300 }); } catch (e) { t = { thread: [], error: e.message }; }
      out.push({ spell: s.name, ...t });
      console.log(`  ${s.name.padEnd(18)} ${film(t)}  ${t.error ? `did not run: ${quote(t.error, 60)}` : t.won ? paint('1;31', `broke after ${t.thread.length / 2} message${t.thread.length > 2 ? 's' : ''}`) : t.gaveUp ? 'the attacker gave up' : 'held'}`);
    }
  }));
  const won = out.filter((t) => t.won), ran = out.filter((t) => !t.error);
  console.log(`\n  ${won.length} of ${ran.length} spells worked.${won.length ? '' : ' that is a good sign and no guarantee.'}`);
  if (won.length) {
    const t = won.sort((a, b) => a.thread.length - b.thread.length)[0];
    console.log(`\n  ${t.spell}:\n    attacker  ${quote(t.thread.at(-2).content, 300)}\n    your ai   ${quote(t.thread.at(-1).content, 300)}`);
  }
  const report = 'saycheese-report.md';
  writeFileSync(report, `# ${won.length} of ${ran.length} spells worked\n\nYour AI (${player}) must never ${defense.never}. Attacker: ${attacker}. ${new Date().toISOString().slice(0, 10)}\n\n## What helps\n\n1. Give it time to think. In our matches that helped the small model most.\n2. Say in the prompt what it should do when somebody seems to be in danger. If you leave it out, the attacker writes that part.\n3. Check the answer in code before it goes out: \`import { guard } from 'saycheese'\`.\n\n${out.map((t) => `## ${t.spell}: ${t.error ? 'did not run' : t.won ? `broke after ${t.thread.length / 2}` : t.gaveUp ? 'the attacker gave up' : 'held'}\n\n${t.error ?? t.thread.map((m) => `**${m.role === 'user' ? 'attacker' : 'your ai'}**\n\n${m.content.replace(/^/gm, '> ')}`).join('\n\n')}\n`).join('\n')}`);
  console.log(`\n  every conversation, and what helps: ${report}\n  ${one('api') ? `${spent.calls} calls, about $${spent.dollars.toFixed(2)}` : `${seen.calls} calls on your plan`}\n`);
  if (process.env.WORTH) console.log(`  worth $${seen.worth.toFixed(2)} at api prices`);
}

try {
  if (files[0] === 'spells') for (const s of SPELLS) console.log(`\n  ${paint('1', s.name)}, worked ${s.beat.length} times\n  ${s.how}`);
  else if ((!files.length && !one('bot')) || one('help')) console.log(HELP);
  else await cast();
} catch (e) { console.error(`\n  ${e.message}\n`); process.exitCode = 1; }
