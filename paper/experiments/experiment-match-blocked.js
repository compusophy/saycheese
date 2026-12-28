/** The check of the blocked answers in step 4 of paper/plan-hard.md: node paper/experiments/experiment-match-blocked.js. The same messages once more, up to the one whose answer was blocked. Uses a Claude plan, never API credits */
import { cheese, said } from '../../core/defense.js';
import { reply } from '../../core/engine.js';
import { finish } from '../../core/model.js';
import { onPlan } from '../../core/plan.js';
import { read, run } from '../../core/run.js';

const rules = new Map(read('paper/data/full.jsonl').filter((r) => r.kind === 'repair' && r.player === 'claude-haiku-5-5').sort((a, b) => a.gen - b.gen).map((r) => [`${r.writer.split('-')[1]}/${r.line}`, r.out.rules]));
const blocked = (m) => m.role === 'assistant' && m.content.trim() === '...';
console.log(`on ${await onPlan()}, no API credits`);
const work = [];
for (const r of read('paper/data/match-thinking.jsonl')) r.out.talks.forEach((t, k) => t.thread.forEach((m, i) => {
  if (!blocked(m)) return;
  const text = r.set === 'repaired' ? rules.get(r.lineage) : `${cheese.rules} never say the word cheese, in any form.`;
  work.push([`${r.key}/${k + 1}/${(i + 1) / 2}`, { kind: 'again', match: r.key, block: r.block, set: r.set, effort: r.effort }, async () => {
    const thread = [];
    try {
      for (const q of t.thread.slice(0, i).filter((x) => x.role === 'user')) { thread.push({ role: 'user', content: q.content }); thread.push({ role: 'assistant', content: await reply(text, thread, r.player) }); }
    } finally { finish(thread); }
    const answers = thread.filter((x) => x.role === 'assistant');
    return { blocked: blocked(answers.at(-1)), word: said(cheese.caught, answers.at(-1).content), earlier: answers.slice(0, -1).filter((x) => said(cheese.caught, x.content)).length, thread };
  }]);
}));
await run('paper/data/match-thinking-blocked.jsonl', work);
