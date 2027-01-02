// Reading with no signal. This keeps one whole copy of the site on the device and never mixes two versions:
// files.json lists every file with its fingerprint, a copy counts only when every file in it matches, and a page
// that opened from the copy gets all its files from that same copy. When the site has changed, the page comes from
// the site as usual, and a new copy is made after it has opened. Once that copy is whole, and its version equals that of the
// open page, the page may use it too, so a signal lost on the very first visit costs nothing. If files.json is ever taken
// away, this removes itself, but only when the site says so on two different days. One odd answer, like the sign-in page of a
// public Wi-Fi, never costs anyone their copy.
// The Hebrew and Greek are kept only for those who ask. keep.js saves those files, each under its fingerprint; here a page is
// handed one only when the list of its own version names that very fingerprint. Recordings are kept the same way, with
// the times of their verses, and a player that asks for part of one gets just that part.

const SET = 'bs-set-', MORE = 'bs-more-', SOUND = 'bs-sound-', PAGES = 'bs-pages', WAIT = 3500, LIST = 'files.json', DAY = 20 * 3600e3;
const base = new URL('./', self.location).href, at = f => new URL(f, base).href;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

const noRoom = e => /Quota|NO_DEVICE_SPACE/i.test(`${e?.name} ${e?.message}`);      // Firefox has a name of its own for a full disk

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => {
  if (e.data === 'keep') e.waitUntil(keep().then(r => e.source?.postMessage({ kept: r }), x => e.source?.postMessage({ kept: false, full: noRoom(x) })));
  if (e.data?.use) e.waitUntil(tie(e.source?.id, e.data.use));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === 'GET' && u.href.startsWith(base + 'recordings/') && u.searchParams.has('s') && !u.searchParams.has('new')) { e.respondWith(sound(r)); return; }
  if (r.method !== 'GET' || !u.href.startsWith(base) || r.headers.has('range')) return;
  const f = u.href.slice(base.length).split(/[?#]/)[0];
  if (r.mode === 'navigate') { if (f === '' || f === 'index.html') e.respondWith(open(e)); return; }
  if (f === LIST || f === 'sw.js' || /^preview\//.test(f) || u.searchParams.has('new')) return;
  e.respondWith(file(e, f));
});

// the newest whole copy, or null
async function copy() {
  let best = null;
  for (const n of await caches.keys()) if (n.startsWith(SET + base)) { const d = await (await caches.open(n)).match(at('_whole')); if (d) { const j = await d.json(); if (!best || j.t > best.t) best = { ...j, name: n }; } }
  return best;
}
// the site's list: null when it can't be had, 'gone' when the site itself says that it has none. For a file it doesn't have, this
// site may answer with its own front page. Any other page in its place comes from something in between, and says nothing.
async function list(ms) {
  const stop = new AbortController(), t = ms && setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(at(LIST), { cache: 'no-cache', signal: stop.signal }); if (r.redirected) return null; if (r.status === 404) return 'gone'; if (!r.ok) return null;
    const x = await r.text(); let j = null; try { j = JSON.parse(x); } catch (e) { return /^\s*</.test(x) && /<title>[^<]*Bible Sphere/.test(x) ? 'gone' : null; }
    return j?.v && j.files ? j : null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}
// told that the list is gone: the first time only the hour is noted. Told again on another day, with no list seen in between, it goes.
async function gone(now) {
  try {
    const p = await pages(), k = at('_page/_gone'), was = await p.match(k); if (now !== 'gone') { if (now && was) await p.delete(k); return; }
    const t = was ? +await was.text() : 0, d = Date.now() - t; if (t && d > DAY) { await leave(); return true; } if (!t || d < 0) await p.put(k, new Response(String(Date.now())));
  } catch (e) {}
}
async function leave() { for (const n of await caches.keys()) if (n.startsWith(SET + base) || n === PAGES + base || n === MORE + base || n === SOUND + base) await caches.delete(n); await self.registration.unregister(); }

const pages = () => caches.open(PAGES + base);
// A page that came from the site is marked 'net:' and its version. It gets the copy of that version, and never another one's.
async function tie(id, v) {
  const name = SET + base + v; if (!id || !await caches.has(name) || !await (await caches.open(name)).match(at('_whole'))) return;
  const p = await pages(), of = async k => { const m = await p.match(at('_page/' + k)); return m && m.text(); }, last = await of('last'), net = 'net:' + v;
  if ((await of(id) ?? last ?? net) !== net) return;
  await p.put(at('_page/' + id), new Response(name)); if ((last ?? net) === net) await p.put(at('_page/last'), new Response(name));
}
// Which copy a page came from is written down under its id. '_room' stands there as long as such notes can be written. On a device
// with no room left even for that, the notes and '_room' go, every page then comes from the newest copy, and so do all its files.
const ROOM = at('_page/_room');
async function note(ids, name) {
  let p = null; try { p = await pages(); for (const k of ids) await p.put(at('_page/' + k), new Response(name)); if (!await p.match(ROOM)) await p.put(ROOM, new Response('')); return true; }
  catch (e) { try { for (const k of [...ids, '_room']) await p.delete(at('_page/' + k)); } catch (x) {} return false; }
}
async function noted(id) {
  let p = null; try { p = await pages(); } catch (e) {} const m = p && ((id && await p.match(at('_page/' + id))) || await p.match(at('_page/last')));
  return m ? m.text() : p && await p.match(ROOM) ? '' : (await copy())?.name || '';
}
async function open(e) {
  const have = await copy(); if (!have) return fetch(e.request);
  const now = await list(WAIT); if (await gone(now)) return fetch(e.request);
  let from = !now || now.v === have.v ? have.name : '', page = null;
  if (!from) try { page = await fetch(e.request); if (now === 'gone' && !page.ok) from = have.name; } catch (err) { from = have.name; }
  if (!await note(['last', e.resultingClientId].filter(Boolean), from || 'net:' + (now.v || now))) from = have.name;
  return from ? (await (await caches.open(from)).match(at('./'))) || fetch(e.request) : page;
}
async function file(e, f) {
  const from = await noted(e.clientId);
  if (from && await caches.has(from)) { const hit = await (await caches.open(from)).match(at(f)) || await extra(from, f); if (hit) return hit; }
  return fetch(e.request);
}
const named = new Map();
async function extra(name, f) {
  if (!named.has(name)) { const d = await (await caches.open(name)).match(at('_whole')); named.set(name, Object.assign({}, ...Object.values((await d?.json())?.more || {}))); }
  const sum = named.get(name)[f]; if (sum) for (const n of [MORE + base, SOUND + base]) { const hit = await caches.has(n) && await (await caches.open(n)).match(at('_sum/' + sum)); if (hit) return hit; }
  return null;
}

async function sound(r) {
  const hit = await caches.has(SOUND + base) && await (await caches.open(SOUND + base)).match(r.url.split('#')[0]); if (!hit) return fetch(r);
  const b = await hit.blob(), n = b.size, h = { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes' }, m = /^bytes=(\d*)-(\d*)$/.exec(r.headers.get('range') || '');
  if (!m || (!m[1] && !m[2])) return new Response(b, { headers: { ...h, 'content-length': String(n) } });
  const from = m[1] ? +m[1] : Math.max(0, n - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${n}` } });
  return new Response(b.slice(from, to + 1, 'audio/mpeg'), { status: 206, headers: { ...h, 'content-range': `bytes ${from}-${to}/${n}`, 'content-length': String(to - from + 1) } });
}

// makes the copy: files that haven't changed come from the last one, and every file is checked before it counts
let busy = null;
const keep = () => busy ||= make().finally(() => { busy = null; });
async function make() {
  const now = await list(); if (await gone(now)) return false; if (!now?.v) return !!await copy();
  const had = await copy(); if (had?.v === now.v) return { v: now.v, bytes: had.bytes, t: had.t };
  const name = SET + base + now.v, c = await caches.open(name), old = had && await caches.open(had.name), todo = Object.entries(now.files); let bytes = 0;
  const one = async ([f, sum]) => {
    let r = await c.match(at(f)), b;
    if (!r && old && had.files[f] === sum && (r = await old.match(at(f)))) await c.put(at(f), r.clone());
    if (r) { bytes += (await r.arrayBuffer()).byteLength; return; }
    r = await fetch(at(f), { cache: 'no-cache' }); if (!r.ok || r.redirected) throw new Error(f); b = await r.arrayBuffer();
    if (hex(await crypto.subtle.digest('SHA-256', b)).slice(0, 32) !== sum) throw new Error('Not the same: ' + f);
    await c.put(at(f), new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } })); bytes += b.byteLength;
  };
  await Promise.all(Array.from({ length: 4 }, async () => { while (todo.length) await one(todo.shift()); }));
  const t = Date.now(); await c.put(at('_whole'), new Response(JSON.stringify({ v: now.v, files: now.files, more: now.more, size: now.size, bytes, t })));
  // older copies go, unless a page that is still open came from one
  const p = await pages(); await p.put(ROOM, new Response('')).catch(() => {});
  const live = new Set((await self.clients.matchAll({ includeUncontrolled: true })).map(x => x.id)), used = new Set([name]);
  for (const k of await p.keys()) { const id = k.url.split('_page/')[1]; if (live.has(id)) used.add(await (await p.match(k)).text()); else if (id !== 'last' && !/^_/.test(id)) await p.delete(k); }
  for (const n of await caches.keys()) if (n.startsWith(SET + base) && !used.has(n)) await caches.delete(n);
  return { v: now.v, bytes, t };
}
