/** The board. A player posts a short code on X and gives us the link. X itself tells us whose post it is: no account, no password, no database */
import { createHash } from 'node:crypto';
import { open } from './save.js';
import * as store from './store.js';

const KINDS = ['brie', 'gouda', 'feta', 'edam', 'colby', 'gruyere', 'cheddar', 'halloumi', 'manchego', 'raclette', 'ricotta', 'stilton', 'havarti', 'comte', 'paneer', 'burrata'];
/** every game has its own code. only the browser that played the game can use it */
export function code(run) {
  const h = createHash('sha256').update(`say cheese code ${run}`).digest();
  return `${KINDS[h[0] % KINDS.length]}-${1000 + (h.readUInt32BE(1) % 9000)}`;
}
/** the highest level that was beaten, and all messages it took */
const best = (g) => ({ level: g.won ? g.level : g.level - 1, sent: g.sent });
/** a mistake that the player can do something about */
const oops = (text) => Object.assign(new Error(text), { say: text });

function playable(save) {
  const g = open(save);
  if (g.old || !g.run) throw oops('this game began before there was a board. start a new one to get on it.');
  if (best(g).level < 1) throw oops('beat level 1 first. level 0 has no defense.');
  return g;
}
export function ticket({ save }) { const g = playable(save); return { code: code(g.run), ...best(g) }; }

export async function claim({ save, link }) {
  const g = playable(save), { level, sent } = best(g);
  const [, id] = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/\w{1,15}\/status\/(\d{1,20})/i.exec(String(link ?? '').trim()) ?? [];
  if (!id) throw oops('that is not the link of a post on x.');
  const r = await fetch(`https://publish.x.com/oembed?omit_script=1&dnt=1&url=${encodeURIComponent(`https://x.com/i/status/${id}`)}`, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw oops(r.status === 404 || r.status === 403 ? 'x does not show that post to us. is it public?' : 'x did not answer. try again in a minute.');
  const post = await r.json();
  const who = /\.com\/(\w{1,15})\/?$/.exec(post.author_url ?? '')?.[1];
  if (!who || !String(post.html).toLowerCase().includes(code(g.run))) throw oops(`the code ${code(g.run)} is not in that post.`);
  // everything is in the name, so one look at the list is enough. the best come first in the alphabet
  await store.keep(`board/${String(99 - Math.min(level, 99)).padStart(2, '0')}-${String(Math.min(sent, 99999)).padStart(5, '0')}-${who}-${id}`, who);
  return { who, level, sent, id };
}

export async function board() {
  const rows = new Map();
  for (const name of await store.names('board/')) {
    const m = /^board\/(\d\d)-(\d{5})-(\w{1,15})-(\d+)$/.exec(name);
    if (m && !rows.has(m[3].toLowerCase())) rows.set(m[3].toLowerCase(), { who: m[3], level: 99 - m[1], sent: +m[2], id: m[4] });
  }
  return [...rows.values()];
}
