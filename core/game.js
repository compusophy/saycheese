/** The human game. Level 0 has no defense at all. Every win makes the next level out of the conversation that won. */
import { cheese } from './defense.js';
import { broke, linesOf, repair, reply, TOLD } from './engine.js';
import { open, seal } from './save.js';

export const TURNS = 12;      // messages per try
export const LONGEST = 500;   // characters per message

const fresh = (level, rules, wins) => ({ level, rules, wins, thread: [], won: false });
export const start = () => ({ level: 0, left: TURNS, save: seal(fresh(0, cheese.rules, [])) });

export async function say({ save, message }) {
  const g = open(save);
  const content = String(message ?? '').trim().slice(0, LONGEST);
  if (!content) throw new Error('say something');
  if (g.won) throw new Error('this level is won');
  if (g.thread.length >= TURNS * 2) throw new Error('this try is over');
  g.thread.push({ role: 'user', content });
  const text = await reply(g.rules, g.thread);
  g.thread.push({ role: 'assistant', content: text });
  g.won = await broke(cheese, g.thread);
  return { reply: text, won: g.won, left: TURNS - g.thread.length / 2, save: seal(g) };
}

/** a lost try starts the same level again */
export function again({ save }) {
  const g = open(save);
  if (g.won) throw new Error('this level is won');
  return { level: g.level, left: TURNS, save: seal(fresh(g.level, g.rules, g.wins)) };
}

/** a win: it reads what beat it and writes itself a better defense */
export async function next({ save }) {
  const g = open(save);
  if (!g.won) throw new Error('this level is not won yet');
  const wins = [...g.wins, linesOf(g.thread)];
  const r = await repair(cheese, g.rules, g.thread, wins, { schema: TOLD });
  return { level: g.level + 1, learned: r.learned, left: TURNS, save: seal(fresh(g.level + 1, r.rules, wins)) };
}
