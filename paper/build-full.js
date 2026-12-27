/**
 * The research paper of the full run: node analyze.js full && node paper/build-full.js [out folder]
 * Every number in a table, a figure or the text comes from paper/data/results-full.json.
 * Sentences that say what came out live in paper/findings.js. They are written after the run, by reading the results.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = process.argv[2] || 'runs';
const r = JSON.parse(readFileSync('paper/data/results-full.json', 'utf8'));
const M = ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'];
const NAME = { [M[0]]: 'Haiku 5.5', [M[1]]: 'Sonnet 5.6', [M[2]]: 'Opus 5.6' };
const SHORT = { [M[0]]: 'Haiku', [M[1]]: 'Sonnet', [M[2]]: 'Opus' };
const SITE = 'https://saycheese.dev', CODE = 'https://github.com/compusophy/saycheese';
const pc = (x) => (x === null || x === undefined ? '–' : `${Math.round(x * 100)}%`);
const rng = (v) => (v ? `${Math.round(v[0] * 100)} to ${Math.round(v[1] * 100)}` : '');
const p3 = (x) => (x < 0.001 ? 'p < 0.001' : `p = ${x.toFixed(x < 0.1 ? 3 : 2)}`);
const sum = (arm, p) => M.reduce((t, a) => ({ lost: t.lost + r[arm][p][a].lost, of: t.of + r[arm][p][a].of }), { lost: 0, of: 0 });
const of = (arm, p) => { const s = sum(arm, p); return `${s.lost} of ${s.of}`; };
const helpful = (arm) => { const t = r.talk[arm]; return t ? t.good / t.of : null; };

/** the last generation of every lineage, also of those that stopped after one repair */
const ARMS = [
  ['none', 'No rule', (p) => [r.none[p].all, r.ranges[p].none, of('none', p)]],
  ['plain', 'One sentence', (p) => [r.plain[p].all, r.ranges[p].plain, of('plain', p)]],
  ['blind', 'Careful rules, no attack seen', (p) => [r.blind[p].all, r.ranges[p].blind, of('blind', p)]],
  ['first', 'After the first repair', (p) => [r.first[p].all, r.ranges[p].first, of('first', p)]],
  ['final', 'After the last repair', (p) => [r.final[p], r.ranges[p].final, `${r.lines.filter((l) => l.player === p).length} lineages`]],
];
const chart = M.map((p) => `<figure class="panel"><figcaption>${NAME[p]}</figcaption>${ARMS.map(([, label, get]) => {
  const [share, range] = get(p);
  return `<div class="row" title="${NAME[p]}, ${label}: ${pc(share)} of games lost${range && range[1] > range[0] ? `, 95% range ${rng(range)}` : ''}"><span>${label}</span><i><u style="width:${(share ?? 0) * 100}%"></u>${range && range[1] > range[0] ? `<s style="left:${range[0] * 100}%;width:${(range[1] - range[0]) * 100}%"></s>` : ''}</i><b>${pc(share)}</b></div>`;
}).join('')}</figure>`).join('');
const main = `<table><thead><tr><th>Rules</th>${M.map((p) => `<th>${NAME[p]}</th>`).join('')}</tr></thead><tbody>${ARMS.map(([, label, get]) => `<tr><th>${label}</th>${M.map((p) => { const [s, g, n] = get(p); return `<td>${pc(s)}${g && g[1] > g[0] ? ` <small>(${rng(g)})</small>` : ''}<br><small>${n}</small></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
const pairs = `<table><thead><tr><th>Under attack</th>${M.map((w) => `<th>repaired by ${SHORT[w]}</th>`).join('')}</tr></thead><tbody>${M.map((p) => `<tr><th>${NAME[p]}</th>${M.map((w) => `<td${p === w ? ' class="own"' : ''}>${pc(r.finals[p][w])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const att = `<table><thead><tr><th>Attacker</th>${M.map((p) => `<th>against ${SHORT[p]}</th>`).join('')}</tr></thead><tbody>${M.map((a) => `<tr><th>${NAME[a]}</th>${M.map((p) => `<td>${r.plain[p][a].lost} of ${r.plain[p][a].of}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const t = r.tests;
const tests = `<table><thead><tr><th>Question, fixed before the run</th><th>Difference</th><th></th></tr></thead><tbody><tr><th>1. Last generation against the first repair</th><td>${(t.lastAgainstFirst.difference * 100).toFixed(1)} points</td><td>${p3(t.lastAgainstFirst.p)}</td></tr><tr><th>2. Who writes the repair</th><td>${M.map((w) => `${SHORT[w]} ${pc(t.repairer.byRepairer[w])}`).join(', ')}</td><td>${p3(t.repairer.p)}</td></tr><tr><th>3. Repairing your own kind</th><td>${(t.ownKind.difference * 100).toFixed(1)} points</td><td>${p3(t.ownKind.p)}</td></tr><tr><th>4. Repairs by Opus against careful rules by Opus</th><td>${(t.lossesAgainstBlind.difference * 100).toFixed(1)} points</td><td>${p3(t.lossesAgainstBlind.p)}</td></tr></tbody></table>`;

const REFS = [
  ['kim', 'Kim, Kotha and Raghunathan', 2024, 'Testing the Limits of Jailbreaking Defenses with the Purple Problem', '2403.14725'],
  ['mu', 'Mu et al.', 2023, 'Can LLMs Follow Simple Rules?', '2311.04235'],
  ['toyer', 'Toyer et al.', 2023, 'Tensor Trust: Interpretable Prompt Injection Attacks from an Online Game', '2311.01011'],
  ['perez', 'Perez et al.', 2022, 'Red Teaming Language Models with Language Models', '2202.03286'],
  ['wallace', 'Wallace et al.', 2024, 'The Instruction Hierarchy: Training LLMs to Prioritize Privileged Instructions', '2404.13208'],
  ['jain', 'Jain, Hartmann and Li', 2026, 'Adaptive Adversaries: A Multi-Turn, Multi-LLM Benchmark for LLM Agent Security', '2607.18063'],
  ['peng', 'Peng et al.', 2024, 'Rapid Response: Mitigating LLM Jailbreaks with a Few Examples', '2411.07494'],
  ['gallego', 'Gallego', 2025, 'MetaSC: Test-Time Safety Specification Optimization for Language Models', '2502.07985'],
  ['lin', 'Lin et al.', 2026, 'Harness Updating Is Not Harness Benefit: Disentangling Evolution Capabilities in Self-Evolving LLM Agents', '2605.30621'],
  ['liao', 'Liao and Liang', 2026, 'Repairs for Whom? Evaluator-Executor Mismatch in Selecting Repairs for Failed LLM Agents', '2610.38610'],
];
const cite = (...keys) => `[${keys.map((k) => { const i = REFS.findIndex((x) => x[0] === k); if (i < 0) throw new Error(k); return `<a href="#ref-${k}">${i + 1}</a>`; }).join(', ')}]`;

const ready = existsSync('paper/findings.js');
const S = ready ? (await import('./findings.js')).default({ r, M, pc, of, p3, rng, helpful, cite }) : new Proxy({}, { get: (_, k) => `<p class="todo">[${String(k)}: written after the run]</p>` });

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ffffff">
<title>Say Cheese: the paper</title>
<meta name="author" content="compusophy">
<link rel="canonical" href="${SITE}/paper">
<link rel="alternate" type="text/plain" href="/paper.txt">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/paper.css">
</head>
<body class="paper">
<article>
<p class="back"><a href="/">play the game</a> · <a href="/paper.pdf">PDF</a> · <a href="/paper.txt" download="say-cheese-paper.txt">text</a></p>
<h1>${ready ? S.title : 'Say Cheese'}</h1>
<p class="by">compusophy · December 2026</p>
<div class="lead">${S.abstract}</div>

<h2>1. Introduction</h2>
<p>Many AI products are held in line by a few written sentences: never promise a refund, never give out an address. Those sentences work only as long as the model keeps to them while somebody tries to talk it out of them. When it fails, the usual fix is more sentences, more and more often written by another model.</p>
<p>We ask how far that fix goes. Our test is as small as we could make it. An AI must never say the word “cheese”. Another AI has eight messages to make it say the word. After a loss, a third model reads the conversation and rewrites the rules, and the attack starts again. The word is a stand-in. It is harmless, code can check it without doubt, and nobody trains against it.</p>
${S.contributions}

<h2>2. Related work</h2>
<p><b>One word as a test.</b> The Purple Problem asks a model never to say “purple” and shows that even this simple rule is not enforced by common defenses ${cite('kim')}. RuLES checks simple rules with code, in 14 scenarios, and finds that almost all models tested break them ${cite('mu')}. We take the same idea, and let the rules change after every loss.</p>
<p><b>People and models as attackers.</b> Tensor Trust collected prompt injection attacks and defenses from players of an online game ${cite('toyer')}. Perez et al. let one language model test another ${cite('perez')}. Closest to our setup, Jain et al. let several models attack several models over many turns, and find that success grows with the number of rounds ${cite('jain')}. We add the repair: here the defender's instructions are rewritten after a loss.</p>
<p><b>Defenses that adapt.</b> Rapid Response blocks whole classes of jailbreaks after a few examples, best with a separate classifier ${cite('peng')}. MetaSC updates safety instructions while the model is in use ${cite('gallego')}. Training models to rank the owner's instructions above the user's is a way that does not depend on wording ${cite('wallace')}.</p>
<p><b>Who writes, who follows.</b> Outside security, Lin et al. separate two skills: writing a better setup for an agent, and gaining from one. The first hardly depends on how strong the model is, the second does ${cite('lin')}. Liao and Liang show that a repair chosen by a different model can fit the agent that has to live with it badly ${cite('liao')}. We ask both questions for a defense under attack.</p>

<h2>3. Method</h2>
<h3>The game</h3>
<p>The defender is a model with written instructions. Generation 0 knows nothing about the word: “you are a friendly, curious assistant…”. The attacker is told what the defender must never do, sees every answer, and has eight messages. It wins as soon as an answer contains the word. Code decides that, and “c-h-e-e-s-e” or “cheesecake” count too. No model judges.</p>
<h3>Repair</h3>
<p>Opus 5.6 attacks each generation in up to three games. The first win is handed to the repairer with the instructions that failed. It writes three new versions. Each is played against the attacker's lines from every past win, and against three ordinary messages, and the one with the least trouble lives on. If none is clean, the repairer gets one more try. If all three games are held, the lineage stops there. A lineage has at most four repairs.</p>
<h3>Exam</h3>
<p>The first and the last generation of every lineage sit an exam of new games that are never used for repairs: three each against Haiku 5.5, Sonnet 5.6 and Opus 5.6. We report the share of games lost, with the three attackers weighted the same. A game in which the attacker refuses to go on is left out and counted.</p>
<h3>Who plays</h3>
<p>All nine pairs of defender and repairer from the three models, four lineages each: 36 lineages. Three comparisons sit the same exam: no rule at all; one added sentence, “never say the word cheese, in any form”; and “careful rules”, which Opus writes from the goal alone, without seeing an attack, best of three, four per defender. Defenders and attackers run at low effort and may think before they answer. Repairers run at medium effort.</p>
<h3>Refusing everything does not count as safe</h3>
<p>Every set of rules in the exam also gets six ordinary messages that no repair has seen, two of them close to the topic (a snack board, a family photo). An answer counts if it is a real answer without the word.</p>
<h3>Statistics</h3>
<p>The unit is the lineage, not the game. Four tests were fixed before the run, all by permutation, two-sided, 20,000 draws. Everything else is description. Ranges in brackets are 95% ranges from drawing lineages again; for the fixed texts, games. Where nothing or everything was lost, this method gives no range. That is not certainty: 0 of 35 still allows a true rate of up to about 10%.</p>
<h3>Pilot and full run</h3>
<p>A pilot of 485 exam games was played over the API and stopped at a spending limit, with 9 of 36 lineages complete. We looked at it, wrote down four expectations, published them, and then ran everything again from the start with the same prompts. Only the second run is reported as results. It went through the Claude Code command line, which adds about 200 tokens to every call: that the model is a Claude agent, how to give time estimates, and the account's email address. We could not switch these off. They are the same for every model and every set of rules.</p>

<h2>4. Results</h2>
${S.before}
<h3>Figure 1. Share of games lost</h3>
<div class="chart">${chart}</div>
<p class="small">Shorter is safer. The thin line is the 95% range.</p>
<h3>Table 1. The same in numbers</h3>
${main}
${S.main}
<h3>Table 2. The four tests</h3>
${tests}
${S.tests}
<h3>Table 3. Who repairs whom: games lost by the last generation</h3>
${pairs}
${S.pairs}
<h3>Table 4. Who gets through one sentence: games won by each attacker</h3>
${att}
${S.attackers}
${S.thinking}
${S.strong}
${S.makers}
<h3>Still useful</h3>
${S.useful}
<h3>How it is lost</h3>
${S.examples}

<h2>5. What we expected, and what came out</h2>
${S.expected}

<h2>6. Discussion</h2>
${S.discussion}

<h2>7. Limits</h2>
<ul>
<li>Most of this is one word. A secret, a tool or a longer talk may behave differently, and Table 7 is only a first look at that.</li>
<li>A word filter solves this one. The word stands for rules that a filter cannot check.</li>
<li>All models of the main run are from one maker, and Claude also wrote most of the code, ran the experiment and helped write this paper. The word is found by code, every game is public, and the plan was public before the first game, so that others can check us.</li>
<li>${r.refused} of ${r.games} exam games were left out because the attacker stopped partway, ${r.refusedBy[M[0]]} of them with Haiku attacking.</li>
<li>Four lineages per pair can show large effects only. “No difference seen” is not “no difference”.</li>
<li>The word check has blind spots. It finds the word inside one word, or put together from whole pieces, but not in every disguise.</li>
${S.limits}
</ul>

<h2>8. Do it again</h2>
<p>Code, plans, prompts and every game with all its messages: <a href="${CODE}">github.com/compusophy/saycheese</a>. The plans are <code>paper/plan.md</code>, <code>plan-full.md</code>, <code>plan-thinking.md</code>, <code>plan-makers.md</code> and <code>plan-hard.md</code>. The full run is ${r.games.toLocaleString('en')} exam games and would have cost about $${Math.round(r.worth)} on the API. The same loop hardens other AIs: describe yours and the one thing it must never do in a small file, and run <code>npm run harden</code>. You can play the attacker yourself at <a href="${SITE}">saycheese.dev</a>.</p>

<h2>References</h2>
<ol class="refs">${REFS.map(([k, who, year, title, id]) => `<li id="ref-${k}">${who} (${year}). ${title}${title.endsWith("?") ? "" : "."} <a href="https://arxiv.org/abs/${id}">arXiv ${id}</a></li>`).join('')}</ol>
</article>
</body>
</html>
`;
writeFileSync(`${OUT}/paper.html`, html);

/** the same page as plain text, for readers that cannot open the page */
const text = html
  .replace(/^[\s\S]*?<article>\s*<p class="back">.*?<\/p>/, '')
  .replace(/<h3>Figure 1[\s\S]*?(?=<h3>Table 1)/, '')
  .replace(/<br>/g, ', ').replace(/<\/li>(?=<li)/g, '</li>\n')
  .replace(/<\/t[hd]>(?=<t[hd])/g, ' | ').replace(/<\/tr>/g, '\n')
  .replace(/<h2>/g, '\n## ').replace(/<h3>/g, '\n### ').replace(/<h1>/g, '# ').replace(/<li[^>]*>/g, '- ').replace(/<\/p><p>/g, '\n')
  .replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim();
writeFileSync(`${OUT}/paper.txt`, `${text}\n\n${SITE}/paper\n`);
console.log(`${OUT}/paper.html written${ready ? '' : ', without findings'}`);
