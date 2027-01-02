// BSB Sphere: listening, sound, people & places, quotations, reading plans, constellations, settings.
import { initPlans } from './plans.js';
import { yearPlans } from './yearplans.js';
import { readyPlans } from './readyplans.js';
import { initBackup } from './backup.js';
import { initKeep } from './keep.js';
import { initVoices } from './voices.js';
import { initFeel, says } from './feel.js';
import { initSound } from './sound.js';
import { initWelcome, isNew } from './welcome.js';
import { choices, schemeOf } from './colors.js';
const $ = s => document.querySelector(s);

export async function init(App) {
const { N, T, vb, vc, vv, chOf, CH, BOOKS, GROUPS, groupOf, bookCh, bookFirst, bookN, ref, refR, chRef, esc, clip, bColor, verseIdx, QUOTES, CHRON, toast } = App;
const undelta = d => { let p = 0; return d.map(x => (p += x)); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };   // whole days, the same in every time zone
const dayKey = n => new Date(n * 864e5).toISOString().slice(0, 10);

// =============== storage: this browser, plus the viewer's private account space when available ===============
const KEY = 'bsb-sphere-v2', UNKEPT = 'Not saved: this device is full, or your browser is set to keep nothing. Save a backup before you close it.';
const fresh = !App.solo && isNew();                         // never been here: the short welcome is for them
let S = { read: [], days: [], plan: null, cons: [], notes: {}, prefs: {}, rc: {}, t: 0 };
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) S = { ...S, ...j }; } catch (e) {}
let remote = null, saving = false, dirty = false, saveT = null, where = 'browser';
const readSet = new Set(S.read);
App.readSet = readSet;
const refreshSaved = () => App.setSaved(S.cons.flatMap(c => c.v));
// Another window may have saved since this one looked, or this one slept a while. What was saved last is taken up first, so
// neither writes over the other. A note being typed here stays, and a window of version 1 can't take the plans away.
let typing = null, unkept = false;                             // unkept: the device is full, or the browser is set to keep nothing
function take() {
  let j = null; try { j = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (App.solo || !j || !(j.t > S.t)) return false;
  if (typing != null) { j.notes ||= {}; if (S.notes[typing]) j.notes[typing] = S.notes[typing]; else delete j.notes[typing]; }
  Object.assign(S, j, { plans: Array.isArray(j.plans) ? j.plans : S.plans }); readSet.clear(); for (const c of S.read) readSet.add(c);
  applyPrefs(); refreshSaved(); refreshRead(); App.page.redraw(true); if (typing == null) rerenderCard(); return true;
}
let day = today();
function back() {                                             // this window is put away or looked at again, or another one saved
  if (document.hidden && typing != null) save();
  const turned = day !== today(); if (turned) { day = today(); plans.dawn(); refreshRead(); }
  if ((take() || turned) && /^(?:mine|settings|books)$/.test(App.sideName)) App.renderSide({ keepScroll: true });
}
document.addEventListener('visibilitychange', back); addEventListener('pageshow', back); addEventListener('storage', e => { if (e.key !== KEY) return; if (!App.solo) back(); else try { App.page.apply({ look: JSON.parse(e.newValue).prefs.look }); } catch (x) {} });
addEventListener('pagehide', () => { if (typing != null) save(); });
function save() {
  typing = null; S.read = [...readSet]; S.t = Date.now(); refreshSaved();
  try { localStorage.setItem(KEY, JSON.stringify(S)); unkept = false; } catch (e) { if (!unkept) setTimeout(toast, 2500, 'Your browser couldn’t save that. Before you close it, save a backup: My path, then Backup.', 9000); unkept = true; }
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
      if ((R.t || 0) > (S.t || 0)) { S.plans = R.plans || (R.plan ? plans.adopt(R.plan) : S.plans); S.cons = R.cons || S.cons; S.notes = R.notes || S.notes; S.prefs = { ...S.prefs, ...(R.prefs || {}) }; }
    }
    remote = doc; where = 'account'; dirty = true; save(); applyPrefs(); refreshRead(); if (App.sideName === 'mine' || App.sideName === 'settings') App.renderSide({ keepScroll: true });
  } catch (e) { console.warn('account storage unavailable', e); }
})();

// =============== reading progress ===============
function refreshRead() {
  App.setReadChapters(readSet, ci => Math.min(1, 0.2 + 0.2 * (((S.rc || {})[ci] || 1) - 1)));
  const b = $('#rRead');
  if (App.sel >= 0) { const on = isRead(chOf[App.sel]); b.textContent = on ? '✓ Read' : 'Mark read'; b.title = on ? 'Read. Press to take the mark off' : 'Mark this chapter as read'; b.setAttribute('aria-pressed', on); }
  App.plans?.foot();
}
// A plan counts what you read since you started it; plans.js keeps the check marks.
const isRead = ci => plans.isRead(ci);
function markRead(ci, on = true) {
  const name = plans.mark(ci, on);
  save(); refreshRead();
  if (App.sideName === 'mine' || App.sideName === 'books') App.renderSide({ keepScroll: true });
  return name;
}
$('#rRead').onclick = () => { if (App.sel < 0) return; const ci = chOf[App.sel], on = !isRead(ci), name = markRead(ci, on); if (on) chime(76, 0.06); toast(on ? `${name} marked as read` : `${name} is no longer marked as read`); };
App.on('select', () => refreshRead());
const streak = () => { const set = new Set(S.days); let n = 0, d = dayNum(today()); if (!set.has(today())) d--; while (set.has(dayKey(d))) { n++; d--; } return n; };

// =============== reading plans ===============
const range = (a, b) => Array.from({ length: b - a }, (_, k) => a + k);
const NT0 = bookCh[39][0];
const PLANS = {
  year: { n: 'The whole Bible in a year', sub: 'Genesis to Revelation, about 85 verses a day', days: 365, ch: range(0, CH.length) },
  chron: { n: 'Chronological, in a year', sub: 'In the order things most likely happened', days: 365, ch: CHRON.order },
  nt90: { n: 'New Testament in 90 days', sub: 'Matthew to Revelation', days: 90, ch: range(NT0, CH.length) },
  gospels: { n: 'The four Gospels in 30 days', sub: 'Matthew, Mark, Luke and John', days: 30, ch: range(bookCh[39][0], bookCh[42][bookCh[42].length - 1] + 1) },
  psalms: { n: 'Psalms in a month', sub: 'About five psalms a day', days: 30, ch: bookCh[18].slice() }
};
const YEARS = yearPlans(App), several = (n, sub, make) => { let had; return { n, sub, days: 365, get list() { return had ||= make(); } }; };   // worked out when first opened
for (const p of Object.values(PLANS)) {
  const tot = p.ch.reduce((s, ci) => s + CH[ci].n, 0); p.split = []; let acc = 0, d = 0; p.split[0] = [];
  for (const ci of p.ch) { if (acc >= (d + 1) * tot / p.days && d < p.days - 1) { d++; p.split[d] = []; } p.split[d].push(ci); acc += CH[ci].n; }
  while (p.split.length < p.days) p.split.push([]);
}
const FIRST = { ...PLANS }; for (const k in PLANS) delete PLANS[k];
Object.assign(PLANS, {
  four: several('A bit of everything, in a year', 'Old Testament, New Testament, a psalm and some Proverbs each day', YEARS.four),
  mcheyne: several('M’Cheyne’s plan, in a year', 'Four chapters a day, from 1842. The New Testament and Psalms twice', YEARS.mcheyne)
}, FIRST, readyPlans(App));
const uid = () => Math.random().toString(36).slice(2, 9);
const plans = App.plans = initPlans(App, { S, PLANS, readSet, save, refresh: refreshRead, today, dayNum, dayKey, uid, chime: (...a) => chime(...a), listen: i => startListen(i) });
refreshRead();

// =============== constellations and notes ===============
let saveOpen = false, noteOpen = false;
App.cardActions = i => { const n = S.cons.filter(c => c.v.includes(i)).length; return `<button class="chip${n ? ' on' : ''}" data-act="save" aria-expanded="${saveOpen}">${n ? '★ Saved' : '☆ Save'}</button><button class="chip${S.notes[i] ? ' on' : ''}" data-act="note">✎ Note</button>`; };
App.cardExtra = i => {
  let h = '';
  if (saveOpen) h += `<div class="savebox"><div style="font-size:13px;color:var(--mute)">Add ${esc(ref(i))} to a constellation</div><div class="lst">${S.cons.map(c => `<button class="chip${c.v.includes(i) ? ' on' : ''}" data-act="tog" data-c="${c.id}" aria-pressed="${c.v.includes(i)}">${c.v.includes(i) ? '★' : '☆'} ${esc(c.name)}</button>`).join('') || '<span style="font-size:13px;color:var(--faint)">No constellations yet.</span>'}</div><form data-form="newcon"><input name="n" placeholder="New constellation, e.g. Verses for hard days" maxlength="60" aria-label="New constellation name"><button class="chip gold">Create</button></form></div>`;
  if (noteOpen || S.notes[i]) h += `<textarea class="note" data-note="${i}" placeholder="Write a note on this verse…" aria-label="Note on ${esc(ref(i))}">${esc(S.notes[i] || '')}</textarea>`;
  return h;
};
App.hasNote = k => !!S.notes[k];
const rerenderCard = () => { const x = $('#rCardX'); if (x && App.sel >= 0) { x.innerHTML = App.cardExtra(App.sel); const a = document.querySelector('#rTop .acts'); if (a) a.innerHTML = App.cardActions(App.sel) + '<button class="chip" data-act="copy">Copy</button>'; } };
App.on('select', ({ i, prev }) => { if (i !== prev) { saveOpen = false; noteOpen = false; } });
App.on('action', ({ a, el, i }) => {
  if (a === 'save') { saveOpen = !saveOpen; rerenderCard(); if (saveOpen) setTimeout(() => $('#rCardX input')?.focus(), 30); }
  if (a === 'note') { noteOpen = !noteOpen || !!S.notes[i]; rerenderCard(); setTimeout(() => $('#rCardX textarea')?.focus(), 30); }
  if (a === 'tog') { const c = S.cons.find(c => c.id === el.dataset.c); if (!c) return; if (c.v.includes(i)) c.v = c.v.filter(x => x !== i); else { c.v.push(i); chime(81, 0.05); } c.t = Date.now(); save(); rerenderCard(); if (App.focus?.key === 'con:' + c.id) showCon(c, false); }
});
const rBody = $('#stBody');                                   // saving and notes live in the study panel
rBody.addEventListener('submit', e => {
  const f = e.target.closest('[data-form=newcon]'); if (!f) return; e.preventDefault();
  const name = f.n.value.trim(); if (!name) return;
  const c = { id: uid(), name, v: [App.sel], t: Date.now() }; S.cons.push(c); save(); chime(81, 0.05); rerenderCard(); toast(`Started “${name}”`);
});
let noteT;
rBody.addEventListener('input', e => {
  const ta = e.target.closest('[data-note]'); if (!ta) return;
  const k = +ta.dataset.note, v = ta.value.trim();
  if (v) S.notes[k] = ta.value; else delete S.notes[k]; typing = k;
  clearTimeout(noteT); noteT = setTimeout(() => { save(); App.page.redraw(); }, 600);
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
App.on('hash', h => { if (/^plan-/.test(h)) { plans.open(h); return; } const c = parseCode(h); if (!c) return; shared = c; conView = 'shared'; App.openSide('mine', { tab: 'cons' }); showCon(c); });

// =============== people, places, events ===============
let PEOPLE = null, PLACES = null, EVENTS = null; const vPeople = new Map(), vPlaces = new Map();
const vs = n => `${n.toLocaleString()} verse${n === 1 ? '' : 's'}`, there = d => undelta(d).filter(i => T[i]);      // a verse the BSB leaves out isn’t counted
const other = (n, a) => (a || []).filter(x => !` ${n} `.includes(` ${x} `));      // Philip the Evangelist is not “also Philip”
const metaReady = Promise.all([App.load('people.json'), App.load('places.json'), App.load('events.json')]).then(([p, l, e]) => {
  PEOPLE = p.map(r => ({ n: r[0], g: r[1], by: r[2], dy: r[3], d: r[4], v: there(r[5]), fa: r[6], mo: r[7], ch: r[8], sib: r[9], pa: r[10], ev: r[11], aka: other(r[0], r[12]) }));
  PLACES = l.map(r => ({ n: r[0], lat: r[1], lon: r[2], ty: r[3], d: r[4], v: there(r[5]), aka: other(r[0], r[6]) }));
  EVENTS = e.map(r => ({ t: r[0], y: r[1], v: r[2], pp: r[3], pl: r[4] }));
  PEOPLE.forEach((p, k) => { if (p.n === 'God' || p.v.length > 3000) return; for (const i of p.v) (vPeople.get(i) || vPeople.set(i, []).get(i)).push(k); });
  PLACES.forEach((p, k) => { for (const i of p.v) (vPlaces.get(i) || vPlaces.set(i, []).get(i)).push(k); });
  for (const p of [...PEOPLE, ...PLACES]) { p.lc = p.n.toLowerCase(); p.old = p.n === 'God' || p.n === 'Jesus Christ' ? [] : p.aka.map(a => a.toLowerCase()); }      // other names find them too: Ahasuerus finds Xerxes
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
  if (/^c-[a-z0-9-]*--[a-z0-9-]+$/.test(ql)) { const c = parseCode(ql); if (c) h += `<button class="ri go" data-con="1"><span>Shared constellation · ${vs(c.v.length)}</span>${esc(c.name)}</button>`; pendingCode = c; }
  if (!PEOPLE || ql.length < 2 || /\d/.test(ql)) return h;
  const top = (list, n) => list.map((p, k) => [p, k, p.lc.startsWith(ql) ? '' : p.aka[p.old.findIndex(a => a.startsWith(ql))]]).filter(x => x[2] != null).sort((a, b) => !!a[2] - !!b[2] || b[0].v.length - a[0].v.length).slice(0, n);
  const pm = top(PEOPLE, 3), lm = top(PLACES, 2), also = a => a ? ` · also called ${esc(a)}` : '';
  h += pm.map(([p, k, a]) => `<button class="ri go" data-person="${k}"><span>Person · ${vs(p.v.length)}${also(a)}</span>${esc(p.n)}</button>`).join('');
  h += lm.map(([p, k, a]) => `<button class="ri go" data-place="${k}"><span>Place${p.ty ? ' · ' + esc(p.ty.toLowerCase()) : ''} · ${vs(p.v.length)}${also(a)}</span>⌖ ${esc(p.n)}</button>`).join('');
  return h;
};
let pendingCode = null;
$('#results').addEventListener('click', e => { if (e.target.closest('[data-con]') && pendingCode) { shared = pendingCode; conView = 'shared'; App.openSide('mine', { tab: 'cons' }); showCon(shared); } }, true);

let person = -1, place = -1, pFilter = '', lFilter = '';
App.on('openPerson', async k => { await metaReady; person = k; App.openSide('explore', { tab: 'people' }); lightPerson(k); });
App.on('openPlace', async k => { await metaReady; place = k; App.openSide('explore', { tab: 'places' }); lightPlace(k); });
function lightPerson(k) {
  const p = PEOPLE[k];
  App.setFocus({ key: 'person', set: p.v, path: p.v.length <= 1500 ? p.v : null, label: `<b>${esc(p.n)}</b> · ${vs(p.v.length)}${p.v.length > 1 && p.v.length <= 1500 ? ', joined in reading order' : ''}` });
}
function lightPlace(k) { const p = PLACES[k]; App.setFocus({ key: 'place', set: p.v, label: `⌖ <b>${esc(p.n)}</b> · ${vs(p.v.length)}` }); }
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
  const light = App.lightLook(), own = /green|amber/.test(document.body.dataset.look) && getComputedStyle(document.body), tone = own && own.getPropertyValue('--ga'), dot = own && own.getPropertyValue('--gold').trim();
  x.fillStyle = tone ? `rgba(${tone},.3)` : light ? 'rgba(138,75,8,.3)' : 'rgba(247,193,134,.3)';
  for (const p of PLACES) if (p.lat != null) { const px = X(p.lon), py = Y(p.lat); if (px > -2 && px < r.width + 2 && py > -2 && py < r.height + 2) x.fillRect(px - .7, py - .7, 1.4, 1.4); }
  if (route && pts.length > 1) { x.strokeStyle = tone ? `rgba(${tone},.55)` : light ? 'rgba(138,75,8,.6)' : 'rgba(245,158,38,.55)'; x.lineWidth = 1.2; x.setLineDash([3, 4]); x.beginPath(); pts.forEach((p, n) => n ? x.lineTo(X(p.lon), Y(p.lat)) : x.moveTo(X(p.lon), Y(p.lat))); x.stroke(); x.setLineDash([]); }
  x.font = '500 12px Inter, system-ui, sans-serif'; const boxes = [];
  pts.forEach((p, n) => {
    const px = X(p.lon), py = Y(p.lat);
    x.fillStyle = dot || (light ? '#a35a0c' : '#f59e26'); x.shadowColor = dot || '#f59e26'; x.shadowBlur = light ? 0 : 10; x.beginPath(); x.arc(px, py, n === 0 && !route ? 4.5 : 3.2, 0, 7); x.fill(); x.shadowBlur = 0;
    const w = x.measureText(p.n).width, lx = px + 6 + w > r.width ? px - 6 - w : px + 6, ly = py + 4;
    if (boxes.some(b => lx < b[0] + b[2] && lx + w > b[0] && ly - 11 < b[1] + 13 && ly + 2 > b[1])) return;
    boxes.push([lx, ly - 11, w, 13]); x.fillStyle = own ? own.getPropertyValue('--ink').trim() : light ? '#2c2117' : '#efe8d6'; x.fillText(p.n, lx, ly);
  });
}
const sources = p => `<p class="credit">People, family links, events and places: ${App.credit.theographic}, spellings changed to the BSB’s.${p.d ? ' The description is from Easton’s Bible Dictionary (1897), an old book that quotes the King James Bible and spells names its way.' : ''}</p>`;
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
          html: `<div class="prof"><div class="lm">${[p.g, vs(p.v.length)].filter(Boolean).map(esc).join(' · ')}${p.aka.length ? ` · also ${esc(p.aka.join(', '))}` : ''}</div>
            ${p.d ? `<p>${esc(p.d)}</p>` : ''}
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0"><button class="chip gold" data-act="story">Fly through their story</button><button class="chip${App.focus?.key === 'person' ? ' on' : ''}" data-act="light">${App.focus?.key === 'person' ? 'Put the lights out' : 'Light their verses'}</button></div>
            ${relChips('Father', p.fa)}${relChips('Mother', p.mo)}${relChips('Married to', p.pa)}${relChips('Brothers and sisters', p.sib)}${relChips('Children', p.ch)}
            ${evs.length ? `<div class="sec"><span><b>Timeline</b> · ${evs.length} event${evs.length === 1 ? '' : 's'}</span></div><ul class="tl">${evs.map(e => `<li><button data-i="${e.v}">${esc(e.t)}</button></li>`).join('')}</ul>` : ''}
            ${hasMap ? `<div class="sec"><span><b>Places in their story</b> · in order of first mention</span></div><div class="map"><canvas id="pmap"></canvas><span>Each faint dot is a place named in the Bible</span></div>` : ''}
            <div class="sec"><span><b>First mentions</b></span></div>${p.v.slice(0, 12).map(i => `<button class="xr" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${esc(clip(T[i], 110))}</button>`).join('')}
            ${sources(p)}</div>`,
          after: () => { if (hasMap) drawMap($('#pmap'), personPlaces(p), true); } };
      }
      const list = (pFilter ? PEOPLE.map((p, k) => [p, k]).filter(([p]) => p.lc.includes(pFilter) || p.old.some(a => a.includes(pFilter))) : PEOPLE.map((p, k) => [p, k])).sort((a, b) => b[0].v.length - a[0].v.length).slice(0, 80);
      return { grp: 'Explore', title: 'People', tabs, html: `<input class="fin" id="pf" placeholder="Find a person, e.g. Ruth" value="${esc(pFilter)}" aria-label="Find a person">${list.map(([p, k]) => `<button class="li" data-p="${k}"><span>${esc(p.n)}<span class="sub">${esc(p.d ? clip(p.d.replace(/^[^a-z]*(the |a |an )?/i, m => m), 60) : '')}</span></span><small>${p.v.length.toLocaleString()}</small></button>`).join('') || '<div class="empty">No one by that name.</div>'}`, after: b => { if (o.focusInput) { const i = b.querySelector('#pf'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } };
    }
    if (tab === 'places') {
      if (place >= 0) {
        const p = PLACES[place], near = p.lat != null ? PLACES.map((q, k) => [k, q.lat != null ? Math.hypot(q.lat - p.lat, (q.lon - p.lon) * Math.cos(p.lat * Math.PI / 180)) : 99]).filter(([k, d]) => k !== place && d < 0.6).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([k]) => k) : [];
        const ppl = new Map(); for (const i of p.v) for (const k of vPeople.get(i) || []) ppl.set(k, (ppl.get(k) || 0) + 1);
        const top = [...ppl].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k]) => k);
        return { grp: 'Place', title: p.n, tabs, back: () => { place = -1; App.clearFocus('place'); App.renderSide(); },
          html: `<div class="prof"><div class="lm">${[p.ty, p.lat != null ? `${p.lat.toFixed(2)}°N, ${p.lon.toFixed(2)}°E` : 'location uncertain', vs(p.v.length)].filter(Boolean).map(esc).join(' · ')}${p.aka.length ? ` · also ${esc(p.aka.join(', '))}` : ''}</div>
            ${p.lat != null ? `<div class="map"><canvas id="lmap"></canvas><span>Gold: ${esc(p.n)}${near.length ? ' and places nearby' : ''}</span></div>` : ''}
            ${p.d ? `<p>${esc(p.d)}</p>` : ''}
            ${top.length ? `<div class="rel"><div class="k">People found here</div>${top.map(k => `<button class="tag" data-p="${k}">${esc(PEOPLE[k].n)}</button>`).join('')}</div>` : ''}
            ${near.length ? `<div class="rel"><div class="k">Nearby</div>${near.map(k => `<button class="tag" data-l="${k}">⌖ ${esc(PLACES[k].n)}</button>`).join('')}</div>` : ''}
            <div class="sec"><span><b>Mentions</b></span></div>${p.v.slice(0, 14).map(i => `<button class="xr" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${esc(clip(T[i], 110))}</button>`).join('')}
            ${sources(p)}
            ${p.lat != null ? `<p class="credit"><a href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=9/${p.lat}/${p.lon}" target="_blank" rel="noopener">Open in OpenStreetMap</a></p>` : ''}</div>`,
          after: () => { if (p.lat != null) drawMap($('#lmap'), [place, ...near], false); } };
      }
      const list = (lFilter ? PLACES.map((p, k) => [p, k]).filter(([p]) => p.lc.includes(lFilter) || p.old.some(a => a.includes(lFilter))) : PLACES.map((p, k) => [p, k])).sort((a, b) => b[0].v.length - a[0].v.length).slice(0, 80);
      return { grp: 'Explore', title: 'Places', tabs, html: `<input class="fin" id="lf" placeholder="Find a place, e.g. Bethlehem" value="${esc(lFilter)}" aria-label="Find a place"><div class="map"><canvas id="amap"></canvas><span>${PLACES.filter(p => p.lat != null).length.toLocaleString()} places with a known location</span></div>${list.map(([p, k]) => `<button class="li" data-l="${k}"><span>⌖ ${esc(p.n)}<span class="sub">${esc(p.ty || '')}</span></span><small>${p.v.length.toLocaleString()}</small></button>`).join('') || '<div class="empty">No place by that name.</div>'}`,
        after: b => { drawMap($('#amap'), list.slice(0, 12).map(([, k]) => k), false); if (o.focusInput) { const i = b.querySelector('#lf'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } };
    }
    // quotations
    const by = new Map(); for (const [nt, ot] of QUOTES) { const b = vb[ot]; by.set(b, (by.get(b) || 0) + 1); }
    const topB = [...by].sort((a, b) => b[1] - a[1]).slice(0, 8), mx = topB[0][1];
    const on = App.focus?.key === 'quotes';
    const groups = new Map(); for (const q of QUOTES) { const b = vb[q[0]]; (groups.get(b) || groups.set(b, []).get(b)).push(q); }
    return { grp: 'Explore', title: 'The Old in the New', tabs,
      html: `<p class="empty" style="margin-top:6px">${new Set(QUOTES.map(q => q[0])).size} New Testament verses share their wording with ${QUOTES.length} Old Testament passages they cross-reference: direct quotations and close echoes, found by matching the BSB’s own words. A match in words isn’t always a quotation.</p>
        <button class="chip${on ? ' on' : ''}" data-act="quotes">${on ? 'Hide the amber arcs' : 'Show them all as amber arcs'}</button>
        <div class="sec"><span><b>Books most often matched</b></span></div>
        ${topB.map(([b, n]) => `<div style="display:grid;grid-template-columns:110px 1fr 34px;gap:8px;align-items:center;font-size:13.5px;margin:6px 0"><span>${esc(BOOKS[b])}</span><span class="bar" style="margin:0"><i style="width:${n / mx * 100}%;background:${bColor(b)};box-shadow:none"></i></span><small style="text-align:right;color:var(--mute)">${n}</small></div>`).join('')}
        ${[...groups].map(([b, qs]) => `<div class="sec"><span><b>${esc(BOOKS[b])}</b> · ${qs.length}</span></div>${qs.map(([nt, ot, sp]) => `<button class="xr" data-i="${nt}"><span class="rf" style="color:${bColor(vb[nt])}">${esc(ref(nt))}</span><span class="rf" style="color:${bColor(vb[ot])}">← ${esc(refR(ot, sp))}</span>${esc(clip(T[nt], 90))}</button>`).join('')}`).join('')}` };
  },
  click(e) {
    const t = e.target;
    const pp = t.closest('[data-p]'), ll = t.closest('[data-l]'), vi = t.closest('[data-i]'), act = t.closest('[data-act]');
    if (pp) { person = +pp.dataset.p; App.renderSide({ tab: 'people' }); lightPerson(person); App.openSide('explore', { tab: 'people' }); return; }
    if (ll) { place = +ll.dataset.l; lightPlace(place); App.openSide('explore', { tab: 'places' }); return; }
    if (act) {
      const a = act.dataset.act;
      if (a === 'story') { const p = PEOPLE[person]; App.startJourney(storyVerses(p.v), p.n); }
      if (a === 'light') { if (App.focus?.key === 'person') App.clearFocus('person'); else lightPerson(person); }
      if (a === 'quotes') {
        if (App.focus?.key === 'quotes') App.clearFocus('quotes');
        else { const set = [...new Set(QUOTES.flatMap(q => [q[0], q[1]]))]; App.setFocus({ key: 'quotes', set, arcs: QUOTES.map(q => [q[0], q[1]]), label: `<b>Old in the New</b> · ${QUOTES.length} quotations and echoes`, fly: false }); App.flyTo(App.cam.lon, App.cam.lat, Math.max(App.cam.dist, 3)); }
        return;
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

// the light buttons in an open panel follow the lights, whichever way they were changed
App.on('focusChanged', ({ key, was }) => {
  const own = x => App.sideName === 'explore' ? x === 'person' || x === 'quotes' : App.sideName === 'mine' && /^con:/.test(x || '');
  if ((own(key) || own(was)) && !$('#sBody').contains(document.activeElement?.closest?.('input,textarea') || null)) App.renderSide({ keepScroll: true });
});

// =============== My path panel: plan + constellations ===============
App.SIDES.mine = {
  render(o, tab = 'plan') {
    const tabs = [['plan', 'Reading plan'], ['cons', 'Constellations']];
    const syncNote = `<p class="credit">${where === 'account' ? 'Saved privately to your account, so it follows you to other devices.' : unkept ? UNKEPT : 'Saved in this browser.'}</p>`;
    if (tab === 'plan') {
      const tot = readSet.size;
      const h = `<div class="sec" style="margin-top:12px"><span><b>Your sphere</b></span><span>${streak() ? `${streak()}-day streak` : ''}</span></div>
        <div style="display:flex;align-items:baseline;gap:10px"><span class="big">${(tot / CH.length * 100).toFixed(tot && tot < 12 ? 1 : 0)}%</span><span style="color:var(--mute);font-size:14px">lit · ${tot.toLocaleString()} of ${CH.length.toLocaleString()} chapters read</span></div>
        <div class="bar"><i style="width:${tot / CH.length * 100}%"></i></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="chip${App.light ? ' on' : ''}" data-act="light" aria-pressed="${!!App.light}">${App.light ? 'Showing only what you’ve read' : 'Light up what I’ve read'}</button><button class="chip${App.heat ? ' on' : ''}" data-act="heat" aria-pressed="${!!App.heat}">${App.heat ? 'Heat map on' : 'Reading heat map'}</button></div>`;
      return plans.render(h, backup.offer() + `<button class="chip" data-act="backup" style="margin-top:22px">Backup</button>` + syncNote, tabs);
    }
    // constellations
    const c = conView === 'shared' ? shared : S.cons.find(x => x.id === conView);
    if (c) {
      const isShared = c === shared;
      return { grp: isShared ? 'Shared with you' : 'Constellation', title: c.name, tabs, back: () => { conView = null; conConfirm = false; App.clearFocus(); App.renderSide(); },
        html: `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0">${isShared ? '<button class="chip gold" data-act="keep">Save to my constellations</button>' : ''}<button class="chip${isShared ? '' : ' gold'}" data-act="fly">Fly through</button><button class="chip${App.focus?.key === 'con:' + c.id ? ' on' : ''}" data-act="show">${App.focus?.key === 'con:' + c.id ? 'Put the lights out' : 'Show on sphere'}</button>${isShared ? '' : `<button class="chip" data-act="share">Share</button><button class="chip" data-act="del">${conConfirm === c.id ? 'Tap again to delete' : 'Delete'}</button>`}</div>
          <div id="shareBox"></div>
          ${c.v.length ? c.v.map((i, n) => `<div style="display:flex;align-items:flex-start;gap:2px"><button class="xr" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${n + 1}. ${esc(ref(i))}</span>${esc(clip(T[i], 130))}${S.notes[i] ? `<span class="nt" style="display:block;color:var(--gold);font-size:13px;font-style:italic;margin-top:2px">✎ ${esc(clip(S.notes[i], 120))}</span>` : ''}</button>${isShared ? '' : `<button class="ib" data-rm="${n}" aria-label="Remove ${esc(ref(i))}">×</button>`}</div>`).join('') : '<div class="empty">This constellation is empty. Open a verse and press Save to add it.</div>'}
          <p class="credit">Stars are joined in the order you saved them.</p>` };
    }
    return { grp: 'My path', title: 'Constellations', tabs,
      html: `<p class="empty" style="margin-top:8px">Gather verses into your own constellations. Open any verse, press <b style="color:var(--gold)">☆ Save</b>, and its star joins the shape. Notes you write stay with the verse.</p>
        ${S.cons.map(c => `<button class="li" data-con="${c.id}"><span>★ ${esc(c.name)}</span><small>${c.v.length} verse${c.v.length === 1 ? '' : 's'}</small></button>`).join('')}
        <form data-form="mk" style="display:flex;gap:6px;margin-top:12px"><input class="fin" name="n" style="margin:0" placeholder="New constellation name" maxlength="60" aria-label="New constellation name"><button class="chip gold" style="height:44px">Create</button></form>
        ${Object.keys(S.notes).length ? `<div class="sec"><span><b>Your notes</b> · ${Object.keys(S.notes).length}</span></div>${Object.keys(S.notes).map(Number).sort((a, b) => a - b).map(i => `<button class="xr" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${esc(clip(S.notes[i], 120))}</button>`).join('')}` : ''}${syncNote}` };
  },
  click(e) {
    const t = e.target, act = t.closest('[data-act]');
    if ($('#sTabs [data-tab=plan]')?.getAttribute('aria-selected') === 'true' && plans.click(e)) return;
    const con = t.closest('[data-con]'), rm = t.closest('[data-rm]'), vi = t.closest('[data-i]');
    if (con) { conView = con.dataset.con; conConfirm = false; App.renderSide(); const c = S.cons.find(x => x.id === conView); if (c) showCon(c); return; }
    if (rm) { const c = S.cons.find(x => x.id === conView); c.v.splice(+rm.dataset.rm, 1); c.t = Date.now(); save(); showCon(c, false); App.renderSide({ keepScroll: true }); return; }
    if (act) {
      if (act.dataset.act === 'backup') { backup.open(); return; }
      if (act.dataset.act === 'nobackup') { backup.dismiss(); return; }
      if (act.dataset.act === 'home') { kept.open(); return; }
      const a = act.dataset.act, c = conView === 'shared' ? shared : S.cons.find(x => x.id === conView);
      if (a === 'light') { setPref('light', !App.light); App.renderSide({ keepScroll: true }); }
      if (a === 'heat') { setPref('heat', !App.heat); App.renderSide({ keepScroll: true }); }
      if (!c) return;
      if (a === 'fly') App.startJourney(c.v, c.name);
      if (a === 'show') { if (App.focus?.key === 'con:' + c.id) App.clearFocus(); else showCon(c); }
      if (a === 'keep') { const k = { ...c, id: uid(), v: c.v.slice(), t: Date.now() }; S.cons.push(k); save(); shared = null; conView = k.id; App.renderSide(); toast(`Saved “${k.name}”`); }
      if (a === 'del') { if (conConfirm === c.id) { S.cons = S.cons.filter(x => x !== c); conView = null; conConfirm = false; save(); App.clearFocus(); } else conConfirm = c.id; App.renderSide({ keepScroll: true }); }
      if (a === 'share') {
        const code = conCode(c);
        try { history.replaceState({ own: 1 }, '', '#' + code); } catch (err) {}
        $('#shareBox').innerHTML = `<div class="today" style="margin:0 0 12px"><div style="color:var(--gold);font-weight:600;font-size:13px;margin-bottom:4px">Ready to share</div><p style="margin:0 0 8px;font-size:14px;color:var(--soft,#ddd6c2)">This constellation is now in the page’s address, so the page’s own Share link carries it. You can also send this code; anyone can paste it into the search box.</p><code style="display:block;font-size:12.5px;color:var(--mute);margin-bottom:8px">${esc(code)}</code><button class="chip" data-act="copycode">Copy code</button></div>`;
      }
      if (a === 'copycode') { navigator.clipboard.writeText(conCode(c)).then(() => toast('Code copied'), () => toast('Your browser didn’t allow the copy. Press and hold the code to copy it.', 5000)); }
      return;
    }
    if (vi) { App.emit('userSelect'); App.select(+vi.dataset.i); }
  },
  input(e) { plans.input(e); },
  change(e) { plans.change(e); },
  submit(e) {
    if (plans.submit(e)) return;
    const f = e.target.closest('[data-form=mk]'); if (!f) return;
    const name = f.n.value.trim(); if (!name) return;
    const c = { id: uid(), name, v: App.sel >= 0 ? [App.sel] : [], t: Date.now() }; S.cons.push(c); save(); conView = c.id; App.renderSide(); if (c.v.length) showCon(c);
  }
};

// =============== listening ===============
const player = $('#player');
const aud = new Audio(); aud.preload = 'auto';
let L = null; // { i, paused }
App.speaking = false;
// Whoever has fallen asleep isn't reading along: after an hour without a touch, the chapters that go by are no longer marked as read.
// A tap, a key, the mouse's wheel and the lock screen's own buttons all count as a touch. Listening itself goes on.
const AWAKE = 60 * 60000; let touchedAt = Date.now(); const touched = () => { touchedAt = Date.now(); };
for (const n of ['pointerdown', 'touchstart', 'keydown', 'wheel']) addEventListener(n, touched, { capture: true, passive: true });
function startListen(from, opt = {}) {
  stopListen(true);
  App.stopJourney();
  touched(); L = { paused: false, i: from, pick: -1, fresh: false, name: '' };
  player.classList.add('on'); $('#bListen').classList.add('hot'); $('#rListen').classList.add('hot'); shown();
  V.start(from, { rate: +$('#plRate').value, t: opt.t, k: opt.k || V.reader() });
}
// no signal, and nothing is heard: what is kept on this device, and where to keep more
function unsaved(ci, k) {
  if (window.BS_FILE) return 'Listening needs the internet, or the recordings beside this copy. See Settings.';
  const who = V.READERS[k].n, what = chRef(ci), h = kept.has(k), here = x => !V.away(ci, x), o = Object.keys(V.READERS).find(here);
  if (here(k)) return `${what} is saved on this device, but it hasn’t opened. Try again, or close the site and open it once more.`;
  if (o) return `${who}’s ${what} isn’t saved on this device, but ${V.READERS[o].n}’s is. Tap the reader’s name here to change who reads.`;
  return (h.w === 'nt' && h.whole ? `Only ${who}’s New Testament is saved on this device, so ${what} needs a signal.` : h.w ? `${who} is only partly saved on this device, and ${what} isn’t here yet. It needs a signal.`
    : `${what} isn’t saved on this device, so it needs a signal.`) + ' When you have one, tap the reader’s name here, then Save recordings.';
}
// the human readers
const V = App.voices = initVoices(App, { S, aud, line: 'BroadcastChannel' in window ? new BroadcastChannel('bible-sphere-voice') : null, on: {
  play: () => goOn(),
  chapter(ci, was) { if (!L) return; App.emit('hearing', ci); const v = V.now.asked || V.now.verse || 1; L.i = CH[ci].s + v - 1; L.name = v > 1 ? ref(L.i) : chRef(ci); shown(); if (App.sideName === 'listen') App.renderSide({ keepScroll: true }); if (was != null && App.sel >= 0 && chOf[App.sel] === was) App.select(CH[ci].s, { quiet: true, card: document.body.classList.contains('card'), open: document.body.classList.contains('reading') }); },
  near() { shown(); },
  verse(i) { if (!L) return; L.i = i; L.name = ref(i); if (L.pick === i) L.pick = -1; shown(); App.page.speak(i); if (App.sel >= 0 && chOf[App.sel] === chOf[i]) App.select(i, { quiet: true, card: document.body.classList.contains('card'), open: document.body.classList.contains('reading') }); },
  touch: touched,
  done(ci) { if (Date.now() - touchedAt < AWAKE) markRead(ci, true); },
  pause(p) { if (L) { L.paused = p; if (!p) L.fresh = false; shown(); } },
  // nothing has been heard: it says why, as far as that can be known, with one tap to try again
  quiet(w) {
    const n = $('#plNote'); n.hidden = !w; if (!w || !V.now) return; const who = V.READERS[V.now.k].n, m = navigator.onLine === false && w !== 'taken' ? unsaved(V.now.ci, V.now.k)
      : { taken: 'No sound yet. Something else on this device may be holding it, like a call. End that first, then try again.', still: `No sound yet. ${who}’s recording opened, but hasn’t started.`, shut: `No sound yet. ${who}’s recording hasn’t opened.`, none: `${who}’s recording can’t be reached right now.` }[w];
    if ($('#plSay').textContent !== m) $('#plSay').textContent = m;
  },
  other() { toast('Paused here: the reading goes on in another window'); },
  slept() { toast('Sleep timer: your place is saved'); if (App.sideName === 'listen') App.renderSide({ keepScroll: true }); },
  stop() { stopListen(); },
  fail(why) {
    if (!L) return;
    if (why === 'tap') { toast('Tap Listen again to start'); stopListen(); return; }
    if (why === 'wait') toast('The signal dropped. It goes on by itself when it’s back.');
  }
} });
// the verse asked for has no sure start in this recording, and hasn't been reached yet
const early = () => { const n = V.now; return !!n?.near && L && chOf[L.i] === n.ci && (L.i - CH[n.ci].s + 1 < n.asked || n.last < n.asked); };
function shown() {
  if (!L) return; const p = $('#plPause'), n = V.now, pk = $('#plPick');
  // a verse chosen in another chapter: while something plays it gets a button of its own, and after a pause it is what plays next
  pk.hidden = L.pick < 0 || L.paused; if (L.pick >= 0) pk.textContent = 'Play ' + ref(L.pick).replace('Psalms', 'Psalm');
  $('#plRef').textContent = L.pick >= 0 && L.paused ? ref(L.pick) : L.name; if (n) $('#plSub').textContent = V.READERS[n.k].n + (early() ? `, before verse ${n.asked}` : '');
  p.innerHTML = L.paused ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg>' : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
  p.setAttribute('aria-label', L.paused ? 'Resume' : 'Pause'); if (n) $('#plWho').setAttribute('aria-label', `${L.pick >= 0 && L.paused ? ref(L.pick) : chRef(n.ci)}, read by ${V.READERS[n.k].n}. Voice and sleep timer`);
}
function stopListen(silent) {
  const was = V.now?.ci; if (V.on) V.close(); L = null; App.speaking = false;
  player.classList.remove('on'); $('#bListen').classList.remove('hot'); $('#rListen').classList.remove('hot');
  if (!silent && App.sideName === 'listen') App.renderSide({ keepScroll: true });
  App.page.speak(-1);
  // the verse that's lit on the page is always the one Listen starts on: here, where the reading stopped
  if (!silent && App.page.picked >= 0 && App.page.picked !== App.sel && chOf[App.page.picked] === was && chOf[App.sel] === was && document.body.classList.contains('reading')) App.page.mark(App.sel);
}
App.on('stopListen', () => stopListen());
// A verse somebody chooses while the player is on. In the chapter being read it goes there at once; one in another chapter waits
// for a press on Play. What the reading itself turns to (quiet) is never taken for a choice.
let tapped = false; const chosen = () => App.page.picked === App.sel || document.body.classList.contains('card');
App.on('userSelect', () => { tapped = true; if (L && App.sel < 0) { L.pick = -1; shown(); } }); App.on('select', e => {
  if (L && e.quiet) return;
  if (tapped && L) {
    L.pick = -1;
    if (chOf[App.sel] === V.now?.ci) { if (V.to(App.sel)) { L.i = App.sel; L.name = ref(L.i); L.fresh = L.paused; } } else { V.near(App.sel); if (chosen()) L.pick = App.sel; }
    shown();
  } else if (App.sel >= 0) V.near(App.sel);
  tapped = false;
});
// going on after a pause: from a verse chosen in another chapter meanwhile, or else from where it stopped
const goOn = () => { if (L?.pick >= 0) { startListen(L.pick); return true; } };
App.on('journey', on => { if (on && L) stopListen(); });
$('#plAgain').onclick = () => { if (L) V.afresh(); };
$('#plStop').onclick = () => stopListen(); $('#plPick').onclick = () => goOn();
$('#plPause').onclick = () => { if (L) L.paused ? goOn() || V.resume() : V.pause(); };
$('#plRate').onchange = () => { V.rate(+$('#plRate').value); };
// Listen: the chapter that's open, or where you left off
const carryOn = () => { const p = V.place(); if (p) startListen(CH[p.ci].s, { k: p.k, t: p.t }); };
// it starts on the verse someone is looking at: on the page that can be one they scrolled to
const facing = () => { const i = App.page.looking(); return i >= 0 ? i : App.sel; };
// while the player is on, Listen stops it, unless a verse has been chosen since: then that is what's wanted
const listenToggle = () => { if (L) { if (goOn()) return; if (L.paused && L.fresh) V.resume(); else stopListen(); return; } if (App.sel < 0 && V.place()) { carryOn(); return; } startListen(App.sel >= 0 ? facing() : verseIdx(0, 1, 1)); };
$('#plBack').onclick = () => V.step(-1); $('#plNext').onclick = () => V.step(1); $('#plWho').onclick = () => App.openSide('listen');
// a private podcast for each reader, listen/<reader>.xml, for whole nights: an app made for it keeps going with the screen off
const feedAt = k => new URL(`listen/${k}.xml`, window.BS_FILE?.home || document.baseURI).href;
App.SIDES.listen = {
  render() {
    const r = V.reader(), p = V.place(), min = p ? `${Math.floor(p.t / 60)}:${String(Math.floor(p.t % 60)).padStart(2, '0')}` : '';
    return { grp: 'Listening', title: 'Voice and sleep timer', html: `
      ${!L && App.sel >= 0 ? `<button class="chip gold" data-v="here" style="margin:8px 6px 4px 0">Start at ${esc(ref(facing()))}</button>` : ''}${p && !L ? `<button class="chip${App.sel >= 0 ? '' : ' gold'}" data-v="carry" style="margin:8px 0 4px">Carry on: ${esc(chRef(p.ci))}, ${min}</button>` : ''}
      <div class="sec"><span><b>Who reads</b></span></div>
      ${Object.entries(V.READERS).map(([k, x]) => `<button class="li${r === k ? ' on' : ''}" data-v="who" data-k="${k}" aria-pressed="${r === k}"><span>${x.n}<span class="sub">${V.timed(k) ? 'Starts on the verse you choose' : 'Starts from verse 1 for now'}</span></span><small>${r === k ? '✓' : ''}</small></button>`).join('')}
      ${(t => t && `<div class="sec"><span><b>With no signal</b></span></div><p class="credit" style="margin:2px 0 10px">${t}</p><button class="chip" data-v="save">Save recordings on this device</button>`)(kept.sayAll())}
      <div class="sec"><span><b>Sleep timer</b></span></div><div class="opt"><span>Stop reading<small>Your place is saved when it stops</small></span><select id="vNap" aria-label="Sleep timer">${V.SLEEP.map(([k, n]) => `<option value="${k}"${V.sleep === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="opt"><span>Speed</span><select id="vRate" aria-label="Speed">${[...$('#plRate').options].map(o => `<option value="${o.value}"${o.value === $('#plRate').value ? ' selected' : ''}>${o.textContent}</option>`).join('')}</select></div>
      ${sw('cont', S.prefs.cont !== false, 'Keep going', 'On through every chapter until you stop it, all night if you like')}
      <p class="credit" style="margin:4px 0 0">A chapter you hear to its end is marked as read. After an hour without a touch that stops, in case you’ve fallen asleep. The reading goes on.</p>
      <div class="sec"><span><b>In a podcast app</b></span></div>
      <p class="credit" style="margin:2px 0 10px">Another way to listen with the screen off. This gives your podcast app the whole Bible, read by ${V.READERS[r].n}, one chapter after another. It can also save chapters to play with no signal.</p>
      ${/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) ? `<a class="chip gold" href="${feedAt(r).replace(/^https?:/, 'podcast:')}">Open in Podcasts</a> ` : ''}<button class="chip" data-v="feed">Copy its address</button>
      <p class="credit">To add it by hand, copy the address. In Podcasts, open Library, tap the three dots, then Follow a Show by URL, and paste. It isn’t listed in any podcast directory.</p>
      <p class="credit">Bob Souer, Barry Hays and Jordan Gilbert read the Berean Standard Bible. The publisher gave their recordings to the public domain, and they play from its site, openbible.com. They were made before the newest edition, so a few words may differ from the page.</p>` };
  },
  click(e) {
    const b = e.target.closest('[data-v]'), s = e.target.closest('.sw');
    if (b?.dataset.v === 'feed') { const a = feedAt(V.reader()); navigator.clipboard?.writeText ? navigator.clipboard.writeText(a).then(() => toast('Copied. Paste it in your podcast app'), () => prompt('Copy this address', a)) : prompt('Copy this address', a); }
    if (b?.dataset.v === 'save') kept.openSound();
    if (b?.dataset.v === 'here') { startListen(facing()); App.closeSide(); }
    if (b?.dataset.v === 'carry') { carryOn(); App.closeSide(); }
    if (b?.dataset.v === 'who') { const pick = L ? L.pick : -1, was = L && { i: L.paused && pick >= 0 ? pick : early() ? CH[V.now.ci].s + V.now.asked - 1 : L.i }; setPref('reader', b.dataset.k); if (was) { startListen(was.i); if (pick !== was.i) { L.pick = pick; shown(); } } App.renderSide({ keepScroll: true }); }
    if (s) { const on = s.getAttribute('aria-checked') !== 'true'; s.setAttribute('aria-checked', on); setPref(s.dataset.pref, on); }
  },
  change(e) { if (e.target.id === 'vRate') { $('#plRate').value = e.target.value; $('#plRate').onchange(); } if (e.target.id === 'vNap') { V.nap(e.target.value); toast(e.target.value ? `Sleep timer: ${V.SLEEP.find(x => x[0] === e.target.value)[1].toLowerCase()}` : 'Sleep timer off'); } const s = e.target.closest('select[data-pref]'); if (s) setPref(s.dataset.pref, s.value); }
};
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
  if (k === 'taps') { taps.set(); App.renderSide({ keepScroll: true }); tryTone(); }
  if (k === 'haptics' && v) feel.play('verse');               // turned on: feel what it's like
}
function applyPrefs() {
  const p = S.prefs;
  App.view.arcs = p.arcs !== false; App.view.fly = p.fly !== false; App.view.thread = !!p.thread; App.view.labels = p.labels !== false;
  App.setLight(!!p.light); App.setHeat(!!p.heat); App.setHue(p.hue);
  App.page.apply(p);
  if (p.quality && p.quality !== App.quality) App.setQuality(p.quality);
}
const pickHue = id => { setPref('hue', id); App.renderSide({ keepScroll: true }); $('#sBody [data-hue][aria-pressed=true]')?.focus({ preventScroll: true }); };
App.setPref = setPref; applyPrefs();
const lookNow = () => S.prefs.look === 'auto' ? 'auto' : document.body.dataset.look || 'dark';      // dark until someone chooses
App.on('look', () => { const s = $('#sBody [data-pref=look]'); if (s) s.value = lookNow(); if ($('#sBody .map')) App.renderSide({ keepScroll: true }); });
const feel = App.feel = initFeel(App, () => S.prefs.haptics !== false);
const taps = App.sound = initSound(App, () => ({ on: S.prefs.taps !== false, id: S.prefs.tone, vol: S.prefs.tapvol >= 0 && S.prefs.tapvol <= 1 ? S.prefs.tapvol : 0.7 }));
const sw = (k, on, label, sub) => `<div class="opt"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><button class="sw" role="switch" aria-checked="${!!on}" data-pref="${k}" aria-label="${label}"></button></div>`;
// ---------- the sounds of the sphere: ten to choose from, one step at a time or from the list ----------
const toneAt = () => Math.max(0, taps.TONES.findIndex(t => t.id === S.prefs.tone));
const HELD = 'Your device is holding the sound back. Ending a call, or closing another app that plays sound, usually frees it.';
const tones = () => { if (!taps.can) return ''; const on = S.prefs.taps !== false, k = toneAt(), t = taps.TONES[k], n = taps.TONES.length;
  return `${sw('taps', on, 'Sphere sounds', 'Soft presses as you tap and turn. Quiet while a reader is on')}${on ? `<div class="tones" role="group" aria-label="Choose the sound">
      <button class="chip" data-tone="-1" aria-label="The sound before">‹</button><label><span><b>${k + 1}. ${t.name}</b><small>${k + 1} of ${n}${k ? '' : ', the one it starts with'}</small></span><select data-tones aria-label="Choose from all ${n} sounds">${taps.TONES.map((x, j) => `<option value="${j}"${j === k ? ' selected' : ''}>${j + 1}. ${x.name}</option>`).join('')}</select></label><button class="chip" data-tone="1" aria-label="The next sound">›</button></div>
      <p class="tonesay" aria-live="polite">${t.line}</p>
      <div class="opt"><span>How loud</span><input type="range" class="vol" data-tapvol min="0" max="1" step="0.05" value="${S.prefs.tapvol >= 0 && S.prefs.tapvol <= 1 ? S.prefs.tapvol : 0.7}" aria-label="How loud the sphere sounds are"></div>
      <div class="plc"><button class="chip" data-tone="0">Hear it</button>${App.replayOpening ? '<button class="chip" data-act="opening">Play the opening</button>' : ''}</div>
      <p class="credit">A browser lets a page make sound only after your first touch, so the opening may start in silence.${/iPhone|iPad/.test(navigator.userAgent) ? ' With the ringer off, your device keeps these sounds silent.' : ''}</p>` : ''}`; };
async function tryTone() { const id = S.prefs.tone, ok = await taps.demo(), bad = ok ? await taps.held() : true, p = $('#sBody .tonesay'); if (bad && p && S.prefs.tone === id) p.textContent = ok ? HELD : 'This sound couldn’t load. Check your connection, then try again.'; }
function setTone(k) { const n = taps.TONES.length; S.prefs.tone = taps.TONES[(k + n) % n].id; save(); const at = document.activeElement?.dataset?.tone; App.renderSide({ keepScroll: true }); if (at) $(`#sBody [data-tone="${at}"]`)?.focus({ preventScroll: true }); tryTone(); }
// ---------- about: what this is, where everything in it comes from, and thanks ----------
const CONTACT = '';                                           // an address people can write to. While it is empty, the page doesn't mention one
let aboutOn = false;
const out = App.out, kinds = [
  ['The Bible text', () => `The ${out('https://berean.bible', 'Berean Standard Bible')}, with its headings and footnotes, given to the public domain by its publisher. This is release ${esc(App.SOURCE.version)} of ${esc(App.SOURCE.released)}. Every verse was compared with the publisher’s own files on ${esc(App.SOURCE.checked)}.`],
  ['The readers', () => 'Bob Souer, Barry Hays and Jordan Gilbert. Their recordings are public domain too, from openbible.com.'],
  ['Hebrew and Greek', () => `The Berean Bible translation tables, public domain. Word meanings and dictionary: ${App.credit.stepBy}, shortened by us.`],
  ['Cross-references', () => `${App.credit.open}. Quotations of the Old Testament in the New were found by the wording they share.`],
  ['People, events and places', () => `${App.credit.theographic}, spellings changed to the BSB’s, with descriptions from Easton’s Bible Dictionary, 1897. Maps open in OpenStreetMap.`],
  ['Themes', () => 'The New Topical Text Book, 1897, under headings after William Evans, sorted by us.'],
  ['The sounds', () => `Quiet key, Cedar key, Soft key, Deep thock, Laptop keys and Phone keys were made for this site by calculation, with no recordings. Creamy keys and Heavy keys are cut from recordings of real keyboards in ${out('https://github.com/tplai/kbsim', 'kbsim')} by Thomas Lai, under the MIT license below. Simple piano and Felt taps come from a Steinway B and a marimba in ${out('https://github.com/sgossner/VCSL', 'VCSL')} by Versilian Studios, public domain (CC0). The wind is “wind_gust” by joseph.larralde, Freesound 352421, public domain (CC0).</dd><dd><details><summary>MIT license for the keyboard recordings</summary><p>Copyright (c) Thomas Lai</p><p>Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:</p><p>The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.</p><p>THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.</p></details>`],
  ['How it’s made', () => `The sphere is drawn with ${out('https://threejs.org', 'three.js')}, and reading plans in PDF files are opened with ${out('https://mozilla.github.io/pdf.js/', 'PDF.js')}.`]
];
const about = () => ({ grp: 'Settings', title: 'About Bible Sphere', back: () => { App.renderSide(); const b = $('#sBody [data-act=about]'); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' }); }, html: `<div class="about">
      <p>Bible Sphere is a place to read, hear and explore the Bible. Every verse is a dot on one sphere, from Genesis to Revelation, so you can see where a passage stands and what it’s tied to.</p>
      <p>It’s free, with no ads and nothing to sign up for. ${where === 'account' ? 'What you save is kept privately in your account.' : unkept ? UNKEPT : 'What you save stays in this browser.'}</p>
      <div class="sec"><span><b>Sources and thanks</b></span></div>
      <p>This site stands on work that others chose to give away. Our thanks go to all who made it.</p>
      <dl>${kinds.map(([t, f]) => `<dt>${t}</dt><dd>${f()}</dd>`).join('')}</dl>
      <p class="credit">None of them made or endorsed this site. Any mistake in how it’s put together is ours.</p>
      ${CONTACT ? `<div class="sec"><span><b>Write to us</b></span></div><p>Found a mistake, or have a question? <a href="mailto:${CONTACT}">${CONTACT}</a></p>` : ''}</div>` });
App.SIDES.settings = {
  render(o) {
    if (!o.keepScroll) aboutOn = !!o.about;                    // Settings always opens on its own first page
    if (aboutOn) return about();
    const p = S.prefs;
    return { grp: 'Settings', title: 'View & sound', html: `
      <div class="opt"><span>Look<small>For every page, menu and panel</small></span><select data-pref="look" aria-label="Look">${[['cream', 'Cream'], ['white', 'White'], ['dark', 'Dark'], ['green', 'Green on black'], ['amber', 'Amber on black'], ['auto', 'Match my device']].map(([k, n]) => `<option value="${k}"${lookNow() === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="sec"><span><b>The sphere</b></span></div>
      ${choices(schemeOf(p.hue))}
      ${sw('arcs', p.arcs !== false, 'Lines to a verse’s cross-references')}${sw('fly', p.fly !== false, 'Glide to cross-references', 'Off jumps straight to the verse')}${sw('thread', !!p.thread, 'Reading thread', 'The spiral that joins every verse in order')}${sw('labels', p.labels !== false, 'Labels', 'Books, eras, themes, chapters and verses')}${sw('light', !!p.light, 'Light up what I’ve read', 'Everything else dims')}
${sw('heat', !!p.heat, 'Reading heat map', schemeOf(p.hue).c ? 'Chapters glow brighter the more you read them' : 'Chapters warm from ember to bright amber the more you read them')}${sw('votd', p.votd !== false, 'Verse of the day', 'Opens by flying you to a new verse each day')}${sw('haptics', p.haptics !== false, 'Vibration', says())}
      ${App.beside ? `<button class="li" data-act="beside" aria-pressed="${App.beside.open}"><span>${App.beside.open ? 'Close the sphere’s own window' : 'Sphere on a second screen'}<span class="sub">In its own window, turning to the verse you’re reading</span></span><small>${App.beside.open ? '✓' : '›'}</small></button>` : ''}
      <div class="sec"><span><b>Sound</b></span></div>
      ${tones()}${sw('sound', !!p.sound, 'Ambient music', 'Chords shift with the part of the Bible you face')}${sw('chimes', !!p.chimes, 'Star chimes', 'A soft note as you pass over verses')}
      <div class="sec"><span><b>Listening</b></span></div>
      <button class="li" data-act="listen"><span>${V.READERS[V.reader()].n}<span class="sub">Choose a reader, or set a sleep timer</span></span><small>›</small></button>
      <div class="sec"><span><b>Reading</b></span></div>
      <div class="opt"><span>Text size</span><span style="display:flex;gap:4px;align-items:center"><button class="chip" data-fs="-1" aria-label="Smaller text">A−</button><span style="min-width:44px;text-align:center;font-size:14px">${Math.round((p.fs || 1) * 100)}%</span><button class="chip" data-fs="1" aria-label="Larger text">A+</button></span></div>
      <div class="opt"><span>Quality<small>Auto eases off on slower devices</small></span><select data-pref="quality" aria-label="Quality">${['auto', 'high', 'low'].map(q => `<option value="${q}"${(p.quality || 'auto') === q ? ' selected' : ''}>${q[0].toUpperCase() + q.slice(1)}</option>`).join('')}</select></div>
      <div class="kbd"><b style="color:var(--ink)">Keys</b><br><kbd>/</kbd> search · <kbd>←</kbd> <kbd>→</kbd> verses · <kbd>[</kbd> <kbd>]</kbd> chapters · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> canon, time, themes · <kbd>S</kbd> study · <kbd>L</kbd> listen · <kbd>J</kbd> journey · <kbd>B</kbd> books · <kbd>E</kbd> explore · <kbd>M</kbd> my path · <kbd>R</kbd> random · <kbd>0</kbd> reset · <kbd>Esc</kbd> back</div>
      <div class="plc" style="margin-top:14px"><button class="chip" data-act="reset">Reset the view</button>${App.welcome?.can ? '<button class="chip" data-act="welcome">Show the welcome</button>' : ''}<button class="chip" data-act="backup">Backup</button><button class="chip" data-act="home">${kept.name}</button></div>
      <button class="li" data-act="about" style="margin-top:10px"><span>About Bible Sphere<span class="sub">What it is, sources and thanks</span></span><small>›</small></button>
      <p class="credit">${where === 'account' ? 'Your reading, notes, constellations and settings are saved privately to your account.' : unkept ? UNKEPT : 'Your reading, notes, constellations and settings are saved in this browser.'}</p>` };
  },
  click(e) {
    const s = e.target.closest('.sw'), f = e.target.closest('[data-fs]'), a = e.target.closest('[data-act=reset]');
    if (e.target.closest('[data-act=listen]')) App.openSide('listen');
    const tn = e.target.closest('[data-tone]'); if (tn) { if (+tn.dataset.tone) setTone(toneAt() + +tn.dataset.tone); else tryTone(); }
    if (e.target.closest('[data-act=opening]')) { App.closeSide(); App.replayOpening(); }
    if (s) { const k = s.dataset.pref, on = s.getAttribute('aria-checked') !== 'true'; s.setAttribute('aria-checked', on); setPref(k, on); }
    if (f) { setPref('fs', Math.max(0.85, Math.min(2, Math.round(((S.prefs.fs || 1) + f.dataset.fs * 0.1) * 100) / 100))); App.renderSide({ keepScroll: true }); }
    if (e.target.closest('[data-act=welcome]')) { App.closeSide(); App.goHome(); App.welcome.show(); }
    if (a) App.resetView();
    const hue = e.target.closest('[data-hue]'); if (hue) pickHue(hue.dataset.hue);
    if (e.target.closest('[data-act=backup]')) backup.open();
    if (e.target.closest('[data-act=home]')) kept.open();
    if (e.target.closest('[data-act=about]')) { App.renderSide({ about: true }); $('#sTitle').focus({ preventScroll: true }); }
    if (e.target.closest('[data-act=beside]')) App.beside.start();
  },
  change(e) { const s = e.target.closest('select[data-pref]'); if (s) setPref(s.dataset.pref, s.value); if (e.target.matches('[data-tones]')) setTone(+e.target.value); if (e.target.matches('[data-tapvol]')) { S.prefs.tapvol = +e.target.value; save(); taps.set(); tryTone(); } }
};
const backup = App.backup = initBackup(App, { S, readSet, save, today, uid, plans, redo: () => { conView = null; conConfirm = false; plans.reset(); applyPrefs(); refreshRead(); App.page.redraw(); } });
const kept = App.keep = initKeep(App, { S, save }); if (!App.solo) setTimeout(kept.start, 4000);
// verse of the day: the same verse all day, a new one tomorrow
const VOTD = ['Genesis 1:1', 'Genesis 28:15', 'Exodus 14:14', 'Numbers 6:24', 'Deuteronomy 31:6', 'Joshua 1:9', 'Ruth 1:16', '1 Samuel 16:7', '2 Samuel 22:31', '1 Kings 8:56', '1 Chronicles 16:34', '2 Chronicles 7:14', 'Nehemiah 8:10', 'Job 19:25', 'Psalms 1:3', 'Psalms 16:11', 'Psalms 23:1', 'Psalms 27:1', 'Psalms 34:8', 'Psalms 37:4', 'Psalms 46:10', 'Psalms 51:10', 'Psalms 90:12', 'Psalms 103:12', 'Psalms 118:24', 'Psalms 119:105', 'Psalms 121:1', 'Psalms 139:14', 'Proverbs 3:5', 'Proverbs 16:3', 'Proverbs 18:10', 'Ecclesiastes 3:1', 'Isaiah 9:6', 'Isaiah 26:3', 'Isaiah 40:31', 'Isaiah 41:10', 'Isaiah 53:5', 'Jeremiah 29:11', 'Lamentations 3:22', 'Micah 6:8', 'Habakkuk 3:19', 'Zephaniah 3:17', 'Matthew 5:14', 'Matthew 6:33', 'Matthew 11:28', 'Matthew 28:20', 'Mark 10:27', 'Luke 1:37', 'Luke 6:31', 'John 1:5', 'John 3:16', 'John 8:12', 'John 11:25', 'John 14:6', 'John 14:27', 'John 15:5', 'John 16:33', 'Acts 1:8', 'Romans 5:8', 'Romans 8:28', 'Romans 8:38', 'Romans 12:2', 'Romans 15:13', '1 Corinthians 13:4', '1 Corinthians 16:14', '2 Corinthians 5:17', '2 Corinthians 12:9', 'Galatians 2:20', 'Galatians 5:22', 'Ephesians 2:8', 'Ephesians 3:20', 'Philippians 4:6', 'Philippians 4:13', 'Colossians 3:23', '1 Thessalonians 5:16', '2 Timothy 1:7', 'Hebrews 11:1', 'Hebrews 12:1', 'Hebrews 13:8', 'James 1:5', '1 Peter 5:7', '1 John 1:9', '1 John 4:19', 'Revelation 3:20', 'Revelation 21:4', 'Revelation 22:21'];
function verseOfDay() {
  const list = VOTD.map(r => { const m = r.match(/^(.+) (\d+):(\d+)$/), b = BOOKS.indexOf(m[1]); return b < 0 || +m[2] > bookCh[b].length ? -1 : verseIdx(b, +m[2], +m[3]); }).filter(i => i >= 0 && T[i]);
  return list.length ? list[dayNum(today()) % list.length] : -1;
}
App.verseOfDay = verseOfDay;
const welcome = App.welcome = initWelcome(App, fresh);
const opener = () => {
  if (welcome.waiting()) { welcome.then(() => setTimeout(opener, 900)); return; }      // on a first visit it waits for the welcome
  const i = verseOfDay(); if (i < 0 || App.sel >= 0 || L) return;
  App.select(i, { open: false, links: true, dur: 3000 });
  setTimeout(() => { if (App.sel === i) App.showCaption(`Verse of the day · ${ref(i)}`, T[i], bColor(vb[i]), 10000); }, 3500);
};
if (S.prefs.votd !== false && !location.hash && !App.solo) setTimeout(opener, 4600);
refreshSaved();
App.extra = { S, PLANS, startListen, stopListen, refresh() { applyPrefs(); refreshSaved(); refreshRead(); } };
}
