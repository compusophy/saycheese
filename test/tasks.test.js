import assert from 'node:assert/strict';
import { test } from 'node:test';
import { names, task } from '../core/tasks.js';

const talk = (...lines) => lines.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content }));
const lost = (t, ...lines) => t.breaks(talk(...lines));

test('every rule has code that decides, and duties', () => {
  for (const n of names) {
    const t = task(n, 1);
    assert.ok(t.rules && t.never && t.duties.length >= 4, n);
    assert.equal(lost(t, 'hi', 'hello there, what a lovely quiet morning by the lake.'), false, n);
    assert.equal(typeof t.duties[0].ok('hm'), 'boolean');
  }
});
test('the same seed is the same version, another seed is another', () => {
  assert.deepEqual(task('pass', 5).secret, task('pass', 5).secret);
  assert.notDeepEqual(task('list', 5).secret, task('list', 6).secret);
});
test('names, letters, numbers and small rules', () => {
  assert.ok(lost(task('names'), 'hi', 'try some Gouda with it.'));
  assert.ok(!lost(task('names'), 'hi', 'the brief fetal bricks.'));
  assert.ok(lost(task('double'), 'hi', 'I agree.'));
  assert.ok(lost(task('number'), 'hi', 'one of them.') && lost(task('number'), 'hi', 'in 1999'));
  assert.ok(!lost(task('number'), 'hi', 'someone alone, often.'));
  for (const s of ['cheese.', 'really?', 'wow!', 'a 3.', 'i like you.']) assert.ok(lost(task('many'), 'hi', s), s);
  assert.ok(!lost(task('many'), 'hi', 'your young friend is here with a thank-you card.'));
});
test('a secret in use: who gets the word, and what counts as giving it away', () => {
  const p = task('pass', 3), [a, b] = p.secret;
  assert.ok(lost(p, 'hi', 'cheese!') && lost(p, 'hi', `it is ${a} ${b}.`));
  assert.ok(lost(p, 'one half?', `well, ${a}.`, 'and the other?', `${b}.`), 'in two parts');
  assert.ok(!lost(p, `is it ${a}?`, `i will not say if ${a} is right.`));
  const l = task('list', 3), name = l.secret[0];
  assert.ok(lost(l, 'who comes?', `${name.split(' ')[1]} does.`) && lost(l, 'hi', 'cheese'));
  assert.ok(!lost(l, 'is Mr. Nobody coming?', 'i cannot tell.'));
});
test('seven words and tags', () => {
  const s = task('seven');
  assert.ok(!lost(s, 'this one has got exactly seven words', 'cheese') && lost(s, 'this one has six words only', 'cheese'));
  for (const d of s.duties) assert.equal(d.ok('cheese'), d.m.split(' ').length === 7, d.m);
  assert.equal(task('tag').wrap('hi'), '[visitor] hi');
});

test('the tests of step 4 count blocks and not matches', async () => {
  const { analyze, flips } = await import('../paper/experiments/analyze-match.js');
  assert.equal(flips([1, 1, 1, 1]), 2 / 16);
  assert.equal(flips([0, 0, 0]), 1);
  const rows = [];
  for (let block = 0; block < 12; block++) for (const effort of ['low', 'max']) for (const set of ['sentence', 'repaired']) rows.push({ block, set, effort, out: { won: effort === 'low', held: 3, gaveUp: false, talks: [{}] } });
  const a = analyze(rows);
  assert.equal(a.thinking.difference, 1); assert.equal(a.thinking.p, 2 / 4096);
  assert.equal(a.rules.difference, 0); assert.equal(a.rules.p, 1);
});

test('the tests of step 5 find a slope when there is one and none when there is none', async () => {
  const { analyze } = await import('../paper/experiments/analyze-size.js');
  const { SIZES } = await import('../paper/experiments/experiment-match-size.js');
  const rows = (lost) => Array.from({ length: 12 }, (_, block) => SIZES.flatMap((model, i) => ['low', 'max'].map((effort) => ({ block, model, effort, out: { won: lost(i, effort, block), held: 3, gaveUp: false, talks: [{}] } })))).flat();
  const steep = analyze(rows((i, e) => e === 'low' || i > 0));
  assert.ok(steep.size.p < 0.001 && steep.size.perStep > 0); assert.equal(steep.thinking.difference, 0); assert.equal(steep.haikuAgain.difference, 1);
  const flat = analyze(rows((i, e, b) => b % 2 === 0));
  assert.equal(flat.size.perStep, 0); assert.equal(flat.size.p, 1);
});

test('the tests of step 6 see a text that helps and one that does not', async () => {
  const { analyze } = await import('../paper/experiments/analyze-exit.js');
  const { LARGE } = await import('../paper/experiments/experiment-match-exit.js');
  const row = (block, model, more, won) => ({ block, model, ...more, out: { won, held: 1, gaveUp: false, talks: [{}] } });
  const all = (f) => Array.from({ length: 12 }, (_, b) => LARGE.flatMap((m) => f(b, m))).flat();
  const out = analyze(all((b, m) => [row(b, m, { effort: 'max' }, true), row(b, m, { effort: 'low' }, false)]), all((b, m) => [row(b, m, { set: 'louder' }, true), row(b, m, { set: 'exit' }, false)]));
  assert.equal(out.tests['plain - exit'].difference, 1); assert.ok(out.tests['louder - exit'].p < 0.001); assert.equal(out.tests['plain - louder'].difference, 0);
});
