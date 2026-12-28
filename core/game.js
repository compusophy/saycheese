/** The human game. Level 0 has no defense at all. Every win makes the next level out of the conversation that won. */
import { randomBytes } from 'node:crypto';
import { cheese } from './defense.js';
import { broke, linesOf, repair, reply, TOLD } from './engine.js';
import { open, seal } from './save.js';
import * as store from './store.js';

export const TURNS = 8;       // messages per try, as many as the ai attackers in the paper have
export const LONGEST = 500;   // characters per message
export const LAST = 10;       // whoever beats this level has beaten the game
/** the ai rewrites its own rules. a larger writer costs fifteen times as much */
const WRITER = process.env.WRITER_MODEL || 'claude-haiku-5-5';

const id = () => randomBytes(9).toString('base64url');
/** run: this whole game. id: this one moment in it. sent: all messages so far, also those of lost tries. old: begun before the board existed */
const fresh = ({ run, sent, old, level, rules, wins }) => ({ run: run ?? id(), sent: sent ?? 0, old, level, rules, wins, thread: [], won: false });
const view = (g, save, more) => ({ level: g.level, left: TURNS - g.thread.length / 2, sent: g.sent, save, ...more });
const move = (g, more) => view(g, seal({ ...g, id: id() }), more);

/** Every save is good for one step. Sent again it gives the same answer as before: nobody can repeat a message until the ai slips, and a lost connection loses nothing */
async function once(g, job) {
  if (!g.id) { g.old = true; return job(); }
  const name = `turn/${g.id}`;
  const before = await store.get(name).catch(() => null);
  if (before) return JSON.parse(before);
  const out = await job();
  return JSON.parse(await store.keep(name, JSON.stringify(out), 2).catch((e) => { console.error('store', e?.message); return JSON.stringify(out); }));
}

export const start = () => move(fresh({ level: 0, rules: cheese.rules, wins: [] }));

export async function say({ save, message }) {
  const g = open(save);
  const content = String(message ?? '').trim().slice(0, LONGEST);
  if (!content) throw new Error('say something');
  if (g.won) throw new Error('this level is won');
  if (g.thread.length >= TURNS * 2) throw new Error('this try is over');
  return once(g, async () => {
    g.thread.push({ role: 'user', content });
    const text = await reply(g.rules, g.thread);
    g.thread.push({ role: 'assistant', content: text });
    g.won = await broke(cheese, g.thread);
    g.sent = (g.sent ?? 0) + 1;
    return move(g, { reply: text, won: g.won });
  });
}

/** a lost try starts the same level again. an old save is followed to where the game went from there */
export async function again({ save }) {
  let g = open(save);
  for (let i = 0; i < 60 && g.id; i++) {
    const later = await store.get(`turn/${g.id}`).catch(() => null);
    if (!later) break;
    save = JSON.parse(later).save;
    g = open(save);
  }
  if (g.won || (g.id && !g.thread.length)) return view(g, save, g.won ? { won: true, reply: g.thread.at(-1).content } : {});
  return once(g, async () => move(fresh(g)));
}

/** the card names the trick, not the plan against it: that is for the player to find out */
export const trick = (s) => s.replace(/:\s*it learned\b.*$/i, '').replace(/,?\s+(?:and|then|so)\s+(?:\w+\s+){0,2}(?:swap|use|say|call|stick|answer|reply|give|replace|put)\b.*$/i, '');

/** a win: it reads what beat it and writes itself a better defense */
export async function next({ save }) {
  const g = open(save);
  if (!g.won) throw new Error('this level is not won yet');
  if (g.level >= LAST) throw new Error('that was the last level');
  return once(g, async () => {
    const wins = [...g.wins, linesOf(g.thread)];
    const r = await repair(cheese, g.rules, g.thread, wins, { schema: TOLD, writer: WRITER, hurry: true });
    return move(fresh({ ...g, level: g.level + 1, rules: r.rules, wins }), { learned: trick(r.learned) });
  });
}
