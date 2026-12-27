import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { guard, SPELLS } from '../kit.js';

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
