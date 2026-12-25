/** The player's browser carries the game, sealed: it can hand it back but neither read nor change it. No database. */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const secret = process.env.GAME_SECRET || process.env.ANTHROPIC_API_KEY;
if (!secret && process.env.VERCEL) throw new Error('GAME_SECRET or ANTHROPIC_API_KEY is missing');
const key = createHash('sha256').update('say cheese save ').update(secret || randomBytes(32)).digest();

export function seal(game) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(JSON.stringify(game), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

export function open(text) {
  const b = Buffer.from(String(text), 'base64url');
  const d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
}
