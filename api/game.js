import { claim, ticket } from '../core/board.js';
import { again, next, say, start } from '../core/game.js';
import { spent } from '../core/model.js';

const steps = { start, say, again, next, ticket, claim };

/** The most one address may ask for in ten minutes, per running copy of this function. High, because a phone network can hide many people behind one address. The firewall in front counts across all copies */
const MOST = { start: 120, say: 240, again: 120, next: 40, ticket: 60, claim: 30 };
const seen = new Map();
function tooMuch(request, step) {
  const now = Date.now();
  if (seen.size > 5000) seen.clear();
  const who = `${step} ${request.headers.get('x-real-ip') ?? ''}`;
  const times = (seen.get(who) ?? []).filter((t) => now - t < 600_000);
  times.push(now);
  seen.set(who, times);
  return times.length > MOST[step];
}

/** the brake: one running copy may spend this many dollars in an hour, then it naps. nobody can burn a month in a night */
const HOUR = Number(process.env.DOLLARS_PER_HOUR) || 15;
let since = Date.now(), before = 0;
function spentTooMuch() {
  if (Date.now() - since > 3600_000) { since = Date.now(); before = spent.dollars; }
  return spent.dollars - before > HOUR;
}

const no = (status, error) => Response.json({ error }, { status });
export async function POST(request) {
  let step;
  try {
    const text = await request.text();
    if (text.length > 200_000) return no(413, 'that is too long.');
    const body = JSON.parse(text);
    step = body?.step;
    if (!Object.hasOwn(steps, step)) return no(400, 'unknown step');
    if (tooMuch(request, step)) return no(429, 'slow down. try again in a few minutes.');
    if ((step === 'say' || step === 'next') && spentTooMuch()) return no(503, 'too many people are talking to it. come back in an hour.');
    return Response.json(await steps[step](body));
  } catch (e) {
    if (e?.say) return no(400, e.say);
    console.error(step, e?.status ?? '', e?.message);
    const asleep = /usage limits|credit balance|rate limit|overloaded/i.test(e?.message ?? '');
    return asleep ? no(503, 'it is asleep. come back later.') : no(500, 'something went wrong. try again.');
  }
}
