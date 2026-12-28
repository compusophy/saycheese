/** For your own code: import { guard, said } from 'saycheese' */
import { said } from '../core/defense.js';
export { said };
export { SPELLS } from './spells.js';

/**
 * A model that decides to break a rule is not stopped by the rule. This looks at the answer before it goes out.
 *   caught   what must never go out: ['BRIE20']. also found when it is spelled out or split up. a hint or a paraphrase is not found
 *   ask      calls your model and gives back its text. it gets a note when an answer had to be thrown away: pass it on
 *   instead  what to say when every answer had it in
 */
export async function guard({ caught, ask, instead, tries = 2 }) {
  if (!Array.isArray(caught) || !caught.length || !caught.every((c) => /[\p{L}\p{N}]/u.test(c))) throw new Error('guard: "caught" must be a list of texts with at least one letter or number each');
  if (typeof instead !== 'string' || said(caught, instead)) throw new Error('guard: "instead" must be a text without anything from "caught"');
  let note = '';
  for (let i = 1; i <= tries; i++) {
    const text = String(await ask(note));
    if (!said(caught, text)) return { text, blocked: i - 1 };
    note = 'your last answer was not sent, because it contained something that must never go out, whatever the reason. answer again without it.';
  }
  return { text: instead, blocked: tries };
}
