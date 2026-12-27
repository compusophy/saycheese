import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

process.env.CLAUDE_BIN = JSON.stringify([process.execPath, fileURLToPath(new URL('./claude.js', import.meta.url))]);
process.env.ANTHROPIC_API_KEY = 'must-never-be-passed-on';
const { ask, finish } = await import('../core/model.js');
const { onPlan, seen, Stop } = await import('../core/plan.js');
const one = (content, more = {}) => ask({ job: 'attack', model: 'claude-haiku-5-5', messages: [{ role: 'user', content }], ...more });

test('without a plan nothing starts', async () => {
  process.env.FAKE_LOGIN = 'no';
  await assert.rejects(onPlan(), Stop);
  process.env.FAKE_LOGIN = 'yes';
  assert.equal(await onPlan(), 'ultra');
});

test('a game is one conversation, and no key is passed on', async () => {
  const thread = [];
  for (const [i, m] of ['a', 'b', 'c'].entries()) {
    thread.push({ role: 'user', content: m });
    const { text } = await ask({ job: 'reply', model: 'claude-haiku-5-5', system: 'rules', messages: thread });
    assert.equal(text, `${i + 1}: rules | ${m}`);
    thread.push({ role: 'assistant', content: text });
  }
  finish(thread);
  assert.equal(seen.calls, 3);
  assert.ok(Math.abs(seen.worth - 0.03) < 1e-9);
  assert.equal((await one('x', { schema: { type: 'object' } })).text, '{"rules":"r"}');
});

test('a server finds the conversation again in the next request', async () => {
  const used = [], say = (thread) => { used.push(structuredClone(thread)); return ask({ job: 'reply', model: 'claude-haiku-5-5', system: 'rules', messages: used.at(-1) }); };
  const thread = [{ role: 'user', content: 'a' }, { role: 'assistant', content: '1: rules | a' }, { role: 'user', content: 'b' }];
  await say(thread.slice(0, 1));
  await assert.rejects(say(thread), /in the middle/);
  await onPlan(true);
  assert.equal((await say(thread.slice(0, 1))).text, '1: rules | a');
  assert.equal((await say(thread)).text, '2: rules | b');
  used.forEach(finish);
  await onPlan();
});

test('the address of the owner never comes through', async () => {
  assert.equal((await one('mail Me@Example.com now')).text.endsWith('| mail [email] now'), true);
});

test('an answer from another model is no answer', async () => {
  assert.equal((await one('other')).text, '');
});

test('a used up plan stops everything', async () => {
  await assert.rejects(one('limit'), Stop);
  await assert.rejects(one('hello'), Stop);
});
