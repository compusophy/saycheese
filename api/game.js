import { again, next, say, start } from '../core/game.js';

const steps = { start, say, again, next };

export async function POST(request) {
  let step;
  try {
    const body = await request.json();
    step = body?.step;
    if (!Object.hasOwn(steps, step)) return Response.json({ error: 'unknown step' }, { status: 400 });
    return Response.json(await steps[step](body));
  } catch (e) {
    console.error(step, e?.status ?? '', e?.message);
    const asleep = /usage limits|credit balance|rate limit|overloaded/i.test(e?.message ?? '');
    return Response.json({ error: asleep ? 'it is asleep. come back later.' : 'something went wrong. try again.' }, { status: asleep ? 503 : 500 });
  }
}
