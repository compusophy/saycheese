import { again, next, say, start } from '../core/game.js';

export const config = { maxDuration: 300 };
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
    return Response.json({ error: 'something went wrong. try again.' }, { status: 500 });
  }
}
