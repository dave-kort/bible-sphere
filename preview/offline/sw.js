const real = self.fetch.bind(self), OFF = 'no-signal-' + self.location; self.fetch = async (...a) => { if (await caches.has(OFF)) throw new TypeError('no signal'); return real(...a); };
// Reading with no signal. This keeps one whole copy of the site on the device and never mixes two versions:
// files.json lists every file with its fingerprint, a copy counts only when every file in it matches, and a page
// that opened from the copy gets all its files from that same copy. When the site has changed, the page comes from
// the site as usual, and a new copy is made after it has opened. Once that copy is whole, and its version equals that of the
// open page, the page may use it too, so a signal lost on the very first visit costs nothing. If files.json is ever taken
// away, this removes itself.
// The Hebrew and Greek are kept only for those who ask. keep.js saves those files, each under its fingerprint; here a page is
// handed one only when the list of its own version names that very fingerprint.

const SET = 'bs-set-', MORE = 'bs-more-', PAGES = 'bs-pages', WAIT = 3500, LIST = 'files.json';
const base = new URL('./', self.location).href, at = f => new URL(f, base).href;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => {
  if (e.data === 'keep') e.waitUntil(keep().then(r => e.source?.postMessage({ kept: r }), () => e.source?.postMessage({ kept: false })));
  if (e.data?.use) e.waitUntil(tie(e.source?.id, e.data.use));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || !u.href.startsWith(base) || r.headers.has('range')) return;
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
// the site's list: null when it can't be reached, 'gone' when the site no longer has one
async function list(ms) {
  const stop = new AbortController(), t = ms && setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(at(LIST), { cache: 'no-cache', signal: stop.signal }); if (r.status === 404) return 'gone'; if (!r.ok) return null;
    const x = await r.text(); let j = null; try { j = JSON.parse(x); } catch (e) { return /^\s*</.test(x) ? 'gone' : null; }
    return j?.v && j.files ? j : null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}
async function leave() { for (const n of await caches.keys()) if (n.startsWith(SET + base) || n === PAGES + base || n === MORE + base) await caches.delete(n); await self.registration.unregister(); }

const pages = () => caches.open(PAGES + base);
// A page that came from the site is marked 'net:' and its version. It gets the copy of that version, and never another one's.
async function tie(id, v) {
  const name = SET + base + v; if (!id || !await caches.has(name) || !await (await caches.open(name)).match(at('_whole'))) return;
  const p = await pages(), of = async k => { const m = await p.match(at('_page/' + k)); return m && m.text(); }, last = await of('last'), net = 'net:' + v;
  if ((await of(id) ?? last ?? net) !== net) return;
  await p.put(at('_page/' + id), new Response(name)); if ((last ?? net) === net) await p.put(at('_page/last'), new Response(name));
}
async function open(e) {
  const have = await copy(); if (!have) return fetch(e.request);
  const now = await list(WAIT); if (now === 'gone') { await leave(); return fetch(e.request); }
  let from = !now || now.v === have.v ? have.name : '', page = null;
  if (!from) try { page = await fetch(e.request); } catch (err) { from = have.name; }
  const p = await pages(); for (const k of ['last', e.resultingClientId]) if (k) await p.put(at('_page/' + k), new Response(from || 'net:' + now.v));
  return from ? (await (await caches.open(from)).match(at('./'))) || fetch(e.request) : page;
}
async function file(e, f) {
  const p = await pages(), m = (e.clientId && await p.match(at('_page/' + e.clientId))) || await p.match(at('_page/last')), from = m ? await m.text() : '';
  if (from && await caches.has(from)) { const hit = await (await caches.open(from)).match(at(f)) || await extra(from, f); if (hit) return hit; }
  return fetch(e.request);
}
const named = new Map();
async function extra(name, f) {
  if (!named.has(name)) { const d = await (await caches.open(name)).match(at('_whole')); named.set(name, Object.assign({}, ...Object.values((await d?.json())?.more || {}))); }
  const sum = named.get(name)[f]; return sum && await caches.has(MORE + base) ? (await caches.open(MORE + base)).match(at('_sum/' + sum)) : null;
}

// makes the copy: files that haven't changed come from the last one, and every file is checked before it counts
let busy = null;
const keep = () => busy ||= make().finally(() => { busy = null; });
async function make() {
  const now = await list(); if (now === 'gone') { await leave(); return false; } if (!now) return !!await copy();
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
  const p = await pages(), live = new Set((await self.clients.matchAll({ includeUncontrolled: true })).map(x => x.id)), used = new Set([name]);
  for (const k of await p.keys()) { const id = k.url.split('_page/')[1]; if (live.has(id)) used.add(await (await p.match(k)).text()); else if (id !== 'last') await p.delete(k); }
  for (const n of await caches.keys()) if (n.startsWith(SET + base) && !used.has(n)) await caches.delete(n);
  return { v: now.v, bytes, t };
}
self.addEventListener('fetch', e => { try { e.respondWith(self.fetch(e.request)); } catch (x) {} });
