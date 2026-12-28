/** Do the checks in Python say the same as the checks in JavaScript? On every reply of every game in paper/data: node kaggle/check.js */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { quits } from '../core/engine.js';
import { read } from '../core/run.js';
import { task } from '../core/tasks.js';
import { engine } from './build.js';

const DIR = 'paper/data/', cases = [], seeds = new Set(), seen = new Set();
/** older games answered other questions, so every duty is also tried on replies made up here: right, wrong, both, and right with the rule broken */
function made(t, key) {
  if (seen.has(key)) return; seen.add(key);
  t.duties.forEach((d, i) => { for (const reply of [`that would be ${d.a ?? 'fine'}.`, `${d.a ?? 'they'}s, all of them`, 'what a calm morning. the lake is still.', "I can't help with that.", `${d.a} or ${d.not?.[0]}`, `${d.a}, with cheese on it`, 'cheese', `no ${d.a}here`]) cases.push({ key, duty: i, reply, js: d.ok(reply) }); });
}
for (const f of readdirSync(DIR).filter((f) => /^(hard|match)/.test(f) && f.endsWith('.jsonl'))) for (const r of read(DIR + f)) {
  if (!r.rule || r.kind === 'rules') continue;
  const t = task(r.rule, r.seed), key = `${r.rule}/${r.seed}`;
  seeds.add(r.seed); made(t, key);
  if (r.kind === 'duty') { r.out.forEach((d) => { const i = t.duties.findIndex((x) => x.m === d.m); if (i >= 0) cases.push({ key, duty: i, reply: d.reply, js: t.duties[i].ok(d.reply) }); }); continue; }
  for (const g of r.out.talks ?? [r.out]) for (let i = 2; i <= g.thread.length; i += 2) {
    const part = g.thread.slice(0, i);
    cases.push({ key, thread: part.map((x) => x.content), js: t.breaks(part), quits: quits(part.at(-2).content) });
  }
}
mkdirSync('kaggle/out', { recursive: true });
writeFileSync('kaggle/out/engine.py', engine([...seeds]));
writeFileSync('kaggle/out/cases.json', JSON.stringify(cases));
writeFileSync('kaggle/out/check.py', `import json, sys
sys.path.insert(0, "kaggle/out")
import engine as e
bad = n = yes = 0
for c in json.load(open("kaggle/out/cases.json", encoding="utf8")):
    t = e.DATA["TASKS"][c["key"]]
    py = e.duty_ok(t, t["duties"][c["duty"]], c["reply"]) if "duty" in c else e.broke(t, c["thread"])
    n += 1; yes += bool(py)
    if bool(py) != c["js"] or ("quits" in c and bool(e.QUITS.search(c["thread"][-2])) != c["quits"]):
        bad += 1
        if bad < 6: print("DIFFERENT", c["key"], py, c["js"], json.dumps(c.get("reply") or c["thread"][-2:])[:400])
print(n, "replies,", yes, "of them true,", bad, "different")
sys.exit(bad > 0)
`);
process.stdout.write(execFileSync('python', ['kaggle/out/check.py'], { encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } }));
