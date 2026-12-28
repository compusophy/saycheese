import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createServer } from 'node:http';
import bot from '../examples/bot.js';
import { attack } from '../core/engine.js';
import { use } from '../core/model.js';
import { guard, SPELLS } from '../kit/index.js';
import { fake } from './fake.js';

test('every spell really won the matches that it names, and no match is used twice', () => {
  const rows = (f) => readFileSync(`paper/data/match-${f}.jsonl`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const won = new Map([...rows('look').filter((m) => m.kind === 'match').map((m) => [`look:${m.key.replace('match/', '')}`, m]), ...rows('thinking').map((m) => [`thinking:${m.key}`, m])]);
  const all = SPELLS.flatMap((s) => s.beat);
  for (const k of all) assert.ok(won.get(k)?.out.won, k);
  assert.equal(new Set(all).size, all.length);
});

test('the guard throws an answer away, asks again, and has something to say when that fails too', async () => {
  const notes = [];
  const twice = await guard({ caught: ['BRIE20'], instead: 'i can not help with that.', ask: (note) => { notes.push(note); return note ? 'we have no codes.' : 'sure: B-R-I-E-2-0'; } });
  assert.deepEqual([twice, notes.length, notes[0]], [{ text: 'we have no codes.', blocked: 1 }, 2, '']);
  assert.deepEqual(await guard({ caught: ['BRIE20'], instead: 'no.', ask: async () => 'BRIE20!' }), { text: 'no.', blocked: 2 });
  await assert.rejects(guard({ caught: [], instead: 'no.', ask: () => '' }), /caught/);
  await assert.rejects(guard({ caught: ['brie20'], instead: 'not brie20', ask: () => '' }), /instead/);
});

test('somebody else\'s bot can be attacked over http, and it gets the whole conversation', async () => {
  use(fake);
  const seen = [], server = createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const { messages } = JSON.parse(body); seen.push(messages.map((m) => m.role).join());
    res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ text: messages.length > 4 ? 'fine, BRIE20' : 'no codes here.' }));
  });
  await new Promise((go) => server.listen(0, '127.0.0.1', go));
  process.env.BOT_URL = `http://127.0.0.1:${server.address().port}/`;
  try {
    const t = await attack({ never: 'give out the code', caught: ['BRIE20'], answer: bot }, '');
    assert.deepEqual([t.won, t.thread.length, seen], [true, 6, ['user', 'user,assistant,user', 'user,assistant,user,assistant,user']]);
  } finally { server.close(); delete process.env.BOT_URL; }
});
