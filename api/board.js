import { board } from '../core/board.js';

/** everybody sees the same list, so one look at the store every 20 seconds is enough for any number of visitors */
export async function GET() {
  try { return Response.json(await board(), { headers: { 'cache-control': 'public, max-age=0, s-maxage=20, stale-while-revalidate=600' } }); }
  catch (e) { console.error('board', e?.message); return Response.json({ error: 'the board does not load right now.' }, { status: 503 }); }
}
