// Hands out the recordings and their list, kept in the site's own storage. It only reads: nothing sent here can change a file.
// It needs one thing in the project's settings: an R2 bucket bound under the name RECORDINGS.

const NAME = /^(souer|hays|gilbert)\/BSB_\d\d_[1-3A-Z][A-Za-z]{2}_\d{3}(_H|_G)?\.mp3$/;

export async function onRequest({ request, env, params }) {
  const key = [].concat(params.path || []).join('/'), list = key === 'list.json', no = (status, more) => new Response(null, { status, headers: { 'cache-control': 'no-store', ...more } });
  if (request.method !== 'GET' && request.method !== 'HEAD') return no(405, { allow: 'GET, HEAD' });
  if (!env.RECORDINGS || !(list || NAME.test(key))) return no(404);
  const head = request.method === 'HEAD', part = !head && request.headers.has('range') && !request.headers.has('if-range');
  let o; try { o = head ? await env.RECORDINGS.head(key) : await env.RECORDINGS.get(key, part ? { range: request.headers } : undefined); }
  catch (e) { if (!String(e?.message).endsWith('(10039)')) throw e; const h = await env.RECORDINGS.head(key); return h ? no(416, { 'content-range': `bytes */${h.size}` }) : no(404); }
  if (!o) return no(404);
  const h = new Headers({ 'content-type': list ? 'application/json' : 'audio/mpeg', 'accept-ranges': 'bytes', etag: o.httpEtag, 'x-content-type-options': 'nosniff',
    'cache-control': list ? 'no-cache' : new URL(request.url).searchParams.has('s') ? 'public, max-age=31536000, immutable' : 'public, max-age=86400' });
  const r = part && o.range, some = r && r.length > 0 && r.length < o.size;
  if (some) h.set('content-range', `bytes ${r.offset}-${r.offset + r.length - 1}/${o.size}`); h.set('content-length', String(some ? r.length : o.size));
  return new Response(head ? null : o.body, { status: some ? 206 : 200, headers: h });
}
