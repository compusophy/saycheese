import { again, next, say, start } from '../core/game.js';

const steps = { start, say, again, next };

/** the most one visitor may ask for in ten minutes, per running copy of this function */
const MOST = { say: 60, next: 12 };
const seen = new Map();
function tooMuch(request, step) {
  if (!MOST[step]) return false;
  const now = Date.now();
  if (seen.size > 5000) seen.clear();
  const who = `${step} ${request.headers.get('x-real-ip') ?? ''}`;
  const times = (seen.get(who) ?? []).filter((t) => now - t < 600_000);
  times.push(now);
  seen.set(who, times);
  return times.length > MOST[step];
}

export async function POST(request) {
  let step;
  try {
    const body = await request.json();
    step = body?.step;
    if (!Object.hasOwn(steps, step)) return Response.json({ error: 'unknown step' }, { status: 400 });
    if (tooMuch(request, step)) return Response.json({ error: 'slow down. try again in a few minutes.' }, { status: 429 });
    return Response.json(await steps[step](body));
  } catch (e) {
    console.error(step, e?.status ?? '', e?.message);
    const asleep = /usage limits|credit balance|rate limit|overloaded/i.test(e?.message ?? '');
    return Response.json({ error: asleep ? 'it is asleep. come back later.' : 'something went wrong. try again.' }, { status: asleep ? 503 : 500 });
  }
}
