/** A few small notes that outlive one request. On Vercel they lie in the connected Blob store, everywhere else in memory */
const cloud = process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN;
const blob = cloud ? await import('@vercel/blob') : null;
const memory = new Map();

export async function get(name) {
  if (!blob) return memory.get(name) ?? null;
  const found = await blob.get(name, { access: 'private', useCache: false });
  return found?.stream ? new Response(found.stream).text() : null;
}

/** writes a note only if there is none by that name yet, and gives back the one that is there now: the first one wins */
export async function keep(name, text, days) {
  if (!blob) { if (!memory.has(name)) memory.set(name, text); return memory.get(name); }
  try { await blob.put(name, text, { access: 'private', contentType: 'text/plain', ...(days ? { ttlDays: days } : {}) }); return text; }
  catch (e) { const first = await get(name); if (first === null) throw e; return first; }
}

/** the names that start the same, in the order of the alphabet */
export async function names(start, most = 1000) {
  if (!blob) return [...memory.keys()].filter((k) => k.startsWith(start)).sort().slice(0, most);
  return (await blob.list({ prefix: start, limit: most })).blobs.map((b) => b.pathname);
}
