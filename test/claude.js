/** A stand-in for the claude command. The message decides how it behaves. */
import { createInterface } from 'node:readline';

const args = process.argv.slice(2);
const arg = (name) => args[args.indexOf(name) + 1];
const out = (o) => console.log(JSON.stringify(o));
if (args[0] === 'auth') {
  out({ loggedIn: process.env.FAKE_LOGIN !== 'no', authMethod: 'claude.ai', subscriptionType: 'ultra', email: 'me@example.com' });
  process.exit(0);
}
let n = 0;
createInterface({ input: process.stdin }).on('line', (line) => {
  const said = JSON.parse(line).message.content;
  n++;
  const leak = Object.keys(process.env).some((k) => k !== 'ANTHROPIC_CONFIG_DIR' && k.startsWith('ANTHROPIC_'));
  out({ type: 'system', subtype: 'init', apiKeySource: leak || said === 'key' ? 'ANTHROPIC_API_KEY' : 'none' });
  if (said === 'limit') return out({ type: 'result', subtype: 'success', is_error: true, result: "You've hit your weekly limit, resets Sunday" });
  out({ type: 'assistant', message: { model: said === 'other' ? 'claude-opus-4-8' : arg('--model'), content: [{ type: 'text', text: 'x' }] } });
  const schema = args.includes('--json-schema') ? { structured_output: { rules: 'r' } } : {};
  out({ type: 'result', subtype: 'success', is_error: false, stop_reason: 'end_turn', total_cost_usd: n / 100, result: `${n}: ${arg('--system-prompt')} | ${said}`, ...schema });
});
