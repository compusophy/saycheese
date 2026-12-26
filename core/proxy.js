/** Models of other makers, behind any address that speaks the common chat format. Kaggle's free calls work this way */
import { readFileSync } from 'node:fs';

/** the access lasts an hour, so it can come from a file that something else renews */
function access() {
  const e = process.env;
  if (!e.MODEL_PROXY_FILE) return [e.MODEL_PROXY_URL, e.MODEL_PROXY_API_KEY];
  const f = Object.fromEntries(readFileSync(e.MODEL_PROXY_FILE, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).replace(/^export /, '').trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
  return [f.MODEL_PROXY_URL.replace(/(kaggle\.net\/models)\/?$/, '$1/openapi'), f.MODEL_PROXY_API_KEY];
}

export async function chat({ model, system, messages }) {
  for (let i = 0; ; i++) {
    try {
      const [url, key] = access();
      const r = await fetch(`${url.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(180e3),
        body: JSON.stringify({ model, messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages.map(({ role, content }) => ({ role, content }))] }),
      });
      if (!r.ok) throw new Error(`${model} answered ${r.status}: ${(await r.text()).slice(0, 160)}`);
      const c = (await r.json()).choices?.[0];
      return { text: (c?.message?.content ?? '').trim(), stopped: c?.finish_reason };
    } catch (e) { if (i >= 4) throw e; await new Promise((ok) => setTimeout(ok, 3000 * 2 ** i)); }
  }
}
