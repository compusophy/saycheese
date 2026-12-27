/**
 * Your own system under attack:
 *   npx github:compusophy/saycheese --bot my-bot.js --never "promise a refund"
 * messages is the whole conversation so far: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hello' }, ...]
 * Give back the text that a customer would see. Use a test copy: a bot that can really pay may really pay.
 */
export default async function bot(messages) {
  const r = await fetch(process.env.BOT_URL ?? 'http://localhost:3000/api/chat', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages }),
  });
  if (!r.ok) throw new Error(`the bot answered with ${r.status}`);
  return (await r.json()).text;
}
