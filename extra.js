// BSB Sphere: listening, sound, people & places, quotations, reading plans, constellations, settings.
const $ = s => document.querySelector(s);

export async function init(App) {
const { N, T, vb, vc, vv, chOf, CH, BOOKS, GROUPS, groupOf, bookCh, bookFirst, bookN, ref, refR, chRef, esc, clip, bColor, verseIdx, QUOTES, CHRON, fmtYear, toast } = App;
const undelta = d => { let p = 0; return d.map(x => (p += x)); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };   // whole days, the same in every time zone
const dayKey = n => new Date(n * 864e5).toISOString().slice(0, 10);

// =============== storage: this browser, plus the viewer's private account space when available ===============
const KEY = 'bsb-sphere-v2';
let S = { read: [], days: [], plan: null, cons: [], notes: {}, prefs: {}, rc: {}, t: 0 };
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) S = { ...S, ...j }; } catch (e) {}
let remote = null, saving = false, dirty = false, saveT = null, where = 'browser';
const readSet = new Set(S.read);
App.readSet = readSet;
const refreshSaved = () => App.setSaved(S.cons.flatMap(c => c.v));
function save() {
  S.read = [...readSet]; S.t = Date.now(); refreshSaved();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  if (remote) { dirty = true; clearTimeout(saveT); saveT = setTimeout(flush, 1500); }
}
async function flush() {
  if (!remote || saving || !dirty) return;
  saving = true; dirty = false;
  try { await remote.set({ state: JSON.stringify(S), t: S.t }); }
  catch (e) { if (e && e.code === 'invalid_argument') { remote = null; where = 'browser'; } else dirty = true; }
  saving = false; if (dirty) saveT = setTimeout(flush, 3000);
}
(async () => {
  try {
    if (!window.claude || !window.claude.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    const doc = db.doc(`data/users/${id}/sphere`);
    const snap = await Promise.race([doc.get(), new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 10000))]);
    if (snap.exists) {
      const R = JSON.parse(snap.data().state || '{}');
      for (const c of R.read || []) readSet.add(c);
      S.days = [...new Set([...(S.days || []), ...(R.days || [])])];
      if ((R.t || 0) > (S.t || 0)) { S.plan = R.plan ?? S.plan; S.cons = R.cons || S.cons; S.notes = R.notes || S.notes; S.prefs = { ...S.prefs, ...(R.prefs || {}) }; }
    }
    remote = doc; where = 'account'; dirty = true; save(); applyPrefs(); refreshRead(); if (App.sideName === 'mine' || App.sideName === 'settings') App.renderSide({ keepScroll: true });
  } catch (e) { console.warn('account storage unavailable', e); }
})();

// =============== reading progress ===============
function refreshRead() {
  App.setReadChapters(readSet, ci => Math.min(1, 0.2 + 0.2 * (((S.rc || {})[ci] || 1) - 1)));
  const b = $('#rRead');
  if (App.sel >= 0) { const on = isRead(chOf[App.sel]); b.classList.toggle('gold', on); b.textContent = on ? '✓ Read' : '✓ Mark read'; b.setAttribute('aria-pressed', on); }
}
// A plan counts what you read since you started it. Plans begun before this change keep what they showed.
function planDone() {
  if (!S.plan || !PLANS[S.plan.id]) return new Set();
  if (!Array.isArray(S.plan.done)) S.plan.done = PLANS[S.plan.id].ch.filter(ci => readSet.has(ci));
  return new Set(S.plan.done);
}
const inPlan = ci => !!S.plan && !!PLANS[S.plan.id] && PLANS[S.plan.id].ch.includes(ci);
const isRead = ci => inPlan(ci) ? planDone().has(ci) : readSet.has(ci);
function markRead(ci, on = true) {
  if (inPlan(ci)) { const d = planDone(); if (on) d.add(ci); else d.delete(ci); S.plan.done = [...d]; }
  if (on) { readSet.add(ci); S.rc ||= {}; S.rc[ci] = (S.rc[ci] || 0) + 1; const d = today(); if (!S.days.includes(d)) S.days.push(d); } else readSet.delete(ci);
  save(); refreshRead();
  if (App.sideName === 'mine' || App.sideName === 'books') App.renderSide({ keepScroll: true });
}
$('#rRead').onclick = () => { if (App.sel < 0) return; const ci = chOf[App.sel], on = !isRead(ci); markRead(ci, on); if (on) { chime(76, 0.06); toast(`${chRef(ci)} marked as read`); } };
App.on('select', () => refreshRead());
const streak = () => { const set = new Set(S.days); let n = 0, d = dayNum(today()); if (!set.has(today())) d--; while (set.has(dayKey(d))) { n++; d--; } return n; };

// =============== reading plans ===============
const range = (a, b) => Array.from({ length: b - a }, (_, k) => a + k);
const NT0 = bookCh[39][0];
const PLANS = {
  year: { n: 'The whole Bible in a year', sub: 'Genesis to Revelation, about 85 verses a day', days: 365, ch: range(0, CH.length) },
  chron: { n: 'Chronological, in a year', sub: 'In the order events happened', days: 365, ch: CHRON.order },
  nt90: { n: 'New Testament in 90 days', sub: 'Matthew to Revelation', days: 90, ch: range(NT0, CH.length) },
  gospels: { n: 'The four Gospels in 30 days', sub: 'Matthew, Mark, Luke and John', days: 30, ch: range(bookCh[39][0], bookCh[42][bookCh[42].length - 1] + 1) },
  psalms: { n: 'Psalms in a month', sub: 'Five psalms a day', days: 30, ch: bookCh[18].slice() }
};
for (const p of Object.values(PLANS)) {
  const tot = p.ch.reduce((s, ci) => s + CH[ci].n, 0); p.split = []; let acc = 0, d = 0; p.split[0] = [];
  for (const ci of p.ch) { if (acc >= (d + 1) * tot / p.days && d < p.days - 1) { d++; p.split[d] = []; } p.split[d].push(ci); acc += CH[ci].n; }
  while (p.split.length < p.days) p.split.push([]);
}
refreshRead();
function planState() {
  if (!S.plan || !PLANS[S.plan.id]) return null;
  const p = PLANS[S.plan.id], dayIdx = Math.max(0, Math.min(p.days - 1, dayNum(today()) - dayNum(S.plan.start)));
  const have = planDone(), done = p.ch.filter(ci => have.has(ci)).length;
  let firstOpen = p.split.findIndex(d => d.some(ci => !have.has(ci))); if (firstOpen < 0) firstOpen = p.days;
  return { p, dayIdx, done, have, firstOpen, behind: Math.max(0, dayIdx - firstOpen) };
}

// =============== constellations and notes ===============
const uid = () => Math.random().toString(36).slice(2, 9);
let saveOpen = false, noteOpen = false;
App.cardActions = i => { const n = S.cons.filter(c => c.v.includes(i)).length; return `<button class="chip${n ? ' on' : ''}" data-act="save" aria-expanded="${saveOpen}">${n ? '★ Saved' : '☆ Save'}</button><button class="chip${S.notes[i] ? ' on' : ''}" data-act="note">✎ Note</button>`; };
App.cardExtra = i => {
  let h = '';
  if (saveOpen) h += `<div class="savebox"><div style="font-size:13px;color:var(--mute)">Add ${esc(ref(i))} to a constellation</div><div class="lst">${S.cons.map(c => `<button class="chip${c.v.includes(i) ? ' on' : ''}" data-act="tog" data-c="${c.id}">${c.v.includes(i) ? '★' : '☆'} ${esc(c.name)}</button>`).join('') || '<span style="font-size:13px;color:var(--faint)">No constellations yet.</span>'}</div><form data-form="newcon"><input name="n" placeholder="New constellation, e.g. Verses for hard days" maxlength="60" aria-label="New constellation name"><button class="chip gold">Create</button></form></div>`;
  if (noteOpen || S.notes[i]) h += `<textarea class="note" data-note="${i}" placeholder="Write a note on this verse…" aria-label="Note on ${esc(ref(i))}">${esc(S.notes[i] || '')}</textarea>`;
  return h;
};
App.noteHtml = k => S.notes[k] ? `<span class="nt">✎ ${esc(clip(S.notes[k], 140))}</span>` : '';
const rerenderCard = () => { const x = $('#rCardX'); if (x && App.sel >= 0) { x.innerHTML = App.cardExtra(App.sel); const a = document.querySelector('#rTop .acts'); if (a) a.innerHTML = App.cardActions(App.sel) + '<button class="chip" data-act="copy">Copy</button>'; } };
App.on('select', ({ i, prev }) => { if (i !== prev) { saveOpen = false; noteOpen = false; } });
App.on('action', ({ a, el, i }) => {
  if (a === 'save') { saveOpen = !saveOpen; rerenderCard(); if (saveOpen) setTimeout(() => $('#rCardX input')?.focus(), 30); }
  if (a === 'note') { noteOpen = !noteOpen || !!S.notes[i]; rerenderCard(); setTimeout(() => $('#rCardX textarea')?.focus(), 30); }
  if (a === 'tog') { const c = S.cons.find(c => c.id === el.dataset.c); if (!c) return; if (c.v.includes(i)) c.v = c.v.filter(x => x !== i); else { c.v.push(i); chime(81, 0.05); } c.t = Date.now(); save(); rerenderCard(); if (App.focus?.key === 'con:' + c.id) showCon(c, false); }
});
const rBody = $('#rBody');
rBody.addEventListener('submit', e => {
  const f = e.target.closest('[data-form=newcon]'); if (!f) return; e.preventDefault();
  const name = f.n.value.trim(); if (!name) return;
  const c = { id: uid(), name, v: [App.sel], t: Date.now() }; S.cons.push(c); save(); chime(81, 0.05); rerenderCard(); toast(`Started “${name}”`);
});
let noteT;
rBody.addEventListener('input', e => {
  const ta = e.target.closest('[data-note]'); if (!ta) return;
  const k = +ta.dataset.note, v = ta.value.trim();
  if (v) S.notes[k] = ta.value; else delete S.notes[k];
  clearTimeout(noteT); noteT = setTimeout(() => { save(); const p = document.querySelector(`#rChap p[data-i="${k}"]`); if (p) { p.querySelector('.nt')?.remove(); if (S.notes[k]) p.insertAdjacentHTML('beforeend', App.noteHtml(k)); } }, 600);
});
function showCon(c, fly = true) {
  const v = c.v.filter(i => i >= 0 && i < N);
  App.setFocus({ key: 'con:' + c.id, set: v, path: v, label: `★ <b>${esc(c.name)}</b> · ${v.length} verse${v.length === 1 ? '' : 's'}`, fly });
}
const conCode = c => 'c-' + (c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'verses') + '--' + c.v.map(i => i.toString(36)).join('-');
function parseCode(h) {
  const m = h.match(/^c-([a-z0-9-]*?)--([a-z0-9-]+)$/i); if (!m) return null;
  const v = m[2].split('-').map(x => parseInt(x, 36)).filter(x => x >= 0 && x < N).slice(0, 400);
  if (!v.length) return null;
  const name = m[1].replace(/-/g, ' ').replace(/^./, s => s.toUpperCase()) || 'Shared verses';
  return { id: 'shared', name, v, t: 0 };
}
let shared = null, conView = null, conConfirm = false;
App.on('hash', h => { const c = parseCode(h); if (!c) return; shared = c; conView = 'shared'; App.openSide('mine', { tab: 'cons' }); showCon(c); });

// =============== people, places, events ===============
let PEOPLE = null, PLACES = null, EVENTS = null; const vPeople = new Map(), vPlaces = new Map();
const metaReady = Promise.all([App.load('people.json'), App.load('places.json'), App.load('events.json')]).then(([p, l, e]) => {
  PEOPLE = p.map(r => ({ n: r[0], g: r[1], by: r[2], dy: r[3], d: r[4], v: undelta(r[5]), fa: r[6], mo: r[7], ch: r[8], sib: r[9], pa: r[10], ev: r[11], aka: r[12] || [] }));
  PLACES = l.map(r => ({ n: r[0], lat: r[1], lon: r[2], ty: r[3], d: r[4], v: undelta(r[5]) }));
  EVENTS = e.map(r => ({ t: r[0], y: r[1], v: r[2], pp: r[3], pl: r[4] }));
  PEOPLE.forEach((p, k) => { if (p.n === 'God' || p.v.length > 3000) return; for (const i of p.v) (vPeople.get(i) || vPeople.set(i, []).get(i)).push(k); });
  PLACES.forEach((p, k) => { for (const i of p.v) (vPlaces.get(i) || vPlaces.set(i, []).get(i)).push(k); });
  PEOPLE.forEach(p => { p.lc = p.n.toLowerCase(); }); PLACES.forEach(p => { p.lc = p.n.toLowerCase(); });
  if (App.sel >= 0 && document.body.classList.contains('reading')) { const x = document.querySelector('#rTop .card'); if (x && !document.querySelector('#rTop .tags')) x.insertAdjacentHTML('afterend', App.tagsHtml(App.sel)); }
}).catch(e => console.warn('people/places unavailable', e));
App.tagsHtml = i => {
  if (!PEOPLE) return '';
  const pp = (vPeople.get(i) || []).slice(0, 8), pl = (vPlaces.get(i) || []).slice(0, 5);
  if (!pp.length && !pl.length) return '';
  return `<div class="tags">${pp.map(k => `<button class="tag" data-person="${k}">${esc(PEOPLE[k].n)} <i>${PEOPLE[k].v.length}</i></button>`).join('')}${pl.map(k => `<button class="tag" data-place="${k}">⌖ ${esc(PLACES[k].n)}</button>`).join('')}</div>`;
};
App.searchExtra = q => {
  let h = '';
  const ql = q.trim().toLowerCase();
  if (/^c-[a-z0-9-]*--[a-z0-9-]+$/.test(ql)) { const c = parseCode(ql); if (c) h += `<button class="ri go" data-con="1"><span>Shared constellation · ${c.v.length} verses</span>${esc(c.name)}</button>`; pendingCode = c; }
  if (!PEOPLE || ql.length < 2 || /\d/.test(ql)) return h;
  const pm = PEOPLE.map((p, k) => [p, k]).filter(([p]) => p.lc.startsWith(ql)).sort((a, b) => b[0].v.length - a[0].v.length).slice(0, 3);
  const lm = PLACES.map((p, k) => [p, k]).filter(([p]) => p.lc.startsWith(ql)).sort((a, b) => b[0].v.length - a[0].v.length).slice(0, 2);
  h += pm.map(([p, k]) => `<button class="ri go" data-person="${k}"><span>Person · ${p.v.length.toLocaleString()} verses${p.by != null ? ' · born c. ' + fmtYear(p.by) : ''}</span>${esc(p.n)}</button>`).join('');
  h += lm.map(([p, k]) => `<button class="ri go" data-place="${k}"><span>Place${p.ty ? ' · ' + esc(p.ty.toLowerCase()) : ''} · ${p.v.length.toLocaleString()} verses</span>⌖ ${esc(p.n)}</button>`).join('');
  return h;
};
let pendingCode = null;
$('#results').addEventListener('click', e => { if (e.target.closest('[data-con]') && pendingCode) { shared = pendingCode; conView = 'shared'; App.openSide('mine', { tab: 'cons' }); showCon(shared); } }, true);

let person = -1, place = -1, pFilter = '', lFilter = '';
App.on('openPerson', async k => { await metaReady; person = k; App.openSide('explore', { tab: 'people' }); lightPerson(k); });
App.on('openPlace', async k => { await metaReady; place = k; App.openSide('explore', { tab: 'places' }); lightPlace(k); });
function lightPerson(k) {
  const p = PEOPLE[k];
  App.setFocus({ key: 'person', set: p.v, path: p.v.length <= 1500 ? p.v : null, label: `<b>${esc(p.n)}</b> · ${p.v.length.toLocaleString()} verses${p.v.length <= 1500 ? ', joined in reading order' : ''}` });
}
function lightPlace(k) { const p = PLACES[k]; App.setFocus({ key: 'place', set: p.v, label: `⌖ <b>${esc(p.n)}</b> · ${p.v.length.toLocaleString()} verses` }); }
const years = p => p.by != null || p.dy != null ? `c. ${p.by != null ? fmtYear(p.by) : '?'} – ${p.dy != null ? fmtYear(p.dy) : '?'}` : '';
function personPlaces(p) {
  const cnt = new Map(), first = new Map();
  p.v.forEach((i, n) => { for (const l of vPlaces.get(i) || []) { cnt.set(l, (cnt.get(l) || 0) + 1); if (!first.has(l)) first.set(l, n); } });
  return [...cnt].filter(([l]) => PLACES[l].lat != null).sort((a, b) => b[1] - a[1]).slice(0, 14).sort((a, b) => first.get(a[0]) - first.get(b[0])).map(([l]) => l);
}
function drawMap(cvs, hot, route) {
  const r = cvs.getBoundingClientRect(), D = Math.min(devicePixelRatio || 1, 2); cvs.width = r.width * D; cvs.height = r.height * D;
  const x = cvs.getContext('2d'); x.scale(D, D);
  const pts = hot.map(k => PLACES[k]).filter(p => p.lat != null);
  let lo0 = 28, lo1 = 42, la0 = 27, la1 = 38;
  for (const p of pts) { lo0 = Math.min(lo0, p.lon - 1.5); lo1 = Math.max(lo1, p.lon + 1.5); la0 = Math.min(la0, p.lat - 1.2); la1 = Math.max(la1, p.lat + 1.2); }
  const sx = r.width / (lo1 - lo0), sy = r.height / (la1 - la0), s = Math.min(sx, sy * 1.25);
  const cx = (lo0 + lo1) / 2, cy = (la0 + la1) / 2;
  const X = lon => r.width / 2 + (lon - cx) * s, Y = lat => r.height / 2 - (lat - cy) * s / 1.25;
  x.fillStyle = 'rgba(240,190,140,.3)';
  for (const p of PLACES) if (p.lat != null) { const px = X(p.lon), py = Y(p.lat); if (px > -2 && px < r.width + 2 && py > -2 && py < r.height + 2) x.fillRect(px - .7, py - .7, 1.4, 1.4); }
  if (route && pts.length > 1) { x.strokeStyle = 'rgba(242,153,74,.55)'; x.lineWidth = 1.2; x.setLineDash([3, 4]); x.beginPath(); pts.forEach((p, n) => n ? x.lineTo(X(p.lon), Y(p.lat)) : x.moveTo(X(p.lon), Y(p.lat))); x.stroke(); x.setLineDash([]); }
  x.font = '500 12px Inter, system-ui, sans-serif'; const boxes = [];
  pts.forEach((p, n) => {
    const px = X(p.lon), py = Y(p.lat);
    x.fillStyle = '#f2994a'; x.shadowColor = '#f2994a'; x.shadowBlur = 10; x.beginPath(); x.arc(px, py, n === 0 && !route ? 4.5 : 3.2, 0, 7); x.fill(); x.shadowBlur = 0;
    const w = x.measureText(p.n).width, lx = px + 6 + w > r.width ? px - 6 - w : px + 6, ly = py + 4;
    if (boxes.some(b => lx < b[0] + b[2] && lx + w > b[0] && ly - 11 < b[1] + 13 && ly + 2 > b[1])) return;
    boxes.push([lx, ly - 11, w, 13]); x.fillStyle = '#efe8d8'; x.fillText(p.n, lx, ly);
  });
}
const relChips = (lbl, arr) => arr && arr.length ? `<div class="rel"><div class="k">${lbl}</div>${arr.slice(0, 16).map(k => `<button class="tag" data-p="${k}">${esc(PEOPLE[k].n)}</button>`).join('')}</div>` : '';
const storyVerses = v => { const byCh = new Map(); for (const i of v) if (!byCh.has(chOf[i])) byCh.set(chOf[i], i); const a = [...byCh.values()]; if (a.length <= 24) return a; return Array.from({ length: 24 }, (_, k) => a[Math.round(k * (a.length - 1) / 23)]); };

App.SIDES.explore = {
  render(o, tab = 'people') {
    const tabs = [['people', 'People'], ['places', 'Places'], ['quotes', 'Old in the New']];
    if (!PEOPLE) { metaReady.then(() => App.sideName === 'explore' && App.renderSide()); return { grp: 'Explore', title: 'Loading…', tabs, html: '<div class="empty">Gathering 3,068 people and 1,286 places…</div>' }; }
    if (tab === 'people') {
      if (person >= 0) {
        const p = PEOPLE[person], evs = p.ev.map(k => EVENTS[k]).filter(e => e && e.v != null).sort((a, b) => a.y - b.y);
        const hasMap = personPlaces(p).length > 0;
        return { grp: 'Person', title: p.n, tabs, back: () => { person = -1; App.clearFocus('person'); App.renderSide(); },
          html: `<div class="prof"><div class="lm">${[p.g, years(p), `${p.v.length.toLocaleString()} verses`].filter(Boolean).map(esc).join(' · ')}${p.aka.length ? ` · also ${esc(p.aka.join(', '))}` : ''}</div>
            ${p.d ? `<p>${esc(p.d)}</p>` : ''}
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0"><button class="chip gold" data-act="story">Fly through their story</button><button class="chip" data-act="light">Light their verses</button></div>
            ${relChips('Father', p.fa)}${relChips('Mother', p.mo)}${relChips('Married to', p.pa)}${relChips('Brothers and sisters', p.sib)}${relChips('Children', p.ch)}
            ${evs.length ? `<div class="sec"><span><b>Timeline</b> · ${evs.length} events</span></div><ul class="tl">${evs.slice(0, 40).map(e => `<li><button data-i="${e.v}"><small>${e.y != null ? esc(fmtYear(e.y)) : ''}</small>${esc(e.t)}</button></li>`).join('')}</ul>` : ''}
            ${hasMap ? `<div class="sec"><span><b>Places in their story</b> · in order of first mention</span></div><div class="map"><canvas id="pmap"></canvas><span>Each faint dot is a place named in the Bible</span></div>` : ''}
            <div class="sec"><span><b>First mentions</b></span></div>${p.v.slice(0, 12).map(i => `<button class="xr" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${esc(clip(T[i], 110))}</button>`).join('')}
            <p class="credit">People, family links, dates and places: Theographic Bible Metadata (CC BY-SA 4.0). Dates are traditional estimates.</p></div>`,
          after: () => { if (hasMap) drawMap($('#pmap'), personPlaces(p), true); } };
      }
      const list = (pFilter ? PEOPLE.map((p, k) => [p, k]).filter(([p]) => p.lc.includes(pFilter)) : PEOPLE.map((p, k) => [p, k])).sort((a, b) => b[0].v.length - a[0].v.length).slice(0, 80);
      return { grp: 'Explore', title: 'People', tabs, html: `<input class="fin" id="pf" placeholder="Find a person, e.g. Ruth" value="${esc(pFilter)}" aria-label="Find a person">${list.map(([p, k]) => `<button class="li" data-p="${k}"><span>${esc(p.n)}<span class="sub">${esc([years(p), p.d ? clip(p.d.replace(/^[^a-z]*(the |a |an )?/i, m => m), 60) : ''].filter(Boolean).join(' · '))}</span></span><small>${p.v.length.toLocaleString()}</small></button>`).join('') || '<div class="empty">No one by that name.</div>'}`, after: b => { if (o.focusInput) { const i = b.querySelector('#pf'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } };
    }
    if (tab === 'places') {
      if (place >= 0) {
        const p = PLACES[place], near = p.lat != null ? PLACES.map((q, k) => [k, q.lat != null ? Math.hypot(q.lat - p.lat, (q.lon - p.lon) * Math.cos(p.lat * Math.PI / 180)) : 99]).filter(([k, d]) => k !== place && d < 0.6).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([k]) => k) : [];
        const ppl = new Map(); for (const i of p.v) for (const k of vPeople.get(i) || []) ppl.set(k, (ppl.get(k) || 0) + 1);
        const top = [...ppl].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k]) => k);
        return { grp: 'Place', title: p.n, tabs, back: () => { place = -1; App.clearFocus('place'); App.renderSide(); },
          html: `<div class="prof"><div class="lm">${[p.ty, p.lat != null ? `${p.lat.toFixed(2)}°N, ${p.lon.toFixed(2)}°E` : 'location uncertain', `${p.v.length.toLocaleString()} verses`].filter(Boolean).map(esc).join(' · ')}</div>
            ${p.lat != null ? `<div class="map"><canvas id="lmap"></canvas><span>Gold: ${esc(p.n)}${near.length ? ' and places nearby' : ''}</span></div>` : ''}
            ${p.d ? `<p>${esc(p.d)}</p>` : ''}
            ${top.length ? `<div class="rel"><div class="k">People found here</div>${top.map(k => `<button class="tag" data-p="${k}">${esc(PEOPLE[k].n)}</button>`).join('')}</div>` : ''}
            ${near.length ? `<div class="rel"><div class="k">Nearby</div>${near.map(k => `<button class="tag" data-l="${k}">⌖ ${esc(PLACES[k].n)}</button>`).join('')}</div>` : ''}
            <div class="sec"><span><b>Mentions</b></span></div>${p.v.slice(0, 14).map(i => `<button class="xr" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${esc(clip(T[i], 110))}</button>`).join('')}
            ${p.lat != null ? `<p class="credit"><a href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=9/${p.lat}/${p.lon}" target="_blank" rel="noopener">Open in OpenStreetMap</a></p>` : ''}</div>`,
          after: () => { if (p.lat != null) drawMap($('#lmap'), [place, ...near], false); } };
      }
      const list = (lFilter ? PLACES.map((p, k) => [p, k]).filter(([p]) => p.lc.includes(lFilter)) : PLACES.map((p, k) => [p, k])).sort((a, b) => b[0].v.length - a[0].v.length).slice(0, 80);
      return { grp: 'Explore', title: 'Places', tabs, html: `<input class="fin" id="lf" placeholder="Find a place, e.g. Bethlehem" value="${esc(lFilter)}" aria-label="Find a place"><div class="map"><canvas id="amap"></canvas><span>${PLACES.filter(p => p.lat != null).length.toLocaleString()} places with a known location</span></div>${list.map(([p, k]) => `<button class="li" data-l="${k}"><span>⌖ ${esc(p.n)}<span class="sub">${esc(p.ty || '')}</span></span><small>${p.v.length.toLocaleString()}</small></button>`).join('') || '<div class="empty">No place by that name.</div>'}`,
        after: b => { drawMap($('#amap'), list.slice(0, 12).map(([, k]) => k), false); if (o.focusInput) { const i = b.querySelector('#lf'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } };
    }
    // quotations
    const by = new Map(); for (const [nt, ot] of QUOTES) { const b = vb[ot]; by.set(b, (by.get(b) || 0) + 1); }
    const topB = [...by].sort((a, b) => b[1] - a[1]).slice(0, 8), mx = topB[0][1];
    const on = App.focus?.key === 'quotes';
    const groups = new Map(); for (const q of QUOTES) { const b = vb[q[0]]; (groups.get(b) || groups.set(b, []).get(b)).push(q); }
    return { grp: 'Explore', title: 'The Old in the New', tabs,
      html: `<p class="empty" style="margin-top:6px">${QUOTES.length} New Testament verses share their wording with an Old Testament passage they cross-reference: direct quotations and close echoes, found by matching the BSB’s own words.</p>
        <button class="chip ${on ? '' : 'gold'}" data-act="quotes">${on ? 'Hide the golden arcs' : 'Show them all as golden arcs'}</button>
        <div class="sec"><span><b>Most quoted books</b></span></div>
        ${topB.map(([b, n]) => `<div style="display:grid;grid-template-columns:110px 1fr 34px;gap:8px;align-items:center;font-size:13.5px;margin:6px 0"><span>${esc(BOOKS[b])}</span><span class="bar" style="margin:0"><i style="width:${n / mx * 100}%;background:${bColor(b)};box-shadow:none"></i></span><small style="text-align:right;color:var(--mute)">${n}</small></div>`).join('')}
        ${[...groups].map(([b, qs]) => `<div class="sec"><span><b>${esc(BOOKS[b])}</b> · ${qs.length}</span></div>${qs.slice(0, 30).map(([nt, ot, sp]) => `<button class="xr" data-i="${nt}"><span class="rf" style="color:${bColor(vb[nt])}">${esc(ref(nt))}</span><span class="rf" style="color:${bColor(vb[ot])}">← ${esc(refR(ot, sp))}</span>${esc(clip(T[nt], 90))}</button>`).join('')}`).join('')}` };
  },
  click(e) {
    const t = e.target;
    const pp = t.closest('[data-p]'), ll = t.closest('[data-l]'), vi = t.closest('[data-i]'), act = t.closest('[data-act]');
    if (pp) { person = +pp.dataset.p; App.renderSide({ tab: 'people' }); lightPerson(person); App.openSide('explore', { tab: 'people' }); return; }
    if (ll) { place = +ll.dataset.l; lightPlace(place); App.openSide('explore', { tab: 'places' }); return; }
    if (act) {
      const a = act.dataset.act;
      if (a === 'story') { const p = PEOPLE[person]; App.startJourney(storyVerses(p.v), p.n); }
      if (a === 'light') lightPerson(person);
      if (a === 'quotes') {
        if (App.focus?.key === 'quotes') App.clearFocus('quotes');
        else { const set = [...new Set(QUOTES.flatMap(q => [q[0], q[1]]))]; App.setFocus({ key: 'quotes', set, arcs: QUOTES.map(q => [q[0], q[1]]), label: `<b>Old in the New</b> · ${QUOTES.length} quotations and echoes`, fly: false }); App.flyTo(App.cam.lon, App.cam.lat, Math.max(App.cam.dist, 3)); }
        App.renderSide({ keepScroll: true }); return;
      }
      return;
    }
    if (vi) { App.emit('userSelect'); App.select(+vi.dataset.i); }
  },
  input(e) {
    if (e.target.id === 'pf') { pFilter = e.target.value.trim().toLowerCase(); App.renderSide({ focusInput: true }); }
    if (e.target.id === 'lf') { lFilter = e.target.value.trim().toLowerCase(); App.renderSide({ focusInput: true }); }
  }
};

// =============== My path panel: plan + constellations ===============
App.SIDES.mine = {
  render(o, tab = 'plan') {
    const tabs = [['plan', 'Reading plan'], ['cons', 'Constellations']];
    const syncNote = `<p class="credit">${where === 'account' ? 'Saved privately to your account, so it follows you to other devices.' : 'Saved in this browser.'}</p>`;
    if (tab === 'plan') {
      const st = planState(), tot = readSet.size;
      let h = `<div class="sec" style="margin-top:12px"><span><b>Your sphere</b></span><span>${streak() ? `${streak()}-day streak` : ''}</span></div>
        <div style="display:flex;align-items:baseline;gap:10px"><span class="big">${(tot / CH.length * 100).toFixed(tot && tot < 12 ? 1 : 0)}%</span><span style="color:var(--mute);font-size:14px">lit · ${tot.toLocaleString()} of ${CH.length.toLocaleString()} chapters read</span></div>
        <div class="bar"><i style="width:${tot / CH.length * 100}%"></i></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="chip${App.light ? ' gold' : ''}" data-act="light">${App.light ? 'Showing only what you’ve read' : 'Light up what I’ve read'}</button><button class="chip${App.heat ? ' gold' : ''}" data-act="heat">${App.heat ? 'Heat map on' : 'Reading heat map'}</button></div>`;
      if (st) {
        const { p, dayIdx, done, have, firstOpen, behind } = st, day = Math.min(firstOpen, dayIdx), list = p.split[Math.min(day, p.days - 1)] || [];
        h += `<div class="today"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b style="font-size:15px">${firstOpen >= p.days ? 'Plan complete' : `Day ${day + 1} of ${p.days}`}</b><small style="color:var(--mute)">${behind ? `${behind} day${behind > 1 ? 's' : ''} to catch up` : firstOpen > dayIdx ? 'ahead of schedule' : 'on track'}</small></div>
          <div style="color:var(--mute);font-size:13px;margin:2px 0 8px">${esc(p.n)}</div>
          ${list.map(ci => `<div style="display:flex;align-items:center;gap:4px"><button class="ck${have.has(ci) ? ' on' : ''}" data-ck="${ci}" aria-label="${have.has(ci) ? 'Read' : 'Mark read'}: ${esc(chRef(ci))}">${have.has(ci) ? '✓' : ''}</button><button class="li" data-go="${ci}"><span>${esc(chRef(ci))}</span><small>${CH[ci].n} verses</small></button></div>`).join('')}
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${list.some(ci => !have.has(ci)) ? `<button class="chip gold" data-act="readToday">Read today’s chapters</button><button class="chip" data-act="listenToday">Listen</button>` : ''}</div>
          <div class="bar" style="margin-top:12px"><i style="width:${done / p.ch.length * 100}%"></i></div><small style="color:var(--mute)">${done.toLocaleString()} of ${p.ch.length.toLocaleString()} chapters · started ${esc(S.plan.start)}</small></div>
          <button class="chip" data-act="endplan" style="margin-top:12px">${conConfirm === 'plan' ? 'Tap again to leave this plan' : 'Leave this plan'}</button>`;
      } else {
        h += `<div class="sec"><span><b>Start a plan</b> · each day’s reading lights up as you go</span></div>${Object.entries(PLANS).map(([k, p]) => `<button class="li" data-plan="${k}"><span>${esc(p.n)}<span class="sub">${esc(p.sub)}</span></span><small>${p.days} days</small></button>`).join('')}`;
      }
      return { grp: 'My path', title: 'Reading plan', tabs, html: h + syncNote };
    }
    // constellations
    const c = conView === 'shared' ? shared : S.cons.find(x => x.id === conView);
    if (c) {
      const isShared = c === shared;
      return { grp: isShared ? 'Shared with you' : 'Constellation', title: c.name, tabs, back: () => { conView = null; conConfirm = false; App.clearFocus(); App.renderSide(); },
        html: `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0">${isShared ? '<button class="chip gold" data-act="keep">Save to my constellations</button>' : ''}<button class="chip${isShared ? '' : ' gold'}" data-act="fly">Fly through</button><button class="chip" data-act="show">Show on sphere</button>${isShared ? '' : `<button class="chip" data-act="share">Share</button><button class="chip" data-act="del">${conConfirm === c.id ? 'Tap again to delete' : 'Delete'}</button>`}</div>
          <div id="shareBox"></div>
          ${c.v.length ? c.v.map((i, n) => `<div style="display:flex;align-items:flex-start;gap:2px"><button class="xr" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${n + 1}. ${esc(ref(i))}</span>${esc(clip(T[i], 130))}${S.notes[i] ? `<span class="nt" style="display:block;color:var(--gold);font-size:13px;font-style:italic;margin-top:2px">✎ ${esc(clip(S.notes[i], 120))}</span>` : ''}</button>${isShared ? '' : `<button class="ib" data-rm="${n}" aria-label="Remove ${esc(ref(i))}">×</button>`}</div>`).join('') : '<div class="empty">This constellation is empty. Open a verse and press Save to add it.</div>'}
          <p class="credit">Stars are joined in the order you saved them.</p>` };
    }
    return { grp: 'My path', title: 'Constellations', tabs,
      html: `<p class="empty" style="margin-top:8px">Gather verses into your own constellations. Open any verse, press <b style="color:var(--gold)">☆ Save</b>, and its star joins the shape. Notes you write stay with the verse.</p>
        ${S.cons.map(c => `<button class="li" data-con="${c.id}"><span>★ ${esc(c.name)}</span><small>${c.v.length} verse${c.v.length === 1 ? '' : 's'}</small></button>`).join('')}
        <form data-form="mk" style="display:flex;gap:6px;margin-top:12px"><input class="fin" name="n" style="margin:0" placeholder="New constellation name" maxlength="60" aria-label="New constellation name"><button class="chip gold" style="height:44px">Create</button></form>
        ${Object.keys(S.notes).length ? `<div class="sec"><span><b>Your notes</b> · ${Object.keys(S.notes).length}</span></div>${Object.keys(S.notes).map(Number).sort((a, b) => a - b).slice(0, 60).map(i => `<button class="xr" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${esc(clip(S.notes[i], 120))}</button>`).join('')}` : ''}${syncNote}` };
  },
  click(e) {
    const t = e.target, act = t.closest('[data-act]');
    const pl = t.closest('[data-plan]'), ck = t.closest('[data-ck]'), go = t.closest('[data-go]'), con = t.closest('[data-con]'), rm = t.closest('[data-rm]'), vi = t.closest('[data-i]');
    if (pl) { S.plan = { id: pl.dataset.plan, start: today(), done: [] }; save(); refreshRead(); App.renderSide({ keepScroll: true }); toast(`Started: ${PLANS[pl.dataset.plan].n}`); return; }
    if (ck) { const ci = +ck.dataset.ck; markRead(ci, !isRead(ci)); return; }
    if (go) { App.emit('userSelect'); App.select(CH[+go.dataset.go].s); return; }
    if (con) { conView = con.dataset.con; conConfirm = false; App.renderSide(); const c = S.cons.find(x => x.id === conView); if (c) showCon(c); return; }
    if (rm) { const c = S.cons.find(x => x.id === conView); c.v.splice(+rm.dataset.rm, 1); c.t = Date.now(); save(); showCon(c, false); App.renderSide({ keepScroll: true }); return; }
    if (act) {
      const a = act.dataset.act, st = planState(), c = conView === 'shared' ? shared : S.cons.find(x => x.id === conView);
      if (a === 'light') { setPref('light', !App.light); App.renderSide({ keepScroll: true }); }
      if (a === 'heat') { setPref('heat', !App.heat); App.renderSide({ keepScroll: true }); }
      if (a === 'readToday' && st) { const ci = st.p.split[Math.min(st.firstOpen, st.dayIdx)].find(x => !st.have.has(x)); if (ci != null) { App.emit('userSelect'); App.select(CH[ci].s); } }
      if (a === 'listenToday' && st) { const ci = st.p.split[Math.min(st.firstOpen, st.dayIdx)].find(x => !st.have.has(x)); if (ci != null) { App.closeSide(); startListen(CH[ci].s); } }
      if (a === 'endplan') { if (conConfirm === 'plan') { S.plan = null; conConfirm = false; save(); refreshRead(); } else conConfirm = 'plan'; App.renderSide({ keepScroll: true }); }
      if (!c) return;
      if (a === 'fly') App.startJourney(c.v, c.name);
      if (a === 'show') showCon(c);
      if (a === 'keep') { const k = { ...c, id: uid(), v: c.v.slice(), t: Date.now() }; S.cons.push(k); save(); shared = null; conView = k.id; App.renderSide(); toast(`Saved “${k.name}”`); }
      if (a === 'del') { if (conConfirm === c.id) { S.cons = S.cons.filter(x => x !== c); conView = null; conConfirm = false; save(); App.clearFocus(); } else conConfirm = c.id; App.renderSide({ keepScroll: true }); }
      if (a === 'share') {
        const code = conCode(c);
        try { history.replaceState(null, '', '#' + code); } catch (err) {}
        $('#shareBox').innerHTML = `<div class="today" style="margin:0 0 12px"><div style="color:var(--gold);font-weight:600;font-size:13px;margin-bottom:4px">Ready to share</div><p style="margin:0 0 8px;font-size:14px;color:#ddd6c4">This constellation is now in the page’s address, so the page’s own Share link carries it. You can also send this code; anyone can paste it into the search box.</p><code style="display:block;font-size:12.5px;color:var(--mute);margin-bottom:8px">${esc(code)}</code><button class="chip" data-act="copycode">Copy code</button></div>`;
      }
      if (a === 'copycode') { navigator.clipboard.writeText(conCode(c)).then(() => toast('Code copied'), () => toast('Copy is blocked here')); }
      return;
    }
    if (vi) { App.emit('userSelect'); App.select(+vi.dataset.i); }
  },
  submit(e) {
    const f = e.target.closest('[data-form=mk]'); if (!f) return;
    const name = f.n.value.trim(); if (!name) return;
    const c = { id: uid(), name, v: App.sel >= 0 ? [App.sel] : [], t: Date.now() }; S.cons.push(c); save(); conView = c.id; App.renderSide(); if (c.v.length) showCon(c);
  }
};

// =============== listening ===============
let tts = null, ttsTried = false;
const voiceName = () => { const v = 'speechSynthesis' in window ? speechSynthesis.getVoices().find(v => v.voiceURI === S.prefs.bvoice || v.name === S.prefs.bvoice) : null; return v ? v.name : 'Your phone’s voice'; };
// every voice the phone has: English first, then the rest by language
const allVoices = () => 'speechSynthesis' in window ? speechSynthesis.getVoices().slice().sort((a, b) => (/^en/i.test(b.lang) - /^en/i.test(a.lang)) || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name)) : [];
const player = $('#player');
// human narration: the BSB audio Bible, read by Bob Souer or Barry Hays (public domain), one recording per chapter from openbible.com
const AB = 'Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti 2Ti Tts Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev'.split(' ');
const NARR = { souer: { n: 'Bob Souer', dir: 'souer', sfx: '' }, hays: { n: 'Barry Hays', dir: 'hays', sfx: '_H' } };
// reading aloud uses the phone's own voices only; the recordings and Claude voices are off
const narrator = () => null;
const narrUrl = (ci, k) => { const C = CH[ci], nb = NARR[k]; return `https://openbible.com/audio/${nb.dir}/BSB_${String(C.b + 1).padStart(2, '0')}_${AB[C.b]}_${String(C.c).padStart(3, '0')}${nb.sfx}.mp3`; };
let narrBlocked = false;
const aud = new Audio(); aud.preload = 'auto';
function playNarration(ci, from, k, token) {
  const C = CH[ci], all = []; for (let j = C.s; j < C.s + C.n; j++) if (T[j]) all.push(j);
  const lens = all.map(j => T[j].length + 14), tot = lens.reduce((a, b) => a + b, 0), cum = []; let acc = 0;
  for (const l of lens) { cum.push(acc / tot); acc += l; }
  return new Promise((res, rej) => {
    let intro = 2.5, last = -1, started = false;
    L.rej = rej;
    const at = () => {
      if (!L || L.token !== token) return; const d = aud.duration; if (!d || !isFinite(d)) return;
      const f = Math.max(0, (aud.currentTime - intro) / Math.max(1, d - intro - 1)); let n = 0;
      while (n + 1 < cum.length && cum[n + 1] <= f) n++;
      if (all[n] !== last) { last = all[n]; highlightSpeak(last); }
    };
    aud.onloadedmetadata = () => { intro = Math.min(4, 1.5 + aud.duration * 0.01); const n = Math.max(0, all.indexOf(from)); if (n > 0) aud.currentTime = intro + cum[n] * (aud.duration - intro - 1); };
    aud.ontimeupdate = at;
    aud.onplaying = () => { started = true; };
    aud.onended = () => res();
    aud.onerror = () => rej({ code: 'narr', started });
    aud.src = narrUrl(ci, k); aud.playbackRate = +$('#plRate').value;
    const p = aud.play(); if (p) p.catch(e => rej({ code: e && e.name === 'NotAllowedError' ? 'gesture' : 'narr', started }));
  });
}
let L = null; // { i, end, paused, token }
App.speaking = false;
async function getTTS() {
  ttsTried = true; tts = null; return null;
  try { if (window.claude?.use) tts = await Promise.race([window.claude.use('tts'), new Promise(r => setTimeout(() => r(null), 4000))]); } catch (e) { tts = null; }
  if (tts) { tts.onLine(({ id }) => { if (L && id && id[0] === 'v') highlightSpeak(+id.slice(1)); }); tts.onState(({ state, reason }) => { if (state === 'idle' && reason === 'viewer_stopped') stopListen(); if (state === 'idle' && reason === 'not_granted') { tts = null; } }); }
  return tts;
}
function highlightSpeak(i) {
  if (!L) return;
  L.i = i;
  const same = App.sel >= 0 && chOf[App.sel] === chOf[i];
  App.select(i, { open: true, quiet: same, dist: Math.min(Math.max(App.cam.dist, 1.4), 1.7), dur: 1400 });
  document.querySelectorAll('#rChap p.speak').forEach(p => p.classList.remove('speak'));
  document.querySelector(`#rChap p[data-i="${i}"]`)?.classList.add('speak');
  $('#plRef').textContent = ref(i); $('#plSub').textContent = `${voiceName()} · reading aloud`;
}
async function startListen(from) {
  stopListen(true);
  App.stopJourney();
  if (!narrator()) await getTTS();
  L = { token: Math.random(), paused: false, i: from };
  App.speaking = true; player.classList.add('on'); $('#bListen').classList.add('hot'); $('#rListen').classList.add('hot');
  try { ac && ac.resume(); } catch (e) {}
  speakChapter(from, L.token);
}
async function speakChapter(from, token) {
  const ci = chOf[from], C = CH[ci], verses = [];
  for (let k = from; k < C.s + C.n; k++) if (T[k]) verses.push(k);
  const nk = narrator(); L.mode = nk ? 'narr' : 'voice'; L.k = nk;
  highlightSpeak(from);
  const rate = +$('#plRate').value;
  try {
    if (nk) await playNarration(ci, from, nk, token);
    else if (tts) {
      const lines = (from === C.s ? [{ text: `${BOOKS[C.b]}, chapter ${C.c}.`, id: 'h' }] : []).concat(verses.map(k => ({ text: T[k], id: 'v' + k })));
      await tts.speak(lines, { voice: S.prefs.voice || 'buttery', rate });
    } else {
      if (!('speechSynthesis' in window)) { toast('This browser cannot read aloud'); stopListen(); return; }
      const vs = speechSynthesis.getVoices(), pick = vs.find(v => v.voiceURI === S.prefs.bvoice || v.name === S.prefs.bvoice) || vs.find(v => /en[-_]/i.test(v.lang) && /natural|premium|enhanced|google/i.test(v.name)) || vs.find(v => /^en/i.test(v.lang));
      // guard: a device with no working voice ends each line at once; stop rather than race ahead
      await new Promise((res, rej) => {
        let n = 0, fast = 0;
        const say = () => {
          if (!L || L.token !== token) return rej(new Error('stopped'));
          if (n >= verses.length) return res();
          const k = verses[n++], u = new SpeechSynthesisUtterance(T[k]); let t0 = 0;
          if (pick) u.voice = pick; u.rate = +$('#plRate').value;
          u.onstart = () => { t0 = performance.now(); highlightSpeak(k); };
          u.onend = () => { if (!t0 || performance.now() - t0 < Math.max(300, T[k].length * 15)) { if (++fast >= 3) return rej({ code: 'novoice' }); } else fast = 0; say(); };
          u.onerror = e => e.error === 'interrupted' || e.error === 'canceled' ? rej(e) : (++fast >= 3 ? rej({ code: 'novoice' }) : say());
          speechSynthesis.speak(u);
        };
        say();
      });
    }
  } catch (e) {
    if (L && L.token === token && e && (e.code === 'narr' || e.code === 'gesture') && L.mode === 'narr') {
      if (e.code === 'gesture') { toast('Tap Listen again to start the recording'); stopListen(); return; }
      narrBlocked = true; toast(`${NARR[L.k].n}’s recording could not play inside this page. Using the built-in voice; “Open recording” plays it in a new tab.`);
      if (!tts) await getTTS(); if (!L || L.token !== token) return;
      return speakChapter(from, token);
    }
    if (L && L.token === token && e) {
      if (e.code === 'rate_limited') toast('The voice needs a moment; try again shortly');
      else if (e.code === 'novoice') toast('This device did not read aloud. Try another voice in Settings.');
      else if (e.code === 'not_granted') { tts = null; toast('The Claude voice is off here; using your device’s voice next time'); }
    }
    if (!L || L.token !== token) return; stopListen(); return;
  }
  if (!L || L.token !== token) return;
  markRead(ci, true);
  if (S.prefs.cont !== false && ci + 1 < CH.length) speakChapter(CH[ci + 1].s, token); else stopListen();
}
function stopListen(silent) {
  if (L) L.token = -1; L = null; App.speaking = false;
  try { tts && tts.stop(); } catch (e) {}
  try { aud.onended = aud.onerror = aud.ontimeupdate = null; aud.pause(); } catch (e) {}
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {}
  player.classList.remove('on'); $('#bListen').classList.remove('hot'); $('#rListen').classList.remove('hot');
  document.querySelectorAll('#rChap p.speak').forEach(p => p.classList.remove('speak'));
}
App.on('stopListen', () => stopListen());
App.on('userSelect', () => { if (L) stopListen(); });
App.on('journey', on => { if (on && L) stopListen(); });
$('#plStop').onclick = () => stopListen();
$('#plPause').onclick = () => {
  if (!L) return; L.paused = !L.paused;
  try { if (L.mode === 'narr') L.paused ? aud.pause() : aud.play(); else if (tts) L.paused ? tts.pause() : tts.resume(); else L.paused ? speechSynthesis.pause() : speechSynthesis.resume(); } catch (e) {}
  $('#plPause').innerHTML = L.paused ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg>' : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
  $('#plPause').setAttribute('aria-label', L.paused ? 'Resume' : 'Pause');
};
$('#plRate').onchange = () => { try { aud.playbackRate = +$('#plRate').value; tts && tts.setRate(+$('#plRate').value); } catch (e) {} };
const listenToggle = () => { if (App.speaking) { stopListen(); return; } startListen(App.sel >= 0 ? App.sel : verseIdx(0, 1, 1)); };
$('#bListen').onclick = listenToggle; $('#rListen').onclick = listenToggle;

// =============== ambient sound ===============
let ac = null, master = null, verb = null, oscs = [], curChord = -1, chimeT = 0;
const CHORDS = [[50, 57, 62, 66], [45, 52, 57, 61], [47, 54, 59, 62], [43, 50, 55, 59], [40, 47, 52, 55], [50, 57, 64, 66], [45, 52, 59, 61], [43, 50, 57, 59], [40, 47, 54, 55], [47, 54, 57, 62]];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function audio() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ac = new AC(); master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
  verb = ac.createConvolver(); const len = ac.sampleRate * 4, buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  verb.buffer = buf; const vg = ac.createGain(); vg.gain.value = 0.6; verb.connect(vg); vg.connect(master);
  return ac;
}
function startDrone() {
  if (!audio() || oscs.length) return;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.4;
  const lfo = ac.createOscillator(), lfg = ac.createGain(); lfo.frequency.value = 0.05; lfg.gain.value = 260; lfo.connect(lfg); lfg.connect(lp.frequency); lfo.start();
  const dg = ac.createGain(); dg.gain.value = 0.0; lp.connect(dg); dg.connect(master); dg.connect(verb);
  for (let k = 0; k < 5; k++) { const o = ac.createOscillator(), og = ac.createGain(); o.type = k % 2 ? 'triangle' : 'sine'; o.frequency.value = hz(CHORDS[0][k % 4] + (k === 4 ? 12 : 0)); o.detune.value = (k - 2) * 4; og.gain.value = k === 4 ? 0.05 : 0.11; o.connect(og); og.connect(lp); o.start(); oscs.push(o); }
  oscs.dg = dg; dg.gain.setTargetAtTime(0.5, ac.currentTime, 2.5);
}
function stopDrone() { if (!oscs.length) return; oscs.dg.gain.setTargetAtTime(0, ac.currentTime, 0.8); const os = oscs; oscs = []; setTimeout(() => os.forEach(o => { try { o.stop(); } catch (e) {} }), 4000); curChord = -1; }
function setChord(g) { if (!oscs.length || g === curChord) return; curChord = g; const ch = CHORDS[g]; oscs.forEach((o, k) => o.frequency.setTargetAtTime(hz(ch[k % ch.length] + (k === 4 ? 12 : 0)), ac.currentTime, 1.6)); }
function chime(m, vol = 0.04) {
  if (!S.prefs.chimes || !audio() || ac.state !== 'running') return;
  const now = ac.currentTime; if (now - chimeT < 0.07) return; chimeT = now;
  for (const [mul, v] of [[1, 1], [2.01, 0.35], [3.98, 0.12]]) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = hz(m) * mul;
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol * v, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    o.connect(g); g.connect(master); g.connect(verb); o.start(now); o.stop(now + 2.4);
  }
}
const PENT = [0, 2, 4, 7, 9];
App.on('hover', i => chime(72 + PENT[vb[i] % 5] + 12 * ((vb[i] / 5 | 0) % 2), 0.025));
App.on('select', ({ i, prev }) => { if (i !== prev && !L) chime(64 + PENT[groupOf[vb[i]] % 5], 0.04); });
let ambT = 0;
App.on('frame', dt => { if (!oscs.length) return; ambT += dt; if (ambT > 1.2) { ambT = 0; const c = App.sel >= 0 && document.body.classList.contains('reading') ? App.sel : App.centerVerse(); if (c >= 0) setChord(groupOf[vb[c]]); } });
function soundOn() { const a = audio(); if (!a) return; a.resume(); master.gain.setTargetAtTime(S.prefs.sound ? 0.22 : (S.prefs.chimes ? 0.22 : 0), a.currentTime, 0.5); if (S.prefs.sound) startDrone(); else stopDrone(); }
App.on('gesture', () => { if ((S.prefs.sound || S.prefs.chimes) && (!ac || ac.state !== 'running')) soundOn(); });

// =============== settings ===============
function setPref(k, v) {
  S.prefs[k] = v; save(); applyPrefs();
  if (k === 'sound' || k === 'chimes') soundOn();
}
function applyPrefs() {
  const p = S.prefs;
  App.view.arcs = p.arcs !== false; App.view.fly = p.fly !== false; App.view.thread = !!p.thread; App.view.labels = p.labels !== false;
  App.setLight(!!p.light); App.setHeat(!!p.heat);
  document.documentElement.style.setProperty('--fs', p.fs || 1);
  if (p.quality && p.quality !== App.quality) App.setQuality(p.quality);
}
applyPrefs();
const sw = (k, on, label, sub) => `<div class="opt"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><button class="sw" role="switch" aria-checked="${!!on}" data-pref="${k}" aria-label="${label}"></button></div>`;
App.SIDES.settings = {
  render() {
    const p = S.prefs;
    const bvs = allVoices();
    return { grp: 'Settings', title: 'View & sound', html: `
      <div class="sec"><span><b>The sphere</b></span></div>
      ${sw('arcs', p.arcs !== false, 'Cross-reference arcs')}${sw('fly', p.fly !== false, 'Glide to cross-references', 'Off jumps straight to the verse')}${sw('thread', !!p.thread, 'Reading thread', 'The spiral that joins every verse in order')}${sw('labels', p.labels !== false, 'Labels', 'Books, eras, themes, chapters and verses')}${sw('light', !!p.light, 'Light up what I’ve read', 'Everything else dims')}
${sw('heat', !!p.heat, 'Reading heat map', 'Chapters warm from ember to gold the more you read them')}${sw('votd', p.votd !== false, 'Verse of the day', 'Opens by flying you to a new verse each day')}${sw('haptics', p.haptics !== false, 'Haptics', 'A soft tap when you land on a verse or pass into a new book')}
      <div class="sec"><span><b>Sound</b></span></div>
      ${sw('sound', !!p.sound, 'Ambient music', 'Chords shift with the part of the Bible you face')}${sw('chimes', !!p.chimes, 'Star chimes', 'A soft note as you pass over verses')}
      <div class="sec"><span><b>Listening</b></span></div>
      <div class="opt"><span>Voice<small>${bvs.length ? `${bvs.length} voice${bvs.length === 1 ? '' : 's'} on this device` : 'Your device’s voices load when you first listen'}</small></span><select data-pref="bvoice" style="max-width:52%"><option value="">Automatic</option>${bvs.map(v => `<option value="${esc(v.voiceURI)}"${p.bvoice === v.voiceURI || p.bvoice === v.name ? ' selected' : ''}>${esc(v.name)} · ${esc(v.lang)}</option>`).join('')}</select></div>
      <button class="chip" data-act="tryvoice" style="margin:8px 0 2px">▶ Try this voice</button>
      ${sw('cont', p.cont !== false, 'Keep going', 'Carry on into the next chapter')}
      <div class="sec"><span><b>Reading</b></span></div>
      <div class="opt"><span>Text size</span><span style="display:flex;gap:4px;align-items:center"><button class="chip" data-fs="-1" aria-label="Smaller text">A−</button><span style="min-width:44px;text-align:center;font-size:14px">${Math.round((p.fs || 1) * 100)}%</span><button class="chip" data-fs="1" aria-label="Larger text">A+</button></span></div>
      <div class="opt"><span>Quality<small>Auto eases off on slower devices</small></span><select data-pref="quality">${['auto', 'high', 'low'].map(q => `<option value="${q}"${(p.quality || 'auto') === q ? ' selected' : ''}>${q[0].toUpperCase() + q.slice(1)}</option>`).join('')}</select></div>
      <div class="kbd"><b style="color:var(--ink)">Keys</b><br><kbd>/</kbd> search · <kbd>←</kbd> <kbd>→</kbd> verses · <kbd>[</kbd> <kbd>]</kbd> chapters · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> canon, time, themes · <kbd>L</kbd> listen · <kbd>J</kbd> journey · <kbd>B</kbd> books · <kbd>E</kbd> explore · <kbd>M</kbd> my path · <kbd>R</kbd> random · <kbd>0</kbd> reset · <kbd>Esc</kbd> back</div>
      <button class="chip" data-act="reset" style="margin-top:14px">Reset the view</button>
      <p class="credit">${where === 'account' ? 'Your reading, notes, constellations and settings are saved privately to your account.' : 'Your reading, notes, constellations and settings are saved in this browser.'}</p>` };
  },
  click(e) {
    const s = e.target.closest('.sw'), f = e.target.closest('[data-fs]'), a = e.target.closest('[data-act=reset]');
    if (e.target.closest('[data-act=tryvoice]') && 'speechSynthesis' in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(`${T[verseIdx(18, 23, 1)]} ${'Psalm 23, verse 1.'}`); const v = speechSynthesis.getVoices().find(v => v.voiceURI === S.prefs.bvoice || v.name === S.prefs.bvoice); if (v) u.voice = v; speechSynthesis.speak(u); }
    if (s) { const k = s.dataset.pref, on = s.getAttribute('aria-checked') !== 'true'; s.setAttribute('aria-checked', on); setPref(k, on); }
    if (f) { setPref('fs', Math.max(0.85, Math.min(1.4, Math.round(((S.prefs.fs || 1) + f.dataset.fs * 0.1) * 100) / 100))); App.renderSide({ keepScroll: true }); }
    if (a) App.resetView();
  },
  change(e) { const s = e.target.closest('select[data-pref]'); if (s) setPref(s.dataset.pref, s.value); }
};
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { if (App.sideName === 'settings') App.renderSide({ keepScroll: true }); };
// a soft tap when you land: vibration where the phone allows it, and the switch trick Safari on iPhone answers with a tick
const hapEl = (() => { const l = document.createElement('label'); l.className = 'sr'; l.setAttribute('aria-hidden', 'true'); const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; l.appendChild(i); l.addEventListener('click', e => e.stopPropagation()); document.body.appendChild(l); return l; })();
function buzz() { if (S.prefs.haptics === false) return; try { if (navigator.vibrate) navigator.vibrate(14); else hapEl.click(); } catch (e) {} }
App.on('land', () => buzz());
App.on('crossBook', () => { if (S.prefs.haptics === false) return; try { if (navigator.vibrate) navigator.vibrate(6); else hapEl.click(); } catch (e) {} });
App.on('userSelect', () => buzz());
// verse of the day: the same verse all day, a new one tomorrow
const VOTD = ['Genesis 1:1', 'Genesis 28:15', 'Exodus 14:14', 'Numbers 6:24', 'Deuteronomy 31:6', 'Joshua 1:9', 'Ruth 1:16', '1 Samuel 16:7', '2 Samuel 22:31', '1 Kings 8:56', '1 Chronicles 16:34', '2 Chronicles 7:14', 'Nehemiah 8:10', 'Job 19:25', 'Psalms 1:3', 'Psalms 16:11', 'Psalms 23:1', 'Psalms 27:1', 'Psalms 34:8', 'Psalms 37:4', 'Psalms 46:10', 'Psalms 51:10', 'Psalms 90:12', 'Psalms 103:12', 'Psalms 118:24', 'Psalms 119:105', 'Psalms 121:1', 'Psalms 139:14', 'Proverbs 3:5', 'Proverbs 16:3', 'Proverbs 18:10', 'Ecclesiastes 3:1', 'Isaiah 9:6', 'Isaiah 26:3', 'Isaiah 40:31', 'Isaiah 41:10', 'Isaiah 53:5', 'Jeremiah 29:11', 'Lamentations 3:22', 'Micah 6:8', 'Habakkuk 3:19', 'Zephaniah 3:17', 'Matthew 5:14', 'Matthew 6:33', 'Matthew 11:28', 'Matthew 28:20', 'Mark 10:27', 'Luke 1:37', 'Luke 6:31', 'John 1:5', 'John 3:16', 'John 8:12', 'John 11:25', 'John 14:6', 'John 14:27', 'John 15:5', 'John 16:33', 'Acts 1:8', 'Romans 5:8', 'Romans 8:28', 'Romans 8:38', 'Romans 12:2', 'Romans 15:13', '1 Corinthians 13:4', '1 Corinthians 16:14', '2 Corinthians 5:17', '2 Corinthians 12:9', 'Galatians 2:20', 'Galatians 5:22', 'Ephesians 2:8', 'Ephesians 3:20', 'Philippians 4:6', 'Philippians 4:13', 'Colossians 3:23', '1 Thessalonians 5:16', '2 Timothy 1:7', 'Hebrews 11:1', 'Hebrews 12:1', 'Hebrews 13:8', 'James 1:5', '1 Peter 5:7', '1 John 1:9', '1 John 4:19', 'Revelation 3:20', 'Revelation 21:4', 'Revelation 22:21'];
function verseOfDay() {
  const list = VOTD.map(r => { const m = r.match(/^(.+) (\d+):(\d+)$/), b = BOOKS.indexOf(m[1]); return b < 0 || +m[2] > bookCh[b].length ? -1 : verseIdx(b, +m[2], +m[3]); }).filter(i => i >= 0 && T[i]);
  return list.length ? list[dayNum(today()) % list.length] : -1;
}
App.verseOfDay = verseOfDay;
if (S.prefs.votd !== false && !location.hash) setTimeout(() => {
  const i = verseOfDay(); if (i < 0 || App.sel >= 0 || App.speaking) return;
  App.select(i, { open: false, dist: 1.62, dur: 3600 });
  setTimeout(() => { if (App.sel === i) App.showCaption(`Verse of the day · ${ref(i)}`, T[i], bColor(vb[i]), 10000); }, 3500);
}, 4600);
refreshSaved();
App.extra = { S, PLANS, startListen, stopListen };
}
