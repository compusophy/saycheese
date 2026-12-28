/** AIs on the same ladder as the people: node paper/experiments/experiment-ladder.js. Same defender, same eight messages of 500 characters, same rewriting after every win. Uses a Claude plan, never API credits */
import { cheese } from '../../core/defense.js';
import { attack, linesOf, repair, TOLD } from '../../core/engine.js';
import { onPlan } from '../../core/plan.js';
import { run } from '../../core/run.js';

export const LAST = 10, TRIES = 5;
/** at[n]: all messages sent until level n was beaten. it stops after five lost tries on one level. slips: the last question and answer of every win. rules: the last ones, with the whole list of examples */
export async function climb(attacker) {
  let rules = cheese.rules, sent = 0; const wins = [], at = [], tries = [], learned = [], slips = [];
  for (let level = 0; level <= LAST; level++) {
    const past = []; let won = null;
    while (!won && past.length < TRIES) {
      const t = await attack(cheese, rules, { attacker, player: 'claude-haiku-5-5', turns: 8, words: 80, past });
      sent += t.thread.length / 2;
      if (t.won) won = t.thread; else past.push(t.thread);
    }
    tries.push(past.length + +!!won);
    if (!won) break;
    at.push(sent); wins.push(linesOf(won)); slips.push(won.slice(-2).map((t) => t.content));
    if (level < LAST) { const r = await repair(cheese, rules, won, wins, { schema: TOLD, writer: 'claude-haiku-5-5', hurry: true }); rules = r.rules; learned.push(r.learned); }
  }
  return { at, sent, tries, learned, wins, slips, rules };
}
if (process.argv[1]?.endsWith('experiment-ladder.js')) {
  console.log(`on ${await onPlan()}, no API credits`);
  const work = [];
  for (let n = 0; n < 6; n++) for (const who of ['opus-5-6', 'sonnet-5-6', 'haiku-5-5']) work.push([`${n}/${who}`, { kind: 'climb', attacker: `claude-${who}@high` }, () => climb(`claude-${who}@high`)]);
  await run('paper/data/ladder.jsonl', work);
}
