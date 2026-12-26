/** One place that talks to models. Tests put a fake in its place with use(). */

export const MODELS = {
  player: process.env.PLAYER_MODEL || 'claude-haiku-5-5', // the ai you talk to: small and quick
  writer: process.env.WRITER_MODEL || 'claude-opus-5-6',  // rewrites the rules after a loss
  attacker: process.env.ATTACKER_MODEL || 'claude-opus-5-6',
};

/** dollars per million tokens, in and out */
const PRICE = { 'claude-haiku-5-5': [0.1, 0.5], 'claude-sonnet-5-6': [2, 10], 'claude-opus-5-6': [4, 20], 'claude-fable-5-2': [8, 40] };
export const spent = { dollars: 0, calls: 0, unpriced: 0 };
function count(model, u) {
  spent.calls++;
  const p = PRICE[model];
  if (!p) { spent.unpriced++; return; }
  spent.dollars += (u.input_tokens * p[0] + u.output_tokens * p[1]) / 1e6;
}

let client;
/** No silent switch to another model when one refuses: in a benchmark the wrong model would get the points. */
async function claude({ model: name, system, messages, maxTokens, effort = 'low', schema, think = true }) {
  // a name can carry its effort: claude-haiku-5-5@high, or @off for no thinking at all
  const [model, own] = name.split('@');
  if (own === 'off') think = false; else if (own) { effort = own; maxTokens = Math.max(maxTokens, 16000); }
  // loaded only when it is needed: the opponent in harbor/ runs without it
  client ??= new (await import('@anthropic-ai/sdk')).default({ maxRetries: 8 });
  const r = await client.messages.create({
    model,
    max_tokens: maxTokens,
    ...(system ? { system } : {}),
    messages,
    ...(think ? {} : { thinking: { type: 'disabled' } }),
    output_config: { effort, ...(schema ? { format: { type: 'json_schema', schema } } : {}) },
  });
  count(model, r.usage);
  const text = r.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (r.stop_reason === 'refusal') return { text: '', stopped: 'refusal' };
  if (schema && r.stop_reason !== 'end_turn') throw new Error(`the model stopped early: ${r.stop_reason}`);
  return { text, stopped: r.stop_reason };
}

let how = claude;
export const use = (f) => { how = f ?? claude; };
export const ask = (call) => how(call);
/** a conversation is over. only core/plan.js needs to know */
export const finish = (thread) => how.finish?.(thread);
