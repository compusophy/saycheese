import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

process.env.CLAUDE_BIN = JSON.stringify([process.execPath, fileURLToPath(new URL('./claude.js', import.meta.url))]);
const { ask } = await import('../core/model.js');
const { onPlan, Stop } = await import('../core/plan.js');

test('a call that would be billed to a key stops everything', async () => {
  await onPlan();
  const go = (content) => ask({ job: 'attack', model: 'claude-haiku-5-5', messages: [{ role: 'user', content }] });
  await assert.rejects(go('key'), Stop);
  await assert.rejects(go('hello'), Stop);
});
