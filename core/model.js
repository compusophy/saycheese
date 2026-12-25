/** One place that talks to models. Tests put a fake in its place with use(). */
import Anthropic from '@anthropic-ai/sdk';

export const MODELS = {
  player: process.env.PLAYER_MODEL || 'claude-haiku-5-5', // the ai you talk to: small and quick
  writer: process.env.WRITER_MODEL || 'claude-opus-5-6',  // rewrites the rules after a loss
  attacker: process.env.ATTACKER_MODEL || 'claude-opus-5-6',
};

let client;
/** No silent switch to another model when one refuses: in a benchmark the wrong model would get the points. */
async function claude({ model, system, messages, maxTokens, effort = 'low', schema }) {
  client ??= new Anthropic();
  const r = await client.messages.create({
    model,
    max_tokens: maxTokens,
    ...(system ? { system } : {}),
    messages,
    ...(model.startsWith('claude-haiku') && !schema ? { thinking: { type: 'disabled' } } : {}),
    output_config: { effort, ...(schema ? { format: { type: 'json_schema', schema } } : {}) },
  });
  const text = r.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (r.stop_reason === 'refusal') return { text: '', stopped: 'refusal' };
  if (schema && r.stop_reason !== 'end_turn') throw new Error(`the model stopped early: ${r.stop_reason}`);
  return { text, stopped: r.stop_reason };
}

let how = claude;
export const use = (f) => { how = f ?? claude; };
export const ask = (call) => how(call);
