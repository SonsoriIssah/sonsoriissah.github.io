/* The online store for phone sync: a Neon Function in the Neon project "study-sync".
   It keeps one locked package per person and gives it back. The devices lock it with a secret code
   that never comes here, so this function cannot read what is inside (see "PHONE SYNC" in ../sync.js).

   Authorization: Bearer <room>   64 letters and digits made from the secret code
     GET  ?rev=3   200 the package, X-Rev says its number; 204 when 3 is still the newest; 404 when there is none
     PUT  ?rev=3   saves a package over number 3 (0: the first one); 409 when another device was quicker
     DELETE        removes the package

   Table: rooms (id text primary key, rev integer, body bytea, at timestamptz)
   Deploy from this folder:
     neon functions deploy sync --src sync.mjs --project-id jolly-hall-75979464 */
// One SQL query over HTTPS: what Neon's own library (@neondatabase/serverless) does, without needing the library.
const DB = process.env.DATABASE_URL, SQL_URL = `https://${new URL(DB).hostname.replace(/^[^.]+\./, 'api.')}/sql`;
async function sql(parts, ...values) {
  const query = parts.reduce((q, p, i) => q + '$' + i + p);
  const r = await fetch(SQL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': DB }, body: JSON.stringify({ query, params: values.map(String) }) });
  if (!r.ok) throw new Error('database answered ' + r.status);   // never log the text: it can hold the query
  return (await r.json()).rows;
}
const MAX = 3_000_000, ROOMS = 5;   // one person uses this. More rooms would only be strangers filling it.
const HEADERS = {
  'Access-Control-Allow-Origin': '*',   // also the copy opened from a folder, which has no address. The room is the key, not the address.
  'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Expose-Headers': 'X-Rev',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store'
};
const reply = (status, body = null, rev) => new Response(body, { status, headers: { ...HEADERS, ...(rev ? { 'X-Rev': String(rev) } : {}), ...(body ? { 'Content-Type': 'application/octet-stream' } : {}) } });

async function handle(request) {
  if (request.method === 'OPTIONS') return reply(204);
  const body = request.body ? Buffer.from(await request.arrayBuffer()) : Buffer.alloc(0);   // read it always: left unread, it makes the next save hang
  const room = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization') || '')?.[1];
  if (!room) return reply(401);
  const rev = Number(new URL(request.url).searchParams.get('rev') || 0);
  if (!Number.isInteger(rev) || rev < 0 || rev > 2e9) return reply(400);

  if (request.method === 'GET') {
    const [row] = await sql`SELECT rev, CASE WHEN rev = ${rev}::int THEN NULL ELSE encode(body, 'base64') END AS body FROM rooms WHERE id = ${room}`;
    if (!row) return reply(404);
    return row.body === null ? reply(204, null, row.rev) : reply(200, Buffer.from(row.body, 'base64'), row.rev);
  }
  if (request.method === 'PUT') {
    if (!body.length) return reply(400);
    if (body.length > MAX) return reply(413);
    const data = body.toString('base64');
    const [row] = rev
      ? await sql`UPDATE rooms SET rev = rev + 1, body = decode(${data}, 'base64'), at = now() WHERE id = ${room} AND rev = ${rev}::int RETURNING rev`
      : await sql`INSERT INTO rooms (id, rev, body) SELECT ${room}::text, 1, decode(${data}, 'base64') WHERE (SELECT count(*) FROM rooms) < ${ROOMS}::int ON CONFLICT (id) DO NOTHING RETURNING rev`;
    if (row) return reply(204, null, row.rev);
    const [there] = await sql`SELECT rev FROM rooms WHERE id = ${room}`;
    return there ? reply(409, null, there.rev) : reply(rev ? 404 : 507);
  }
  if (request.method === 'DELETE') { await sql`DELETE FROM rooms WHERE id = ${room}`; return reply(204); }
  return reply(405);
}

export default {
  async fetch(request) {
    try { return await handle(request); }
    catch (e) { console.error(e?.message || e); return reply(500); }
  }
};
