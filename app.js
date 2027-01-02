// BSB Sphere: core engine. Text: Berean Standard Bible (public domain).
import * as THREE from 'three';
import { makeRefParser } from './refs.js';
import { makePage } from './read.js';
import { SOLO, initBeside } from './beside.js';               // two screens: SOLO is the window that shows only the sphere
import { makeWords } from './words.js';
import { initPairs } from './pairs.js';
import { initHeads } from './heads.js';
import { GOLDS, WORDS, makeSky, makeLook, through, HID } from './sphere.js';
import { schemeOf, tone, toneHex } from './colors.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lnum = $('#lnum'), lbar = $('#lbar');
const fail = msg => { lnum.textContent = msg; lnum.style.color = 'var(--bad,#ff8a8a)'; };
addEventListener('error', e => { if (!$('#loader').classList.contains('done')) fail('Something went wrong: ' + (e.message || 'unknown error')); });

const BOOKS = ['Genesis','Exodus','Leviticus','Numbers','Deuteronomy','Joshua','Judges','Ruth','1 Samuel','2 Samuel','1 Kings','2 Kings','1 Chronicles','2 Chronicles','Ezra','Nehemiah','Esther','Job','Psalms','Proverbs','Ecclesiastes','Song of Solomon','Isaiah','Jeremiah','Lamentations','Ezekiel','Daniel','Hosea','Joel','Amos','Obadiah','Jonah','Micah','Nahum','Habakkuk','Zephaniah','Haggai','Zechariah','Malachi','Matthew','Mark','Luke','John','Acts','Romans','1 Corinthians','2 Corinthians','Galatians','Ephesians','Philippians','Colossians','1 Thessalonians','2 Thessalonians','1 Timothy','2 Timothy','Titus','Philemon','Hebrews','James','1 Peter','2 Peter','1 John','2 John','3 John','Jude','Revelation'];
const ALIAS = 'gen ge gn|ex exo exod|lev lv le|num nm nu nb|deut dt de deu|josh jos jsh|judg jdg jg jdgs|ru rut rth|1sam 1sa 1sm 1s|2sam 2sa 2sm 2s|1kgs 1ki 1kin 1k 1kings|2kgs 2ki 2kin 2k 2kings|1chr 1ch 1chron|2chr 2ch 2chron|ezr|neh ne|est esth|jb|ps psa psalm pss psm|pr prov prv pro|ecc eccl ec qoh eccles|song sos ss songofsongs canticles sng|isa is|jer je jr|lam la|ezek eze ezk|dan dn da|hos ho|joe jl|am amo|ob obad oba|jon jnh|mic mi|nah na|hab hb|zeph zep zp|hag hg|zech zec zc|mal ml|mt matt mat|mk mrk mar mr|lk luk lu|jn jhn joh jo|ac act actsoftheapostles|ro rom rm|1cor 1co|2cor 2co|gal ga|eph ephes|phil php pp|col co|1thess 1th 1thes|2thess 2th 2thes|1tim 1ti 1tm|2tim 2ti 2tm|tit ti|phlm phm philem|heb he|jas jm jam|1pet 1pe 1pt 1p|2pet 2pe 2pt 2p|1jn 1jo 1jhn 1joh|2jn 2jo 2jhn 2joh|3jn 3jo 3jhn 3joh|jud jde|rev re rv revelations apocalypse revelationofjohn revelationofstjohn'.split('|');
const GROUPS = [
  { n: 'Torah', a: 0, b: 4 }, { n: 'History', a: 5, b: 16 }, { n: 'Wisdom & Poetry', a: 17, b: 21 },
  { n: 'Major Prophets', a: 22, b: 26 }, { n: 'Minor Prophets', a: 27, b: 38 }, { n: 'Gospels', a: 39, b: 42 },
  { n: 'Acts', a: 43, b: 43 }, { n: 'Pauline Epistles', a: 44, b: 56 }, { n: 'General Epistles', a: 57, b: 64 }, { n: 'Revelation', a: 65, b: 65 }];
GROUPS.forEach((gr, k) => { gr.c = WORDS[k]; });
const groupOf = BOOKS.map((_, b) => GROUPS.findIndex(g => b >= g.a && b <= g.b));
const bColor = b => GROUPS[groupOf[b]].c;
const norm = s => s.toLowerCase().replace(/[\s.]/g, '');
const AL = new Map();
BOOKS.forEach((n, b) => { AL.set(norm(n), b); ALIAS[b].split(' ').forEach(a => AL.set(a, b)); });
const JOURNEY = [['Genesis',1,1],['Genesis',1,27],['Exodus',3,14],['Deuteronomy',6,4],['Joshua',1,9],['Psalms',23,1],['Psalms',46,10],['Proverbs',3,5],['Isaiah',40,31],['Isaiah',53,5],['Jeremiah',29,11],['Micah',6,8],['Matthew',5,9],['Matthew',11,28],['John',1,1],['John',3,16],['John',11,25],['Romans',8,28],['1 Corinthians',13,4],['Philippians',4,13],['Hebrews',11,1],['1 John',4,8],['Revelation',21,4],['Revelation',22,21]];
const ERAS = [['Creation','Genesis',1],['The Flood','Genesis',7],['Abram called','Genesis',12],['The Exodus','Exodus',14],['Sinai','Exodus',20],['Into the land','Joshua',3],['The judges','Judges',2],['David anointed','1 Samuel',16],['The temple built','1 Kings',6],['The kingdom divides','1 Kings',12],['Samaria falls','2 Kings',17],['Jerusalem falls','2 Kings',25],['Return from exile','Ezra',1],['Jesus is born','Luke',2],['The cross','John',19],['Pentecost','Acts',2],['Paul’s letters','Romans',1],['Revelation','Revelation',1]];
const fmtYear = y => y <= 0 ? `${1 - y} BC` : `AD ${y}`;
const fmtSpan = (a, z) => a === z ? fmtYear(a) : z <= 0 ? `${1 - a} to ${1 - z} BC` : `AD ${a} to ${z}`;

// ---------- events ----------
const App = window.App = { solo: SOLO, L: {}, on(e, f) { (this.L[e] ||= []).push(f); }, emit(e, a) { for (const f of this.L[e] || []) try { f(a); } catch (err) { console.error(err); } } };

// ---------- loading ----------
const SIZES = { 'bsb.json': 3952514, 'xref.json': 1874706, 'quotes.json': 8780, 'chron.json': 17061, 'titles.json': 6487 };
const TOTAL = Object.values(SIZES).reduce((a, b) => a + b, 0);
let got = 0;
const prog = n => { got += n; lbar.style.width = (Math.min(1, got / TOTAL) * 100).toFixed(1) + '%'; lnum.textContent = (got / 1048576).toFixed(1) + ' of ' + (TOTAL / 1048576).toFixed(1) + ' MB'; };
// A download that stands still for a while, breaks off or arrives damaged is asked for again, so one lost file can't hold up the site.
const STILL = 12000, TRIES = 4;
async function once(url, onp, turn) {       // each turn waits longer, for a signal that is only slow
  const stop = new AbortController(), t = {}; let n = 0, lost;
  const gone = new Promise((_, no) => { lost = () => { stop.abort(); no(new Error(url + ' stood still')); }; }), move = () => { clearTimeout(t.id); t.id = setTimeout(lost, STILL * turn); }; gone.catch(() => {});
  const wait = p => { move(); return Promise.race([p, gone]); };
  try {
    const r = await wait(fetch(url, turn > 1 ? { signal: stop.signal, cache: 'reload' } : { signal: stop.signal }));
    if (!r.ok) throw Object.assign(new Error(url + ' ' + r.status), { final: r.status < 500 && r.status !== 408 && r.status !== 429 });
    if (!r.body || !r.body.getReader) { const b = await wait(r.text()); onp && onp(n = b.length); return JSON.parse(b); }
    const rd = r.body.getReader(), parts = [];
    for (;;) { const { done, value } = await wait(rd.read()); if (done) break; parts.push(value); n += value.length; onp && onp(value.length); }
    const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
    return JSON.parse(new TextDecoder().decode(buf));
  } catch (e) { if (n && onp) onp(-n); throw e; } finally { clearTimeout(t.id); }
}
async function load(url, onp) {
  for (let k = 1; ; k++) try { return await once(url, onp, k); } catch (e) {
    if (e.final || k >= (onp ? TRIES : 2) || navigator.onLine === false) throw e;       // once the site is open, a lost signal is told at once
    if (onp) lnum.textContent = 'One file is slow. Asking for it again…';
    await new Promise(r => setTimeout(r, onp ? 500 * k : 100));
  }
}
App.load = load;

// the opening verse comes from the checked text, never from the code
load('opening.json').then(o => { $('#lverse').textContent = `“${o.text}”`; $('#lref').textContent = `${o.ref} · Berean Standard Bible`; }).catch(() => {});

let data = null;
try { data = await Promise.all([load('bsb.json', prog), load('xref.json', prog), load('quotes.json', prog), load('chron.json', prog), load('titles.json', prog), load('source.json', () => {})]); }
catch (e) {
  console.error(e); fail('Part of the site didn’t arrive. Check your signal, then try again.');
  const b = document.createElement('button'); b.className = 'chip'; b.style.margin = '14px auto 0'; b.textContent = 'Try again'; b.onclick = () => location.reload(); lnum.after(b);
}
if (data) try {
  lnum.textContent = 'Winding the sphere…';
  await new Promise(r => setTimeout(r, 30));
  await main(...data);
} catch (e) { fail('Could not load: ' + e.message); console.error(e); }

async function main(chRaw, xRaw, QUOTES, CHRON, TITLES, SOURCE) {
// ---------- data ----------
const N = chRaw.reduce((s, c) => s + c[2].length, 0);
const T = new Array(N), vb = new Uint8Array(N), vc = new Uint16Array(N), vv = new Uint16Array(N), chOf = new Uint16Array(N);
const CH = [], bookFirst = new Int32Array(66), bookN = new Int32Array(66), bookCh = BOOKS.map(() => []);
let g = 0;
chRaw.forEach(([b, c, vs], ci) => {
  if (!bookCh[b].length) bookFirst[b] = g;
  CH.push({ b, c, s: g, n: vs.length }); bookCh[b].push(ci);
  vs.forEach((t, k) => { T[g] = t; vb[g] = b; vc[g] = c; vv[g] = k + 1; chOf[g] = ci; g++; });
  bookN[b] += vs.length;
});
const off = new Uint32Array(N + 1); let xn = 0;
xRaw.forEach((a, i) => { off[i] = xn; xn += a.length / 3; }); off[N] = xn;
const xt = new Uint16Array(xn), xs = new Uint8Array(xn), xv = new Uint16Array(xn);
xRaw.forEach((a, i) => { for (let k = 0, o = off[i]; k < a.length; k += 3, o++) { xt[o] = a[k]; xs[o] = a[k + 1]; xv[o] = a[k + 2]; } });
const quoteOf = new Map(), quotedBy = new Map();
for (const [nt, ot, sp] of QUOTES) { (quoteOf.get(nt) || quoteOf.set(nt, []).get(nt)).push([ot, sp]); (quotedBy.get(ot) || quotedBy.set(ot, []).get(ot)).push(nt); }
const one = b => b === 18 ? 'Psalm' : BOOKS[b];                                  // the book is Psalms, but it’s Psalm 23
const ref = i => `${one(vb[i])} ${vc[i]}:${vv[i]}`;
const refR = (i, s) => s ? `${ref(i)}–${vv[i] + s}` : ref(i);
const chRef = ci => `${one(CH[ci].b)} ${CH[ci].c}`;
const verseIdx = (b, c, v) => { const ci = bookCh[b][Math.min(Math.max(c, 1), bookCh[b].length) - 1]; const C = CH[ci]; return C.s + Math.max(0, Math.min(v, C.n) - 1); };
const titleOf = ci => CH[ci].b === 18 ? TITLES[CH[ci].c] || '' : '';   // the psalm's own title, part of the text
const slug = i => `${BOOKS[vb[i]].toLowerCase().replace(/ /g, '-')}-${vc[i]}-${vv[i]}`;
const clip = (s, n) => s.length > n ? s.slice(0, s.lastIndexOf(' ', n) > n * .6 ? s.lastIndexOf(' ', n) : n) + '…' : s;
Object.assign(App, { titleOf, SOURCE, N, T, vb, vc, vv, chOf, CH, BOOKS, GROUPS, groupOf, bookCh, bookFirst, bookN, ref, refR, chRef, slug, esc, clip, bColor, verseIdx, QUOTES, quoteOf, quotedBy, CHRON, fmtYear });

// ---------- layouts ----------
function spiral(order) {
  const out = new Float32Array(N * 3), K = Math.sqrt(N * Math.PI);
  for (let k = 0; k < N; k++) {
    const v = order[k], z = 1 - (2 * k + 1) / N, th = Math.acos(z), ph = K * th, s = Math.sin(th);
    out[v * 3] = s * Math.cos(ph); out[v * 3 + 1] = z; out[v * 3 + 2] = -s * Math.sin(ph); // reads left to right
  }
  return out;
}
const SEQ = { canon: Int32Array.from({ length: N }, (_, i) => i) };
{ const o = new Int32Array(N); let k = 0; for (const ci of CHRON.order) for (let j = 0; j < CH[ci].n; j++) o[k++] = CH[ci].s + j; SEQ.chron = o; }
// Time: chron.json holds the order of the chapters, the year each most likely belongs to, and in "to" the last year where it is a span.
// No year at all means that the date can't be known. The sources and reasons are in the Time rebuild's notes.
const timeAt = new Uint16Array(CH.length); CHRON.order.forEach((ci, k) => { timeAt[ci] = k; });
App.when = (ci, word = 'most likely') => { const y = CHRON.year[ci]; return y == null ? 'date not known' : `${word} ${fmtSpan(y, CHRON.to[ci] ?? y)}`; };
App.inTime = () => (morph ? morph.name : layout) === 'chron';
// the chapter before (d = -1) or after (d = 1) this one, in Time order while Time is on, or -1 at either end
App.nextCh = (ci, d) => { const t = App.inTime(), k = (t ? timeAt[ci] : ci) + d; return k < 0 || k >= CH.length ? -1 : t ? CHRON.order[k] : k; };
const LAY = { canon: spiral(SEQ.canon), chron: spiral(SEQ.chron), theme: null };
let THEMES = null, themesAt = null, TH = null;            // TH: themes.js, once it has loaded
let layout = 'canon';
const P = new Float32Array(LAY.canon), TO = new Float32Array(LAY.canon);
const LON = new Float64Array(N), LAT = new Float32Array(N);
const calcLL = () => { for (let i = 0; i < N; i++) { LON[i] = Math.atan2(P[i * 3 + 2], P[i * 3]); LAT[i] = Math.asin(Math.max(-1, Math.min(1, P[i * 3 + 1]))); } };
calcLL();
// themes: read once, when the tab, a verse's study notes, a search or Explore first needs them
function loadThemes(quiet) {
  if (THEMES || themesAt) return themesAt;
  if (!quiet) toast('Gathering the themes…');
  return themesAt = (async () => {
    const t = await load('themes.json');
    const out = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const lo = t.pos[i * 2] / 1e4, la = t.pos[i * 2 + 1] / 1e4; out[i * 3] = Math.cos(la) * Math.cos(lo); out[i * 3 + 1] = Math.sin(la); out[i * 3 + 2] = Math.cos(la) * Math.sin(lo); }
    LAY.theme = out; TH.ready(t);
    return THEMES = App.THEMES = t;
  })().catch(e => { themesAt = null; throw e; });
}

// ---------- colours and attributes ----------
let HUE = schemeOf('bronze');                                // the sphere's colors as they are now
const GC = GROUPS.map((gr, k) => new THREE.Color(GOLDS[k]));
const SV = new Float32Array(N), COL = new Float32Array(N * 3), SZ = new Float32Array(N), PH = new Float32Array(N), GR = new Float32Array(N), BK = new Float32Array(N), ORD = new Float32Array(N), HI = new Float32Array(N), RD = new Float32Array(N), JIT = new Float32Array(N);
let avg = 0; for (let i = 0; i < N; i++) avg += T[i].length; avg /= N;
for (let i = 0; i < N; i++) {
  const c = GC[groupOf[vb[i]]], j = JIT[i] = 0.94 + Math.random() * 0.12;
  COL[i * 3] = c.r * j; COL[i * 3 + 1] = c.g * j; COL[i * 3 + 2] = c.b * j;
  SZ[i] = T[i] ? 0.75 + 0.55 * Math.min(1.7, Math.sqrt(T[i].length / avg)) : 0.45;
  PH[i] = Math.random(); GR[i] = groupOf[vb[i]]; BK[i] = vb[i]; ORD[i] = i / N;
}

// ---------- the solar system: one sphere, a planet per section, or a planet per book ----------
// verses keep their reading order on every planet; sections circle a central light on their own orbits, Torah innermost
const RING = GROUPS.map((_, g) => 1.6 + 0.62 * g);
const GANG = GROUPS.map((_, g) => 0.6 + g * 2.39996);
const gFirst = GROUPS.map(gr => bookFirst[gr.a]), gN = GROUPS.map((gr, g) => bookFirst[gr.b] + bookN[gr.b] - gFirst[g]), maxG = Math.max(...gN);
const SECC = GROUPS.map((_, g) => [RING[g] * Math.cos(GANG[g]), 0, -RING[g] * Math.sin(GANG[g])]);
const SECR = gN.map(n => 0.12 + 0.36 * Math.sqrt(n / maxG));
const gapOf = (r, n) => Math.min(0.0201, r * Math.sqrt(4 * Math.PI / n)), SECG = SECR.map((r, g) => gapOf(r, gN[g])), BKG = BOOKS.map((_, b) => gapOf(0.05 + 0.2 * Math.sqrt(bookN[b] / 2461), bookN[b]));
const BKC = [], BKR = BOOKS.map((_, b) => 0.05 + 0.2 * Math.sqrt(bookN[b] / 2461));
GROUPS.forEach((gr, g) => { const n = gr.b - gr.a + 1, d = Math.min(0.5, 2 * Math.PI * 0.85 / n); for (let k = 0; k < n; k++) { const a = GANG[g] + (k - (n - 1) / 2) * d; BKC[gr.a + k] = [RING[g] * Math.cos(a), 0.05 * Math.sin(k * 1.9 + g), -RING[g] * Math.sin(a)]; } });
const SECP = new Float32Array(N * 3), BKP = new Float32Array(N * 3), CEN = new Float32Array(N * 3), RAD = new Float32Array(N).fill(1), GAP = new Float32Array(N).fill(0.0201), GAP0 = new Float32Array(GAP);   // GAP: the room between one verse and the next; GAP0: the same on the whole sphere (themes.js packs its islands closer)
{
  const put = (out, i, k, n, c, r) => { const z = 1 - (2 * k + 1) / n, th = Math.acos(z), ph = Math.sqrt(n * Math.PI) * th, sn = Math.sin(th); out[i * 3] = c[0] + r * sn * Math.cos(ph); out[i * 3 + 1] = c[1] + r * z; out[i * 3 + 2] = c[2] - r * sn * Math.sin(ph); };
  GROUPS.forEach((gr, g) => { for (let k = 0; k < gN[g]; k++) put(SECP, gFirst[g] + k, k, gN[g], SECC[g], SECR[g]); });
  for (let b = 0; b < 66; b++) for (let k = 0; k < bookN[b]; k++) put(BKP, bookFirst[b] + k, k, bookN[b], BKC[b], BKR[b]);
}
const SP = { v: 0, to: 0, moving: false, pending: null };
let flat = false;
const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
function applySpread(v) {
  const base = LAY[layout];
  for (let i = 0; i < N; i++) {
    const o = i * 3, g = groupOf[vb[i]], b = vb[i], st = PH[i] * 0.3;
    if (v <= 1) {
      const k = sm(v * 1.3 - st), c = SECC[g];
      for (let q = 0; q < 3; q++) { P[o + q] = base[o + q] + (SECP[o + q] - base[o + q]) * k; CEN[o + q] = c[q] * k; }
      RAD[i] = 1 + (SECR[g] - 1) * k; GAP[i] = GAP0[i] + (SECG[g] - GAP0[i]) * k;
    } else {
      const k = sm((v - 1) * 1.3 - st), c0 = SECC[g], c1 = BKC[b];
      for (let q = 0; q < 3; q++) { P[o + q] = SECP[o + q] + (BKP[o + q] - SECP[o + q]) * k; CEN[o + q] = c0[q] + (c1[q] - c0[q]) * k; }
      RAD[i] = SECR[g] + (BKR[b] - SECR[g]) * k; GAP[i] = SECG[g] + (BKG[b] - SECG[g]) * k;
    }
  }
}
function faces(i, m) {
  const c = camera.position, o = i * 3, px = P[o], py = P[o + 1], pz = P[o + 2], r = RAD[i];
  return (px - CEN[o]) * (c.x - px) + (py - CEN[o + 1]) * (c.y - py) + (pz - CEN[o + 2]) * (c.z - pz) > m * r * r;
}

// ---------- renderer ----------
const stage = $('#stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: innerWidth > 700, powerPreference: 'high-performance' }); }
catch (e) {                                                  // no 3D here: the reading page, search, plans and notes still work
  App.no3d = true; document.body.classList.add('no3d'); console.warn('3D is off; opening the reading page', e);
  const none = () => {}; renderer = { domElement: document.createElement('canvas'), setPixelRatio: none, setClearColor: none, setSize: none, render: none };
}
let DPR = Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.setClearColor(0x0a0703, 1);
stage.appendChild(renderer.domElement);
const cv = renderer.domElement;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 300);
const U = { uTime: { value: 0 } };
const sky = App.no3d ? null : makeSky(THREE, renderer, innerWidth <= 700 ? 512 : 1024);
if (sky) { scene.add(sky.mesh); cv.addEventListener('webglcontextrestored', () => setTimeout(() => { sky.bake(); wake(); }, 50)); }
{
  const n = 3600, p = new Float32Array(n * 3), s = new Float32Array(n), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 60, q = Math.sqrt(1 - u * u);
    p.set([r * q * Math.cos(a), r * u, r * q * Math.sin(a)], i * 3);
    s[i] = Math.pow(Math.random(), 3) * 2.2 + 0.4;
    const w = Math.random(); c.set(w < .3 ? [1, .74, .42] : w < .6 ? [1, .86, .62] : [1, .95, .84], i * 3);
  }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.BufferAttribute(p, 3)); g2.setAttribute('aS', new THREE.BufferAttribute(s, 1)); g2.setAttribute('aC', new THREE.BufferAttribute(c, 3));
  const st = new THREE.Points(g2, new THREE.ShaderMaterial({
    uniforms: { ...U, uPR: { value: DPR } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime,uPR;attribute float aS;attribute vec3 aC;varying vec3 vC;varying float vA;
      void main(){vC=aC;vA=0.55+0.45*sin(uTime*0.8+position.x*3.1+position.y);gl_PointSize=aS*uPR;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,d)*vA*0.7;gl_FragColor=vec4(vC,a);
      #include <colorspace_fragment>
    }`
  }));
  st.renderOrder = -9; scene.add(st);
}
const HAZE = [[0.780, 0.330, 0.090], [0.940, 0.630, 0.310]];
const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.2, 96, 64), new THREE.ShaderMaterial({
  uniforms: { uK: { value: 1 }, uLow: { value: new THREE.Vector3(...HAZE[0]) }, uTop: { value: new THREE.Vector3(...HAZE[1]) } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform float uK;uniform vec3 uLow,uTop;varying vec3 vN;void main(){float i=pow(smoothstep(0.0,0.62,-vN.z),2.6)*uK;vec3 c=mix(uLow,uTop,pow(i,2.0)*0.45);gl_FragColor=vec4(c*i*0.3,1.0);
    #include <colorspace_fragment>
  }`
}));
scene.add(atmo);

// thread (the reading order of the current layout)
const threadGeo = new THREE.BufferGeometry();
const thPos = new Float32Array(N * 3), thCol = new Float32Array(N * 3);
threadGeo.setAttribute('position', new THREE.BufferAttribute(thPos, 3));
threadGeo.setAttribute('color', new THREE.BufferAttribute(thCol, 3));
const threadMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const thread = new THREE.Line(threadGeo, threadMat); scene.add(thread);
function buildThread() {
  const seq = SEQ[layout];
  if (!seq) return;
  for (let k = 0; k < N; k++) { const v = seq[k]; for (let q = 0; q < 3; q++) { thPos[k * 3 + q] = P[v * 3 + q] * 1.0015; thCol[k * 3 + q] = COL[v * 3 + q] * 0.55; } }
  threadGeo.attributes.position.needsUpdate = true; threadGeo.attributes.color.needsUpdate = true; threadGeo.computeBoundingSphere();
}
buildThread();

const chGeo = new THREE.BufferGeometry();
chGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(200 * 3), 3));
const chMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
const chLine = new THREE.Line(chGeo, chMat); chLine.visible = false; scene.add(chLine);

// arcs
const BALL = { value: 1 };                                   // 1 while there is one globe to be behind
const arcMat = (base, pulse, speed) => new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uBase: { value: base }, uPulse: { value: pulse }, uSpeed: { value: speed }, uOp: { value: 0 }, uBall: BALL },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `${HID}uniform float uBall;attribute vec3 aC;attribute float aT,aPh;varying vec3 vC;varying float vT,vPh,vHid;void main(){vC=aC;vHid=hidden(position,cameraPosition)*uBall;vT=aT;vPh=aPh;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform float uTime,uBase,uPulse,uSpeed,uOp;varying vec3 vC;varying float vT,vPh,vHid;
    void main(){float hd=fract(uTime*uSpeed+vPh)*1.3-0.15;float d=vT-hd;float p=exp(-d*d*140.0)*step(d,0.04);
      float body=0.3+0.7*sin(3.14159*vT);float a=(uBase*body+uPulse*p)*uOp*mix(1.0,0.26,vHid);
      gl_FragColor=vec4(vC*(1.0+p*1.5),a);
      #include <colorspace_fragment>
    }`
});
const A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), Q3 = new THREE.Vector3();
const GOLD = new THREE.Color('#f59e26');
const M3 = new THREE.Vector3();
// the curve every beam follows: a great-circle arc over the sphere, or a lifted bow between planets
function curve(a, b, t, out, fixed) {
  A3.fromArray(P, a * 3); B3.fromArray(P, b * 3);
  if (flat) {
    const d = A3.distanceTo(B3), u = 1 - t;
    M3.addVectors(A3, B3).multiplyScalar(0.5); M3.y += (fixed ? 0.03 : 0.05) + (fixed ? 0.22 : 0.3) * d;
    return out.copy(A3).multiplyScalar(u * u).addScaledVector(M3, 2 * u * t).addScaledVector(B3, t * t);
  }
  const th = Math.acos(Math.max(-1, Math.min(1, A3.dot(B3)))), st = Math.sin(th) || 1e-6;
  const h = (fixed ? 0.012 : 0.02) + (fixed ? 0.22 : 0.25) * Math.pow(th / Math.PI, 0.85), r = 1.004 + h * Math.sin(Math.PI * t);
  if (th < 1e-4) return out.copy(A3).multiplyScalar(r);
  return out.copy(A3).multiplyScalar(Math.sin((1 - t) * th) / st).addScaledVector(B3, Math.sin(t * th) / st).normalize().multiplyScalar(r);
}
function arcGeo(list, segs, fixed) {
  const n = list.length * segs * 2, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tt = new Float32Array(n), ph = new Float32Array(n);
  let o = 0;
  list.forEach(([a, b], li) => {
    const phase = fixed ? li * 0.07 % 1 : Math.random();
    let px, py, pz;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs; curve(a, b, t, Q3, fixed);
      if (k > 0) {
        for (const [x, y, z, tv] of [[px, py, pz, (k - 1) / segs], [Q3.x, Q3.y, Q3.z, t]]) {
          pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z;
          if (fixed) { col[o * 3] = fixed.r; col[o * 3 + 1] = fixed.g; col[o * 3 + 2] = fixed.b; }
          else for (let q = 0; q < 3; q++) col[o * 3 + q] = COL[a * 3 + q] * (1 - tv) + COL[b * 3 + q] * tv;
          tt[o] = tv; ph[o] = phase; o++;
        }
      }
      px = Q3.x; py = Q3.y; pz = Q3.z;
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aC', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aT', new THREE.BufferAttribute(tt, 1)); geo.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  return geo;
}

// a point along the beam from verse a to verse b: the same curve the arcs draw
const arcPt = (a, b, t, out) => curve(a, b, t, out, false);
// ---------- light beams ----------
// Every beam is a ribbon drawn at a fixed width on screen: a hairline core with a soft halo.
// It stays crisp whether it runs across the far side of the sphere or right under the camera.
const RIB = { uBall: BALL, uRes: { value: new THREE.Vector2(1, 1) }, uDPR: { value: 1 } };
const RIB_VS = `uniform vec2 uRes;uniform float uDPR,uW;
  attribute vec3 aPrev,aNext,aC,aRank;attribute float aSide,aT,aPh;
  varying vec3 vC,vRank;varying float vT,vPh,vX,vOk,vHid,vDeep;${HID}uniform float uBall;
  void main(){
    vHid=hidden(position,cameraPosition)*uBall;vDeep=dot(position,normalize(cameraPosition));
    mat4 m=projectionMatrix*modelViewMatrix;
    vec4 c=m*vec4(position,1.0),p=m*vec4(aPrev,1.0),n=m*vec4(aNext,1.0);
    vOk=step(0.004,c.w);
    vec2 cs=c.xy/max(c.w,0.004),ps=p.xy/max(p.w,0.004),ns=n.xy/max(n.w,0.004);
    vec2 d1=(cs-ps)*uRes,d2=(ns-cs)*uRes;
    vec2 d=p.w>0.004&&n.w>0.004?normalize(d1+1e-5)+normalize(d2+1e-5):(n.w>0.004?d2:d1);
    d=normalize(d+1e-5);
    c.xy+=vec2(-d.y,d.x)*aSide*uW*max(aRank.z,0.8)*uDPR/uRes*2.0*c.w;
    vC=aC;vRank=aRank;vT=aT;vPh=aPh;vX=aSide;
    gl_Position=c;
  }`;
// the cross-section: a sharp core and a halo that falls away fast
const RIB_PROF = `float coreOf(float x,float k){return 1.0-smoothstep(k*0.5,k,abs(x));}
  float haloOf(float x){x=abs(x);return exp(-x*x*5.0)*(1.0-x);}`;
const ribMat = (w, core, frag, extra = {}) => new THREE.ShaderMaterial({
  uniforms: { ...RIB, uTime: U.uTime, uW: { value: w }, uCore: { value: core }, uOp: { value: 0 }, ...extra },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: RIB_VS,
  fragmentShader: `uniform float uTime,uOp,uCore;${Object.keys(extra).map(k => `uniform float ${k};`).join('')}
    varying vec3 vC,vRank;varying float vT,vPh,vX,vOk,vHid,vDeep;${RIB_PROF}
    void main(){if(vOk<0.5)discard;float c=coreOf(vX,uCore),g=haloOf(vX);${frag}
      #include <colorspace_fragment>
    }`
});
function ribbonGeo(pts, col, ph) { return ribbons([{ pts, col, ph }]); }
// many ribbons in one drawing: [{ pts, col, ph, rank }]; rank is where in the sequence a ribbon starts, how much of it it takes, and how bold it is
function ribbons(list) {
  let nv = 0; for (const r of list) nv += r.pts.length * 2;
  const pos = new Float32Array(nv * 3), pv = new Float32Array(nv * 3), nx = new Float32Array(nv * 3), cc = new Float32Array(nv * 3), rk = new Float32Array(nv * 3), sd = new Float32Array(nv), tt = new Float32Array(nv), pp = new Float32Array(nv), idx = []; let v = 0;
  for (const { pts, col, ph, rank = [0, 1, 1] } of list) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[i - 1], b = pts[i + 1];
      for (let s = 0; s < 2; s++, v++) {
        const o = v * 3; pos[o] = p.x; pos[o + 1] = p.y; pos[o + 2] = p.z;
        pv[o] = a ? a.x : 2 * p.x - b.x; pv[o + 1] = a ? a.y : 2 * p.y - b.y; pv[o + 2] = a ? a.z : 2 * p.z - b.z;
        nx[o] = b ? b.x : 2 * p.x - a.x; nx[o + 1] = b ? b.y : 2 * p.y - a.y; nx[o + 2] = b ? b.z : 2 * p.z - a.z;
        sd[v] = s ? 1 : -1; tt[v] = i / (n - 1); pp[v] = ph; rk.set(rank, o); cc[o] = col.r; cc[o + 1] = col.g; cc[o + 2] = col.b;
      }
      if (i < n - 1) { const k = v - 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry(), at = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k));
  at('position', pos, 3); at('aPrev', pv, 3); at('aNext', nx, 3); at('aSide', sd, 1); at('aT', tt, 1); at('aC', cc, 3); at('aRank', rk, 3); at('aPh', pp, 1); g.setIndex(idx);
  return g;
}
const ribMesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };
// The links of the chosen verse, each drawn twice: an amber line through the globe, and a pale gold line around it.
// They shoot out from the verse one after another, the strongest first and boldest, then a small spark travels along each. What runs behind the globe is drawn first and dimly.
const LINK = { uGrow: { value: 1 }, uOp: { value: 0 }, secs: 0.75, at: new Map() };   // uGrow: how far the sequence has come, 0 to 1; secs: how long all of it takes; at: when each linked verse is reached
const ONE = 0.75, LEAD = 0.3, NEXT = 0.19;                     // seconds: one line's own flight, the head start of the strongest, and what each further line adds
// The order and the boldness come from the list itself, strongest first; lines of equal strength are equally bold.
// view.linkSecs is the longest the whole sequence may take, 2 unless someone sets it: with less time all of it runs that much faster.
function linkOrder(v) {                                        // v: the strength of each line, in order
  const n = v.length, full = n < 2 ? ONE : ONE + Math.min(2 - ONE, LEAD + NEXT * (n - 2)), one = ONE / full; LINK.secs = Math.max(0.05, Math.min(full, view.linkSecs));
  return v.map((x, k) => {
    if (!k) return [0, one, n < 2 ? 1 : 1.5];
    const a = v.indexOf(x), q = 1 - ((a + v.lastIndexOf(x)) / 2 - 1) / Math.max(1, n - 2);
    return [n < 3 ? LEAD / full : LEAD / full + (1 - one - LEAD / full) * (k - 1) / (n - 2), one, 0.62 + 0.5 * Math.max(0, Math.min(1, q))];
  });
}
// how much of a line is there by now, 0 to 1
const linkGrown = i => { const r = LINK.at.get(i); return r ? Math.max(0, Math.min(1, (LINK.uGrow.value - r[0]) / r[1])) : 1; };
const linkMat = (w, frag, more = {}) => { const m = ribMat(w, 0.34, `
  float hd=fract(uTime*0.16+vPh)*1.35-0.15,d=vT-hd,sp=exp(-d*d*1400.0)*step(d,0.01);
  float gr=(uGrow-vRank.x)/vRank.y*1.04,grown=1.0-smoothstep(gr-0.03,gr+0.005,vT),tip=exp(-676.0*(vT-gr)*(vT-gr))*step(gr,0.995);
  float k=grown*smoothstep(0.0,0.05,vT)*uOp*min(vRank.z,1.25);vec3 col=vC;float a;${frag}`, { uGrow: LINK.uGrow, ...more }); m.uniforms.uOp = LINK.uOp; m.uniforms.uGrow = LINK.uGrow; return m; };
const inMat = linkMat(3.6, `float near=smoothstep(-0.9,0.7,vDeep);a=(c*(0.42+1.3*sp+tip)+g*(0.13+0.4*sp+0.4*tip))*mix(0.5,1.0,near)*k;gl_FragColor=vec4(mix(col*mix(0.75,1.1,near),vec3(1.000,0.941,0.792),c*0.7*max(sp,tip)),a);`);
const outMat = linkMat(3.0, `a=(c*(0.5+1.2*sp+tip)+g*(0.08+0.35*sp+0.35*tip))*(1.0-vHid)*k;if(a<0.002)discard;gl_FragColor=vec4(mix(col,vec3(1.000,0.971,0.893),c*0.7*max(sp,tip)),a);`);
const hidMat = linkMat(2.4, `a=c*0.32*vHid*k;if(a<0.002)discard;gl_FragColor=vec4(uRed,uGreen,uBlue,a);`, { uRed: { value: 0.550 }, uGreen: { value: 0.261 }, uBlue: { value: 0.072 } });
const NOGEO = new THREE.BufferGeometry(), inMesh = ribMesh(NOGEO, inMat), outMesh = ribMesh(NOGEO, outMat), hidMesh = ribMesh(NOGEO, hidMat);
hidMesh.renderOrder = 1; inMesh.renderOrder = 5; outMesh.renderOrder = 12; scene.add(hidMesh, inMesh, outMesh);
const AMBER = new THREE.Color('#ff8a1c'), PALE = new THREE.Color('#fee8ab');
let growAt = 0;
const C3 = new THREE.Color();
function beamPts(a, b, n = 72) { const pts = []; for (let k = 0; k <= n; k++) pts.push(arcPt(a, b, k / n, new THREE.Vector3())); return pts; }
function clearGroup(gr) { for (const m of [...gr.children]) { m.geometry.dispose(); gr.remove(m); } }

// ---------- riding a beam ----------
// A calm, quick glide: the camera lifts, follows a point of light along the arc and settles
// over the verse at the far end. The beam lights up behind the point as it travels.
let ride = null;
const HEAD = { value: 0 };
const rideMat = ribMat(3.4, 0.34, `
  float ahead=step(uHead,vT);
  float aA=(c*0.3+g*0.05)*smoothstep(uHead+0.004,uHead+0.05,vT);
  float wake=exp(-max(uHead-vT,0.0)*7.0)*(1.0-ahead);
  float aW=(c*1.0+g*0.3)*wake;
  gl_FragColor=vec4(mix(vC,vec3(1.000,0.971,0.893),c*0.75),(aA+aW)*uOp);`, { uHead: HEAD });
const rideGroup = new THREE.Group(); scene.add(rideGroup);
const RP = new THREE.Vector3(), RL = new THREE.Vector3(), RN = new THREE.Vector3(), RE = new THREE.Vector3(), RQ = new THREE.Vector3(), ORIGIN = new THREE.Vector3(), YUP = new THREE.Vector3(0, 1, 0);
const glowTex = (stops, sz = 64) => { const c = document.createElement('canvas'); c.width = c.height = sz; const x = c.getContext('2d'), h = sz / 2, g2 = x.createRadialGradient(h, h, 0, h, h, h); for (const [o, col] of stops) g2.addColorStop(o, col); x.fillStyle = g2; x.fillRect(0, 0, sz, sz); return new THREE.CanvasTexture(c); };
// the comet: a pin-sharp white heart with a tight warm halo
const comet = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex([[0, 'rgba(255,255,253,1)'], [0.08, 'rgba(255,248,230,1)'], [0.2, 'rgba(248,214,118,.55)'], [0.5, 'rgba(250,159,23,.12)'], [1, 'rgba(228,143,13,0)']], 128), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
comet.scale.setScalar(0.03); comet.visible = false; scene.add(comet);
// the comet's tail: small embers that trail the dot along the beam
const tailTex = glowTex([[0, 'rgba(253,237,196,1)'], [0.25, 'rgba(255,175,81,.5)'], [1, 'rgba(220,139,22,0)']]);
const tail = Array.from({ length: 8 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tailTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return m; });
// the landing: a crisp ring of light that blooms where you arrive, then a fainter second wave
const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const g2 = x.createRadialGradient(128, 128, 96, 128, 128, 126); g2.addColorStop(0, 'rgba(246,209,105,0)'); g2.addColorStop(0.62, 'rgba(254,232,171,.95)'); g2.addColorStop(0.72, 'rgba(255,175,81,.45)'); g2.addColorStop(1, 'rgba(228,143,13,0)'); x.fillStyle = g2; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); burst.visible = false; scene.add(burst);
const burst2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); burst2.visible = false; scene.add(burst2);
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex([[0, 'rgba(255,252,243,1)'], [0.12, 'rgba(255,236,184,.9)'], [0.35, 'rgba(254,185,106,.3)'], [1, 'rgba(242,153,24,0)']], 128), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); flash.visible = false; scene.add(flash);
let burstT = 0, burstS = 1;
function landBurst(i, s) { burst.position.fromArray(P, i * 3); burst2.position.copy(burst.position); flash.position.copy(burst.position); burstT = performance.now(); burstS = s; burst.visible = burst2.visible = flash.visible = true; App.emit('land', i); }
function burstFrame(now) {
  if (!burst.visible) return; const k = (now - burstT) / 1100;
  if (k >= 1) { burst.visible = burst2.visible = flash.visible = false; return; }
  const e = 1 - Math.pow(1 - Math.min(1, k * 1.25), 3), k2 = Math.max(0, (k - 0.18) / 0.82), e2 = 1 - Math.pow(1 - k2, 3);
  burst.scale.setScalar((0.012 + 0.09 * e) * burstS); burst.material.opacity = Math.max(0, 1 - k * 1.25) * 0.95;
  burst2.scale.setScalar((0.02 + 0.16 * e2) * burstS); burst2.material.opacity = k2 > 0 ? (1 - k2) * 0.18 : 0;
  flash.scale.setScalar((0.035 + 0.03 * Math.sin(Math.PI * Math.min(1, k * 2.2))) * burstS); flash.material.opacity = Math.max(0, 1 - k * 1.8);
}
// a small caption that says where you are going while you travel
const hud = document.createElement('div'); hud.id = 'rideHud'; hud.setAttribute('aria-hidden', 'true');
hud.innerHTML = '<div class="rh-route"><span class="rh-from"></span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg><span class="rh-to"></span></div><div class="rh-bar"><i></i></div><p class="rh-text"></p>';
document.body.appendChild(hud);
const hudSt = document.createElement('style');
hudSt.textContent = `#rideHud{position:fixed;left:50%;top:calc(18px + env(safe-area-inset-top,0px));transform:translate(-50%,-8px);z-index:6;width:min(440px,calc(100vw - 32px));padding:12px 16px 13px;border-radius:16px;background:var(--pop,rgba(21,16,5,.72));backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(var(--wa,255,255,255),.08);box-shadow:0 18px 50px rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .35s,transform .35s;text-align:center}
#rideHud.on{opacity:1;transform:translate(-50%,0)}
.rh-route{display:flex;align-items:center;justify-content:center;gap:10px;font:600 15px/1.2 var(--sans);letter-spacing:.01em}
.rh-route svg{color:var(--mute);flex:none}
.rh-from{color:var(--mute);font-weight:500}
.rh-bar{height:2px;margin:10px 4px 0;border-radius:2px;background:rgba(var(--wa,255,255,255),.08);overflow:hidden}
.rh-bar i{display:block;height:100%;width:0;border-radius:2px;background:linear-gradient(90deg,rgba(var(--ga,245,158,38),.2),var(--c,#f59e26));box-shadow:0 0 8px var(--c,#f59e26)}
.rh-text{margin:9px 0 0;font:500 16px/1.38 var(--serif);color:var(--soft,#efe8d6);opacity:0;transition:opacity .6s;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.rh-text.on{opacity:1}
body.riding #top,body.riding #dock,body.riding #labels,body.riding #hint{opacity:0!important;pointer-events:none}
@media (min-width:701px){body.reading:not(.covered) #rideHud{left:calc((100vw - var(--rw) - 32px) / 2)}}
@media (max-width:700px){#rideHud{padding:10px 14px 11px}.rh-text{font-size:15px}body.riding #side{transform:translateY(calc(100% + 20px))!important}}
@media (prefers-reduced-motion:reduce){#rideHud{transition:none}}`;
document.head.appendChild(hudSt);
const hudBar = hud.querySelector('.rh-bar i'), hudText = hud.querySelector('.rh-text');
function buildRide(a, b) {
  clearGroup(rideGroup);
  rideGroup.add(ribMesh(ribbonGeo(beamPts(a, b, 160), C3.set(toneHex(HUE, '#fbe099')), 0), rideMat));
}
// breadcrumbs: every ride remembers where it began, and Back rides you home in reverse
const trail = [];
const backBtn = $('#bBack');
function showBack() {
  const on = trail.length > 0 && !ride; backBtn.hidden = !on;
  const pb = $('#pBack'); pb.hidden = !on; if (on) { pb.querySelector('span').textContent = ref(trail[trail.length - 1]); pb.setAttribute('aria-label', 'Back to ' + ref(trail[trail.length - 1])); }
  if (on) { const p = trail[trail.length - 1]; backBtn.querySelector('span').textContent = ref(p); backBtn.style.setProperty('--c', bColor(vb[p])); }
}
backBtn.onclick = () => { if (!trail.length || ride) return; const p = trail.pop(); App.emit('userSelect'); if (sel < 0 || page.covers()) { select(p, { pick: true, card: true }); showBack(); return; } rideTo(p, { back: true, card: true, dist: Math.min(cam.dist, 1.75) }); };
App.back = () => backBtn.onclick(); $('#pBack').onclick = App.back;
const RU = new THREE.Vector3(), LK = new THREE.Vector3(), LOOK0 = new THREE.Vector3();
function rideTo(to, opt = {}) {
  if (sel >= 0 && to !== sel && !opt.back && view.fly === false && !ride) { trail.push(sel); if (trail.length > 40) trail.shift(); select(to, opt); showBack(); landBurst(to, 1); return; }
  if (sel < 0 || to === sel || morph || RM || ride || SP.moving || App.no3d) { select(to, opt); return; }
  A3.fromArray(P, sel * 3); B3.fromArray(P, to * 3);
  const span = flat ? A3.distanceTo(B3) : Math.acos(Math.max(-1, Math.min(1, A3.dot(B3))));
  if (span < (flat ? 0.01 : 0.03)) { select(to, opt); return; }
  if (!path) stopJourney(); tween = null; cam.vYaw = cam.vPitch = 0;
  // where the ride settles: above the verse on the sphere, or above it on its own planet
  const o = to * 3, end = {};
  if (flat) { end.T = new THREE.Vector3(CEN[o], CEN[o + 1], CEN[o + 2]); end.rad = RAD[to]; end.dist = RAD[to] * 1.7; end.dir = B3.clone().sub(end.T).normalize(); }
  else { end.T = new THREE.Vector3(); end.rad = 1; const wide = opt.card && !bodyCL.contains('reading') && layout !== 'theme'; end.dist = wide ? linkDist() : 1.62; end.dir = wide ? dirLL(...linkDir(to), new THREE.Vector3()) : B3.clone().normalize(); }
  end.pos = end.T.clone().addScaledVector(end.dir, end.dist);
  end.q = qToward(end.dir, new THREE.Quaternion()); end.up = new THREE.Vector3(0, 1, 0).applyQuaternion(end.q);
  const hs = flat ? Math.max(1, Math.min(6, span * 0.7)) : 1;
  const dur = flat ? 2150 + 950 * Math.min(1, span / 8) : 1950 + 950 * Math.min(1, span / 2.2);   // milliseconds: a short hop, and what the longest way across adds
  ride = { from: sel, to, t0: performance.now(), dur, p0: camera.position.clone(), up0: new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), look0: cam.T.clone(), end, hs, span, landed: false, opt };
  if (!opt.back) { trail.push(sel); if (trail.length > 40) trail.shift(); }
  buildRide(sel, to);
  HEAD.value = 0; rideMat.uniforms.uOp.value = 1;
  comet.visible = true; for (const p of tail) p.visible = true;
  const c = bColor(vb[to]);
  hud.querySelector('.rh-from').textContent = ref(sel); const tEl = hud.querySelector('.rh-to'); tEl.textContent = ref(to); tEl.style.color = c;
  hud.style.setProperty('--c', c); hudText.textContent = T[to]; hudText.classList.remove('on'); hudBar.style.width = '0%';
  hud.classList.add('on'); document.body.classList.add('riding');
  showBack();
  $('#live').textContent = `Travelling from ${ref(sel)} to ${ref(to)}`;
  App.emit('ride', { from: sel, to });
}
function endRideUI() { hud.classList.remove('on'); document.body.classList.remove('riding'); }
const glide = x => x * x * x * (x * (6 * x - 15) + 10);       // sets off softly, never rushes the middle, and comes to rest softly
function rideFrame(now) {
  const r = ride, u = Math.min(1, (now - r.t0) / r.dur);
  const wIn = sstep(0, 0.3, u), wOut = sstep(0.7, 1, u);
  const t = glide(Math.max(0, Math.min(1, (u - 0.05) / 0.85)));
  arcPt(r.from, r.to, t, RP); arcPt(r.from, r.to, Math.min(1, t + 0.12), RL);
  if (flat) RN.copy(YB); else RN.copy(RP).normalize();
  // the camera rides high over the point of light, higher for longer journeys, looking a little ahead
  const lift = (0.14 + 0.32 * Math.min(1, flat ? r.span / 6 : r.span / 2)) * r.hs * Math.sin(Math.PI * Math.min(1, t * 1.05));
  RQ.copy(RP).addScaledVector(RN, 0.1 * r.hs + lift);
  camera.position.copy(r.p0).lerp(RQ, wIn).lerp(r.end.pos, wOut);
  LK.copy(r.look0).lerp(RL, wIn).lerp(r.end.T, wOut);
  RU.copy(r.up0).lerp(RN, wIn * (1 - wOut)).lerp(r.end.up, wOut).normalize();
  camera.up.copy(RU); camera.lookAt(LK);
  camera.fov = 45;
  const tc = Math.min(1, t + 0.01);
  HEAD.value = tc;
  arcPt(r.from, r.to, tc, RP); comet.position.copy(RP);
  const cd = camera.position.distanceTo(RP);
  comet.scale.setScalar(Math.min(0.016 * r.hs, cd * 0.045) * (1 - wOut * 0.5));
  comet.material.opacity = 1 - wOut * 0.8;
  const spd = Math.sin(Math.PI * t);
  tail.forEach((p, k) => {
    const tk = tc - (k + 1) * (0.004 + 0.006 * spd);
    if (tk <= 0 || wOut > 0.6) { p.material.opacity = 0; return; }
    arcPt(r.from, r.to, tk, p.position); const f = 1 - k / tail.length;
    p.scale.setScalar(Math.min((0.002 + 0.006 * f) * r.hs, camera.position.distanceTo(p.position) * (0.004 + 0.014 * f))); p.material.opacity = 0.5 * f * (0.3 + 0.7 * spd);
  });
  rideMat.uniforms.uOp.value = 1 - wOut * 0.4;
  hudBar.style.width = (t * 100).toFixed(1) + '%';
  if (u > 0.3 && !hudText.classList.contains('on')) hudText.classList.add('on');
  if (!r.landed && u > 0.9) { r.landed = true; landBurst(r.to, flat ? Math.max(0.6, r.end.rad * 3) : 1); }
  if (u >= 1) {
    ride = null; camera.fov = 45; comet.visible = false; for (const p of tail) p.visible = false;
    cam.T.copy(r.end.T); cam.rad = r.end.rad; cam.dist = cam.tDist = r.end.dist; cam.q.copy(r.end.q);
    HEAD.value = 1;
    select(r.to, Object.assign({}, r.opt, { fly: false }));
    rideMat.uniforms.uOp.value = 0.6; showBack(); setTimeout(endRideUI, 350);
  }
}

App.rideTo = rideTo;
const lensMat = arcMat(0.5, 1.3, 0.22);
const lensMesh = new THREE.LineSegments(new THREE.BufferGeometry(), lensMat); scene.add(lensMesh);
// verse stars
const vGeo = new THREE.BufferGeometry();
const posAttr = new THREE.BufferAttribute(P, 3), toAttr = new THREE.BufferAttribute(TO, 3);
vGeo.setAttribute('position', posAttr); vGeo.setAttribute('aTo', toAttr);
vGeo.setAttribute('aColor', new THREE.BufferAttribute(COL, 3));
vGeo.setAttribute('aSize', new THREE.BufferAttribute(SZ, 1));
{ const f = new Float32Array(N * 4); for (let i = 0; i < N; i++) f.set([PH[i], GR[i], BK[i], ORD[i]], i * 4); vGeo.setAttribute('aFix', new THREE.BufferAttribute(f, 4)); }
const hiAttr = new THREE.BufferAttribute(HI, 1); hiAttr.setUsage(THREE.DynamicDrawUsage); vGeo.setAttribute('aHi', hiAttr);
const rdAttr = new THREE.BufferAttribute(RD, 1); vGeo.setAttribute('aRead', rdAttr);
const svAttr = new THREE.BufferAttribute(SV, 1); vGeo.setAttribute('aSaved', svAttr);
vGeo.setAttribute('aNum', new THREE.BufferAttribute(Float32Array.from(vv), 1));
const cenAttr = new THREE.BufferAttribute(CEN, 3), ROOM = new Float32Array(N * 2), roomAttr = new THREE.BufferAttribute(ROOM, 2);
const sendRoom = () => { for (let i = 0; i < N; i++) { ROOM[i * 2] = RAD[i]; ROOM[i * 2 + 1] = GAP[i]; } roomAttr.needsUpdate = true; }; sendRoom();   // radius and gap go to the graphics card as one
vGeo.setAttribute('aCen', cenAttr); vGeo.setAttribute('aRoom', roomAttr);
posAttr.setUsage(THREE.DynamicDrawUsage); cenAttr.setUsage(THREE.DynamicDrawUsage); roomAttr.setUsage(THREE.DynamicDrawUsage);
vGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);
const VU = {
  uTime: U.uTime, uScale: { value: 1000 }, uWorld: { value: 0.013 }, uReveal: { value: RM ? 2 : 0 }, uFocus: { value: 0 }, uMorph: { value: 0 },
  uCam: { value: new THREE.Vector3() }, uMask: { value: new Array(10).fill(1) }, uPrev: { value: -1 }, uLight: { value: 0 }, uFlat: { value: 0 }, uHeat: { value: 0 }
};
const look = makeLook(THREE, { vGeo, VU, N, sky: sky ? sky.texture : null }), LG = look.G;
for (const m of look.parts) scene.add(m);

// planets of glass (one per section and one per book), the central light, and the orbits
const paintBodies = () => { const c = new THREE.Color(); for (const m of [look.rooms, look.skins]) { for (let g = 0; g < 10; g++) m.setColorAt(g, c.set(GROUPS[g].c)); for (let b = 0; b < 66; b++) m.setColorAt(10 + b, c.set(bColor(b))); } for (const m of [look.rooms, look.skins]) m.instanceColor.needsUpdate = true; }; paintBodies();
const BM = new THREE.Matrix4(), BV = new THREE.Vector3(), BQ = new THREE.Quaternion(), BS = new THREE.Vector3();
function placeBodies(v) {
  const ws = v <= 1 ? sstep(0.4, 0.95, v) : 1 - sstep(1, 1.5, v), wb = sstep(1.45, 1.95, v), m = look.rooms;
  for (let g = 0; g < 10; g++) m.setMatrixAt(g, BM.compose(BV.fromArray(SECC[g]), BQ, BS.setScalar(Math.max(1e-4, SECR[g] * ws))));
  for (let b = 0; b < 66; b++) m.setMatrixAt(10 + b, BM.compose(BV.fromArray(BKC[b]), BQ, BS.setScalar(Math.max(1e-4, BKR[b] * wb))));
  m.instanceMatrix.needsUpdate = true; m.count = look.skins.count = wb > 0 ? 76 : 10; m.visible = look.skins.visible = v > 0.4;
}
const SUN = [[0, '#fff8e6', 1], [0.18, '#fbde8e', 0.9], [0.45, '#fa9f17', 0.28], [1, '#dc8b11', 0]];
const sunMap = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g2 = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, h, a] of SUN) { const t = toneHex(HUE, h); g2.addColorStop(at, `rgba(${[1, 3, 5].map(q => parseInt(t.slice(q, q + 2), 16)).join()},${a})`); } x.fillStyle = g2; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunMap(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
sun.visible = false; scene.add(sun);
const orbits = GROUPS.map((gr, g) => {
  const pts = []; for (let k = 0; k <= 160; k++) { const a = k / 160 * Math.PI * 2; pts.push(new THREE.Vector3(RING[g] * Math.cos(a), 0, -RING[g] * Math.sin(a))); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: gr.c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  l.visible = false; l.renderOrder = -1; scene.add(l); return l;
});


// ---------- another color for the sphere (colors.js), chosen in Settings ----------
// The sphere, its sky, its names and its links turn together; the theme islands keep their own colors
const hueCss = document.createElement('style'); document.head.append(hueCss);
App.setHue = id => {
  const to = schemeOf(id); if (to === HUE) return; HUE = to;
  const f = c => tone(to, c), h = x => toneHex(to, x);
  look.dye(f); sky?.dye(f); atmo.material.uniforms.uLow.value.set(...f(HAZE[0])); atmo.material.uniforms.uTop.value.set(...f(HAZE[1]));
  GROUPS.forEach((gr, k) => { gr.c = h(WORDS[k]); GC[k].set(h(GOLDS[k])); orbits[k].material.color.set(gr.c); });
  AMBER.set(h('#ff8a1c')); PALE.set(h('#fee8ab')); GOLD.set(h('#f59e26')); [hidMat.uniforms.uRed.value, hidMat.uniforms.uGreen.value, hidMat.uniforms.uBlue.value] = f([0.550, 0.261, 0.072]);
  sun.material.map.dispose(); sun.material.map = sunMap(); paintBodies();
  for (let i = 0; i < N; i++) { const c = GC[groupOf[vb[i]]], j = JIT[i]; COL[i * 3] = c.r * j; COL[i * 3 + 1] = c.g * j; COL[i * 3 + 2] = c.b * j; }
  vGeo.attributes.aColor.needsUpdate = true; App.emit('hue', to.id); buildThread(); buildSel(); buildLens();
  hueCss.textContent = to.c ? `#bHome{background:linear-gradient(180deg,${h('#fbdb82')},${h('#fba73d')});color:${h('#221600')}}#ftag{background:${h('#fde39a')};color:${h('#221600')}}.lb.x.far span{color:${h('#ebb273')};border-color:${h('#c87e10')}}.lb.x.far i{border-color:${h('#b8761d')}}
    body :is(#stage,#labels,#facing,#caption,.brand){--gold:${h('#f59e26')}}@media (hover:hover) and (pointer:fine){#bHome:hover{background:linear-gradient(180deg,${h('#fee5a3')},${h('#fdb460')})}#facing:hover b{color:${h('#fbdb82')}}}` : '';
  document.querySelectorAll('#legend .lg').forEach((el, k) => el.style.setProperty('--c', GROUPS[k].c));
  bandCache = null; document.querySelectorAll('.lb').forEach(el => { el._t = null; });            // names and links on the sphere are written anew
  if (cardAt >= 0) showCard(cardAt, cAll); drawRibbon();
};

let composer = null, bloom = null;
if (!App.no3d)
try {
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.44, 0.45, 0.6);
  // one bad pixel must stay one pixel: only sound values reach the glow, whose blur would make it screen-wide
  const hp = bloom.materialHighPassFilter, sound = 'vec4 texel = clamp( texture2D( tDiffuse, vUv ), 0.0, 60.0 );'; hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', sound);
  composer.addPass(bloom); composer.addPass(new OutputPass());
} catch (e) { console.warn('bloom off', e); composer = null; }

// ---------- camera ----------
const HOME = { lon: 0.9, lat: 0.44 };                       // Genesis 1:1 leans toward you
const cam = { lon: HOME.lon, lat: HOME.lat, dist: RM ? 3.2 : 7.5, tDist: 3.2, vYaw: 0, vPitch: 0, T: new THREE.Vector3(), rad: 1, q: new THREE.Quaternion() };
// the camera turns freely (a quaternion, no fixed pole), so Genesis 1:1 and Revelation 22:21 can face you straight on
const QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), CD = new THREE.Vector3(), CU = new THREE.Vector3(), CR = new THREE.Vector3(), MX = new THREE.Matrix4(), YB = new THREE.Vector3(0, 1, 0);
const dirLL = (lon, lat, out) => out.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
const camDir = out => out.set(0, 0, 1).applyQuaternion(cam.q);
function qUpright(d, out) { MX.lookAt(d, ORIGIN0, YB); return out.setFromRotationMatrix(MX); }
// the orientation that faces along d: upright away from the poles, the smallest turn near them
function qToward(d, out) {
  camDir(CD); QA.setFromUnitVectors(CD, d).multiply(cam.q);
  const w = sstep0(0.9, 0.985, Math.abs(d.y)); qUpright(d, out);
  return w > 0 ? out.slerp(QA, w) : out;
}
function turn(yaw, pitch) {
  CU.set(0, 1, 0).applyQuaternion(cam.q); CR.set(1, 0, 0).applyQuaternion(cam.q);
  QA.setFromAxisAngle(CU, -yaw); QB.setFromAxisAngle(CR, -pitch); cam.q.premultiply(QA).premultiply(QB).normalize();
}
// away from the poles the view slowly rights itself, so book bands read level
function rightUp(rate) { camDir(CD); const w = 1 - sstep0(0.88, 0.97, Math.abs(CD.y)); if (w > 0) cam.q.slerp(qUpright(CD, QB), Math.min(1, rate * w)); }
const O3 = new THREE.Vector3(), ORIGIN0 = new THREE.Vector3();
const bodyCL = document.body.classList;
const sstep0 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
qUpright(dirLL(cam.lon, cam.lat, new THREE.Vector3()), cam.q);
const homeDist = () => Math.max(3.2, 1.12 / Math.sin(Math.atan(Math.tan(THREE.MathUtils.degToRad(22.5)) * innerWidth / innerHeight)));
const solarDist = () => Math.min(60, 8.2 / Math.sin(Math.min(THREE.MathUtils.degToRad(22.5), Math.atan(Math.tan(THREE.MathUtils.degToRad(22.5)) * innerWidth / innerHeight))));
const minD = () => cam.rad > 0.01 ? cam.rad + 0.06 * Math.max(cam.rad, 0.3) : 0.3;
const maxD = () => flat || SP.to > 0 ? 64 : 8;
const zoomTo = f => { cam.tDist = Math.max(minD(), Math.min(maxD(), cam.rad + (cam.tDist - cam.rad) * f)); };
let tween = null;
// The sphere rests when nobody touches it: after a few quiet seconds its twinkle and flow slow to a stop, and then nothing is
// drawn at all until something wakes it. A touch, a key, a new verse or any change to the view wakes it on the very next frame.
const REST_AFTER = 6000, SETTLE = 1.6;                       // milliseconds of quiet, then seconds to slow down
let wokeAt = performance.now(), pace = 1, resting = false;   // pace: 1 in full motion, 0 at rest
function wake() {
  wokeAt = performance.now(); if (!resting) return;
  resting = App.resting = false; document.body.classList.remove('resting'); last = wokeAt; requestAnimationFrame(frame);
}
App.wake = wake; App.resting = false;
const VO = { x: 0, y: 0 };
let W = 1, H = 1;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clampLat = l => Math.max(-1.42, Math.min(1.42, l));
function flyTo(lon, lat, dist, dur, T, rad) {
  wake(); if (T) cam.rad = rad ?? cam.rad; const toT = (T || cam.T).clone();
  const d = dirLL(lon, lat, new THREE.Vector3()), ang = Math.acos(Math.max(-1, Math.min(1, camDir(CD).dot(d))));
  tween = { t0: performance.now(), dur: RM ? 1 : (dur || 900 + ang * 700), f: { q: cam.q.clone(), dist: cam.dist, T: cam.T.clone() }, t: { q: qToward(d, new THREE.Quaternion()), dist, T: toT }, hop: flat || cam.rad !== 1 ? 0 : Math.min(1.4, ang * 0.55) * Math.max(0, 1 - (Math.min(dist, cam.dist) - 1) / 3) };
  cam.vYaw = cam.vPitch = 0;
}
const flyVerse = (i, dist, dur) => {
  if (!flat) return flyTo(LON[i], LAT[i], dist ?? Math.min(Math.max(cam.dist, 1.45), 1.75), dur, O3, 1);
  const o = i * 3, r = RAD[i], dx = P[o] - CEN[o], dy = P[o + 1] - CEN[o + 1], dz = P[o + 2] - CEN[o + 2], l = Math.hypot(dx, dy, dz) || 1;
  flyTo(Math.atan2(dz, dx), Math.asin(dy / l), r * Math.min(Math.max(dist ?? 1.7, 1.4), 3), dur, new THREE.Vector3(CEN[o], CEN[o + 1], CEN[o + 2]), r);
};
// look at a verse and where its links lead: the whole globe, turned so that the lines run across it and not straight at you
const linkDir = i => [LON[i] - (W <= 700 ? 0.42 : 0.55) * (LAT[i] > 1.2 || LAT[i] < -1.2 ? 0.3 : 1), LAT[i] * 0.86 + 0.08];
const linkDist = () => homeDist() * (W <= 700 ? 1.0 : 0.97);
const flyLinks = (i, dur) => { if (flat || layout === 'theme') return flyVerse(i, undefined, dur); const [lo, la] = linkDir(i); flyTo(lo, la, linkDist(), dur, O3, 1); };
// look at a run or set of verses: on the sphere by direction, among the planets by their centre
function flyCentroid(list, sphereDist) {
  let x = 0, y = 0, z = 0, n = 0; for (const i of list) { x += P[i * 3]; y += P[i * 3 + 1]; z += P[i * 3 + 2]; n++; } if (!n) return;
  if (!flat) { const l = Math.hypot(x, y, z); if (l / n > 0.25) flyTo(Math.atan2(z, x), Math.asin(y / l), sphereDist, undefined, O3, 1); return; }
  const c = new THREE.Vector3(x / n, y / n, z / n); let r = 0; for (const i of list) r = Math.max(r, Math.hypot(P[i * 3] - c.x, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.z));
  flyTo(cam.lon, Math.max(0.35, Math.min(cam.lat, 0.9)), Math.max(0.5, r * 2.6), undefined, c, 0);
}
const range = (a, n) => ({ *[Symbol.iterator]() { for (let i = a; i < a + n; i++) yield i; } });
Object.assign(App, { flyTo, flyVerse, flyCentroid, cam });

let refit = false, fitted = '';
function resize() {
  wake(); refit = false;
  W = innerWidth; H = innerHeight; const fit = [W, H, DPR].join(); if (fit === fitted) return; fitted = fit;
  renderer.setPixelRatio(DPR); renderer.setSize(W, H, false);
  if (composer) { composer._pixelRatio = DPR; composer.setSize(W, H); }
  camera.aspect = W / H;
  RIB.uRes.value.set(W * DPR, H * DPR); RIB.uDPR.value = DPR;
  VU.uScale.value = H * DPR / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  drawRibbon();
}

// ---------- state: selection, focus, read ----------
let sel = -1, focus = null, journey = null;
const view = App.view = { arcs: true, thread: false, labels: true, bloom: true, fly: true, way: 'out', linkSecs: 2 };   // way: links around the globe ('out'), through it ('in'), or 'both'
const mask = new Array(10).fill(1);
let readAt = -1;
function applyHi() {
  wake();
  HI.fill(0);
  if (focus) for (const i of focus.set) HI[i] = 1;
  if (sel >= 0) {
    if (layout !== 'theme') { const C = CH[chOf[sel]]; for (let k = C.s; k < C.s + C.n; k++) HI[k] = Math.max(HI[k], 0.62); }
    for (let o = off[sel]; o < off[sel + 1]; o++) for (let k = xt[o]; k <= xt[o] + xs[o] && k < N; k++) HI[k] = Math.max(HI[k], 1.25);
    HI[sel] = 2.6;
  }
  if (readAt >= 0 && readAt !== sel) HI[readAt] = Math.max(HI[readAt], 2.1);
  hiAttr.needsUpdate = true;
}
function buildSel() {
  if (sel < 0) return;
  const C = CH[chOf[sel]], pa = chGeo.attributes.position;
  for (let k = 0; k < C.n; k++) for (let q = 0; q < 3; q++) pa.array[k * 3 + q] = P[(C.s + k) * 3 + q] * 1.003;
  pa.needsUpdate = true; chGeo.setDrawRange(0, C.n); chGeo.computeBoundingSphere();
  chMat.color.set(bColor(vb[sel]));
  const list = []; for (let o = off[sel]; o < off[sel + 1]; o++) list.push([sel, xt[o], xv[o]]);
  for (const [ot] of quoteOf.get(sel) || []) list.push([sel, ot, 1e6]);
  // the strongest links get lines; the card lists each link, lines or not
  const seen = new Set(), str = []; list.sort((a, b) => b[2] - a[2]);
  for (const [, b, w] of list) { if (seen.has(b) || seen.size >= 24) continue; A3.fromArray(P, sel * 3); B3.fromArray(P, b * 3); if (A3.distanceToSquared(B3) < 1e-4) continue; seen.add(b); str.push(w); }
  const inn = [], out = [], rank = linkOrder(str); let k = 0; LINK.at = new Map([...seen].map((b, j) => [b, rank[j]]));
  for (const b of flat ? [] : seen) {                        // among the planets no lines are drawn: from planet to planet they could cross into the shape of a star
    const ph = (k * 0.137) % 1, m = 64, rk = rank[k++]; A3.fromArray(P, sel * 3); B3.fromArray(P, b * 3);
    // neighbours on the surface need no way through: there is nothing between them
    if (view.way !== 'out' && (view.way === 'in' || A3.dot(B3) < 0.955)) { const u = A3.clone(), v = B3.clone(); inn.push({ pts: Array.from({ length: m + 1 }, (_, q) => through(u, v, q / m, new THREE.Vector3())), col: AMBER, ph, rank: rk }); }
    if (view.way !== 'in') out.push({ pts: beamPts(sel, b, m), col: PALE, ph, rank: rk });
  }
  for (const x of new Set([inMesh.geometry, outMesh.geometry])) if (x !== NOGEO) x.dispose();
  inMesh.geometry = inn.length ? ribbons(inn) : NOGEO; outMesh.geometry = hidMesh.geometry = out.length ? ribbons(out) : NOGEO;
  App.beamTargets = [...seen]; App.beamLands = () => App.beamTargets.map(b => { const r = LINK.at.get(b); return (r[0] + r[1]) * LINK.secs; });   // seconds from the start until each is reached
}
function buildLens() {
  lensMesh.geometry.dispose();
  if (flat || !focus || (!focus.path && !focus.arcs)) { lensMesh.geometry = new THREE.BufferGeometry(); return; }
  const list = focus.arcs ? focus.arcs : focus.path.slice(0, 600).map((v, k, a) => k ? [a[k - 1], v] : null).filter(Boolean);
  lensMesh.geometry = arcGeo(list, focus.arcs ? 28 : 24, GOLD);
  lensMat.uniforms.uBase.value = focus.arcs ? 0.16 : 0.45; lensMat.uniforms.uPulse.value = focus.arcs ? 0.8 : 1.3;
}
let hashAt = -1e9;
function select(i, opt = {}) {
  if (i < 0 || i >= N || morph) return;
  const prev = sel, chChanged = sel < 0 || chOf[sel] !== chOf[i];
  App.emit('picked', { i, prev, opt });                       // for the sound: before the work of drawing, so that it answers at once
  sel = i; App.sel = i; readAt = -1; if (opt.fly !== false) ripple(V3.fromArray(P, i * 3));
  applyHi(); buildSel(); chLine.visible = layout !== 'theme';
  LINK.uGrow.value = 0; growAt = Infinity;
  // on the sphere a verse opens in a small card beside the globe, so its links stay in sight; Read opens the page
  const card = !!opt.card && !SOLO && !App.no3d && !document.body.classList.contains('reading');
  if (opt.fly !== false) { if ((card || opt.links) && !opt.near) flyLinks(i, opt.dur); else flyVerse(i, opt.dist, opt.dur); }
  growAt = performance.now() + (opt.fly === false || !tween ? 0 : Math.max(350, tween.dur * 0.55));   // its links shoot out once the globe has nearly turned to it, so the strongest is seen to land
  if (card) showCard(i); else { hideCard(); if (opt.open !== false) openReader(true); }
  renderReader(chChanged, opt);
  // a verse someone opens gets its own step for the Back button; tours, listening and quick steps share one
  // the address holds the verse only while the reading box shows it, so opening the site again never brings the box up by itself
  if (document.body.classList.contains('reading') || card) try {
    const same = location.hash.slice(1) === slug(i), now = performance.now(), st = { own: 1, card: card ? 1 : 0 }, auto = same || opt.link || opt.quiet || opt.open === false || journey || path || App.speaking || now - hashAt < 900;
    if (!same) hashAt = now;
    if (!same || !history.state?.own || history.state.card !== st.card) history[auto ? 'replaceState' : 'pushState'](st, '', '#' + slug(i));
  } catch (e) {}
  drawRibbon();
  if (!(opt.quiet && App.voices?.on)) $('#live').textContent = `${ref(i)}. ${T[i]}`;       // a screen reader stays silent while a recording plays
  if (sideName === 'books' && bookView >= 0 && bookView !== vb[i]) renderSide();
  App.emit('select', { i, prev, chChanged, quiet: !!opt.quiet });
}
function clearSel() {
  sel = -1; App.sel = -1; hideCard(); applyHi(); chLine.visible = false; drawRibbon();
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
}
function setFocus(f) {
  const was = focus?.key;
  focus = f && f.set && f.set.length ? f : null; App.focus = focus;
  VU.uFocus.value = focus ? 1 : 0; applyHi(); buildLens(); drawRibbon();
  const el = $('#focus');
  el.classList.toggle('on', !!focus);
  if (focus) $('#focusT').innerHTML = focus.label;
  if (!focus || focus.key !== 'search') { if (qIn.value && (!focus || focus.key !== 'search')) { /* keep text */ } }
  if (focus && focus.fly !== false) {
    // look at the densest part of the highlighted set
    flyCentroid(focus.set, Math.max(cam.dist, 2.4));
  }
  if (was !== focus?.key) App.emit('focusChanged', { key: focus?.key, was });
}
function clearFocus(key) { if (!key || (focus && focus.key === key)) { const k = focus?.key; setFocus(null); App.emit('focusCleared', k); } }
$('#focusX').onclick = () => { if (focus?.key === 'search') { qIn.value = ''; runSearch(); } else clearFocus(); };
App.setReadChapters = (set, heat) => { RD.fill(0); for (const ci of set) { const C = CH[ci]; if (C) RD.fill(heat ? Math.max(0.04, heat(ci)) : 1, C.s, C.s + C.n); } rdAttr.needsUpdate = true; drawRibbon(); };
App.setSaved = list => { SV.fill(0); for (const i of list) if (i >= 0 && i < N) SV[i] = 1; svAttr.needsUpdate = true; };
App.setHeat = on => { App.heat = on; wake(); };
// a caption over the sphere, for the verse of the day
App.showCaption = (r, t, col, ms = 9000) => { wake(); $('#hint').classList.remove('on'); capR.textContent = r; capR.style.color = col || ''; capT.textContent = t; capBar.style.width = '0'; capEl.classList.add('on'); clearTimeout(App._capT); App._capT = setTimeout(() => { if (!journey && !path) { capEl.classList.remove('on'); wake(); } }, ms); };
App.on('userSelect', () => { if (!journey && !path) capEl.classList.remove('on'); });
App.setLight = on => { App.light = on; wake(); };
Object.assign(App, { select, clearSel, setFocus, clearFocus, applyHi, sel: -1 });

// ---------- the card: a verse, its words, and where it leads ----------
const cardEl = $('#card'), cBody = $('#cBody'); let cAll = false, cardAt = -1;
function showCard(i, all) {
  cAll = !!all; cardAt = i; const n = off[i + 1] - off[i], q = quoteOf.get(i) || [], seen = new Set(), rows = [];
  const add = (v, sp, note) => { if (seen.has(v)) return; seen.add(v); rows.push(`<button class="xr" data-i="${v}"><span class="rf" style="color:${bColor(vb[v])}">${esc(refR(v, sp))}${note ? ` <small>${note}</small>` : ''}</span>${T[v] ? esc(T[v]) : 'Verse omitted in the BSB.'}</button>`); };
  for (const [ot, sp] of q) add(ot, sp, 'quoted or echoed here');
  Array.from({ length: n }, (_, k) => off[i] + k).sort((a, b) => xv[b] - xv[a]).forEach(o => add(xt[o], xs[o]));
  $('#cGrp').innerHTML = `<i style="--c:${bColor(vb[i])}"></i>${esc(GROUPS[groupOf[vb[i]]].n)}`; $('#cRef').textContent = ref(i);
  const show = cAll ? rows : rows.slice(0, 8), had = cBody.contains(document.activeElement);
  cBody.innerHTML = `<p class="cv">${T[i] ? esc(T[i]) : 'Verse omitted in the BSB.'}</p>
    <div class="cacts"><button class="chip gold" data-do="read" aria-label="Read the full page from ${esc(ref(i))}">Read here</button><button class="chip" data-do="listen">Listen</button><button class="chip" data-do="study">Study</button></div>
    ${words.small(i)}
    ${rows.length ? `<div class="sec"><span><b>It leads to</b> · ${rows.length}</span><span>tap one to go there</span></div>
    <div class="seg way" role="group" aria-label="Show the links"><button data-way="out">Around</button><button data-way="in">Through</button><button data-way="both">Around and through</button></div>
    ${show.join('')}${rows.length > show.length ? `<button class="xmore" data-do="all">Show all ${rows.length}</button>` : ''}` : '<div class="sec"><span>No cross-references recorded for this verse</span></div>'}`;
  if (had) $('#cRef').focus({ preventScroll: true });
  words.onCard(); wayLit(); if (!all) cBody.scrollTop = 0; cardEl.classList.add('on'); cardEl.inert = false; document.body.classList.add('card');
}
function hideCard() { if (cardAt < 0) return; cardAt = -1; cardEl.classList.remove('on'); cardEl.inert = true; document.body.classList.remove('card'); }
const wayLit = () => { const w = cardEl.querySelector('.way'); if (w) w.hidden = flat; cardEl.querySelectorAll('[data-way]').forEach(b => b.setAttribute('aria-pressed', b.dataset.way === view.way)); };
cardEl.addEventListener('click', e => {
  const w = e.target.closest('[data-way]'), d = e.target.closest('[data-do]')?.dataset.do, r = e.target.closest('[data-i]');
  if (w) { view.way = w.dataset.way; wayLit(); buildSel(); growAt = performance.now(); LINK.uGrow.value = 0; wake(); }
  else if (d === 'all') showCard(cardAt, true);
  else if (d === 'close') { clearSel(); App.emit('userSelect'); }
  else if (d === 'listen') App.extra?.startListen(cardAt);
  else if (d === 'read') App.readHere(cardAt);
  else if (d) { const i = cardAt; App.emit('userSelect'); select(i, { pick: true, dist: 1.75 }); App.page.study(true); }
  else if (r) { App.emit('tapVerse', { i: +r.dataset.i, link: true }); App.emit('userSelect'); rideTo(+r.dataset.i, { card: true }); }
});
Object.assign(App, { hideCard, showCard, links: { in: inMesh, out: outMesh }, verseOn, look: LG, posOf: i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], pointOf: i => { V3.fromArray(P, i * 3).project(camera); return [(V3.x + 1) / 2 * W, (1 - V3.y) / 2 * H]; } });

// ---------- layout morph ----------
let morph = null, want = 'canon';                              // want: the arrangement last asked for; its button lights at once
const showLay = name => { want = name; document.querySelectorAll('[data-lay]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lay === name)); };
async function setLayout(name) {
  showLay(name);
  if (morph) return;                                           // endMorph goes on to what was asked for meanwhile
  if (name === layout) { SP.pending = null; return; }
  if (SP.v > 0.001 || SP.to > 0) { SP.pending = name; setSpread(0); return; }
  if (name === 'theme') { try { await loadThemes(); } catch (e) { toast('The themes couldn’t load. Check your connection and try again.', 5000); if (want === name) showLay(morph ? morph.name : layout); return; } if (morph || want !== name) return; }
  TO.set(LAY[name]); toAttr.needsUpdate = true;
  morph = { t0: performance.now(), dur: RM ? 1 : 2600, name };
  stopJourney();
  const tags = { chron: 'Every chapter, placed where it most likely belongs in history. Dates: most scholars today, except where the text gives its own count. Order: International Standard Bible Encyclopedia, 1915.', theme: 'Verses gathered by topic. Topics: The New Topical Text Book, 1897. Headings: William Evans. The sorting is our own.' };
  if (tags[name]) toast(tags[name], 7000);
  App.emit('layoutStart', name);
  if (name === 'theme' && sel < 0) flyTo(HOME.lon, HOME.lat, homeDist(), 2400, O3, 1);   // the great doctrines face you first
}
function endMorph() {
  layout = morph.name; App.layout = layout; morph = null;
  P.set(TO); posAttr.needsUpdate = true; VU.uMorph.value = 0;
  calcLL(); buildThread(); buildSel(); buildLens();
  chLine.visible = sel >= 0 && layout !== 'theme'; applyHi();
  if (sel >= 0) (cardAt >= 0 ? flyLinks : flyVerse)(sel, cardAt >= 0 ? undefined : Math.max(1.7, Math.min(cam.dist, 2.4)));
  else flyTo(cam.lon, cam.lat, Math.max(cam.dist, homeDist()), undefined, O3, 1);
  App.emit('layout', layout);
  if (want !== layout) setLayout(want);
}
document.querySelectorAll('[data-lay]').forEach(b => b.onclick = () => setLayout(b.dataset.lay));
App.setLayout = setLayout; App.layout = layout;

// ---------- spreading the sphere into a solar system ----------
const spreadIn = $('#spread'), spreadTicks = [...document.querySelectorAll('#cosmos .ticks span')];
function showSpread() {
  if (!SP.held) spreadIn.value = SP.to; const k = Math.round(SP.to);
  spreadTicks.forEach((t, j) => t.classList.toggle('on', j === k));
  spreadIn.setAttribute('aria-valuetext', ['One sphere', 'A planet per section', 'A planet per book'][k]);
  $('#gather').setAttribute('aria-disabled', SP.to === 0);      // nothing to gather: the button steps back
}
function setSpread(to, fromSlider) {
  if (morph) { showSpread(); return; }
  to = Math.max(0, Math.min(2, to));
  const was = SP.to; SP.to = to; SP.moving = true; stopJourney();
  if (Math.round(to) !== Math.round(was)) App.emit('spreadStop', Math.round(to));
  if (ride) ride.t0 = -1e9;
  showSpread();
  if (to === 0 && was > 0) flyTo(cam.lon, Math.min(Math.max(cam.lat, 0.3), 0.7), homeDist(), 2200, O3, 1);
  else if (to > 0 && (was === 0 || !fromSlider)) flyTo(cam.lon, 0.62, solarDist() * (to < 1.5 ? 0.92 : 1), 2400, O3, 0);
}
function settleSpread() {
  SP.moving = false; flat = SP.v > 0.001;
  if (!flat) { P.set(LAY[layout]); CEN.fill(0); RAD.fill(1); GAP.set(GAP0); posAttr.needsUpdate = cenAttr.needsUpdate = true; sendRoom(); calcLL(); }
  buildThread(); buildSel(); buildLens(); wayLit(); bandCache = null;
  if (SP.pending) { const n = SP.pending; SP.pending = null; setLayout(n); }
  App.emit('spread', SP.v);
}
spreadIn.addEventListener('input', () => setSpread(+spreadIn.value));      // from the keyboard or a screen reader: one stop at a time
// A finger or the mouse can take the slider anywhere along it: the knob, the line or the words under it. The sphere follows while
// it is held, and on letting go it settles on a stop: the nearest one, leaning to the side you were heading for.
const slide = $('#cosmos .cz'); let held = null;
const slideAt = e => { const r = spreadIn.getBoundingClientRect(), k = 11; return Math.max(0, Math.min(2, (e.clientX - r.left - k) / Math.max(1, r.width - 2 * k) * 2)); };
slide.addEventListener('pointerdown', e => {
  if (held || e.button > 0) return;
  held = { id: e.pointerId, x: e.clientX, from: SP.to, at: SP.to, moved: false }; SP.held = true;
  try { slide.setPointerCapture(e.pointerId); } catch (_) {}
  spreadIn.focus({ preventScroll: true });
});
slide.addEventListener('pointermove', e => {
  if (!held || e.pointerId !== held.id) return;
  if (!held.moved && Math.abs(e.clientX - held.x) < 4) return;
  held.moved = true; held.at = slideAt(e); spreadIn.step = 'any'; spreadIn.value = held.at; setSpread(held.at, true);
});
function letGo(e, keep) {
  if (!held || e.pointerId !== held.id) return; const h = held; held = null; SP.held = false; spreadIn.step = 1;
  const v = keep ? h.at : h.moved ? slideAt(e) : Math.round(slideAt(e));
  setSpread(Math.round(v + (h.moved ? Math.max(-0.25, Math.min(0.25, v - h.from)) : 0)));
}
slide.addEventListener('pointerup', e => letGo(e)); for (const ev of ['pointercancel', 'lostpointercapture']) slide.addEventListener(ev, e => letGo(e, true));
$('#gather').onclick = () => setSpread(0);
Object.assign(App, { setSpread });
Object.defineProperty(App, 'spread', { get: () => SP.to });
showSpread();

// ---------- reader ----------
const rBody = $('#rBody');
// who made what: STEPBible, OpenBible.info and Theographic ask for their name with a link, and the licence
const out = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`, by = (sa = '') => out(`https://creativecommons.org/licenses/by${sa ? '-sa' : ''}/4.0/`, `CC BY${sa} 4.0`);
App.out = out;
App.credit = { step: out('https://www.stepbible.org', 'STEPBible'), stepBy: `${out('https://www.stepbible.org', 'STEPBible.org')} (${by()})`, open: `${out('https://www.openbible.info/labs/cross-references/', 'OpenBible.info')} (${by()})`, theographic: `${out('https://github.com/robertrouse/theographic-bible-metadata', 'Theographic Bible Metadata')} (${by('-SA')})` };
rBody.innerHTML = `<div class="chap" id="rChap"></div><p class="credit">Scripture and headings: ${out('https://berean.bible', 'Berean Standard Bible')}, public domain, release ${esc(SOURCE.version)} of ${esc(SOURCE.released)}. Every verse was checked against the publisher’s release on ${esc(SOURCE.checked)}. Cross-references: ${App.credit.open}. Hebrew, Greek and grammar: Berean Bible translation tables, public domain. Word meanings and dictionary: ${App.credit.stepBy}, shortened by us. Recordings: Bob Souer, Barry Hays and Jordan Gilbert, public domain, from openbible.com. People, events and places: ${App.credit.theographic}, with descriptions from Easton’s Bible Dictionary, 1897. Quotations found by shared wording. Topics: The New Topical Text Book, 1897; headings after William Evans, sorted by us.</p>`;
let xAll = false;
function openReader(on) {
  if (SOLO || (!on && App.no3d)) return;                       // with 3D off the page is home
  const was = document.body.classList.contains('reading');
  if (was && !on) page.leaving();
  document.body.classList.toggle('reading', on); if (!on) document.body.classList.remove('focusread', 'study');
  if (on && !was) App.beside?.fill();
  if (was !== on) page.opened(on);
}
App.openReader = openReader;
const cleanAddress = () => { if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} };
const closeBox = () => { const back = sel >= 0 && page.picked >= 0 && !journey && !path; openReader(false); if (!document.body.classList.contains('reading')) { cleanAddress(); if (back && !App.no3d && !SOLO) { showCard(sel); flyLinks(sel); if (document.activeElement === document.body) $('#cRef').focus({ preventScroll: true }); } } };
const page = makePage(App, { select, renderTop, jump });
// from the page: glide there when the sphere is in view, turn straight to it when the page covers it
function jump(i, opt = {}) {
  if (!page.covers()) { rideTo(i, { ...opt, dist: Math.min(cam.dist, 1.75) }); return; }
  if (sel >= 0 && i !== sel) { trail.push(sel); if (trail.length > 40) trail.shift(); }
  select(i, opt); showBack();
}
function renderReader(chChanged, opt) {
  if (sel < 0 || SOLO) return;
  $('#reader').style.setProperty('--c', bColor(vb[sel]));
  page.show(sel, { fresh: chChanged, quiet: opt.quiet, pick: opt.pick ?? !(chChanged && sel === CH[chOf[sel]].s) });
}
function renderTop() {
  const i = sel, gcol = bColor(vb[i]);
  const nx = off[i + 1] - off[i];
  const xr = [];
  for (let o = off[i]; o < off[i + 1]; o++) xr.push(`<button class="xr" data-i="${xt[o]}"><span class="rf" style="color:${bColor(vb[xt[o]])}">${esc(refR(xt[o], xs[o]))}</span>${esc(clip(T[xt[o]] || '', 120))}</button>`);
  let qb = '';
  if (quoteOf.has(i)) qb += `<div class="qbox"><div class="k">Quotes or echoes the Old Testament</div>${quoteOf.get(i).map(([ot, sp]) => `<button data-i="${ot}"><b>${esc(refR(ot, sp))}</b>${esc(clip(T[ot], 170))}</button>`).join('')}</div>`;
  if (quotedBy.has(i)) qb += `<div class="qbox"><div class="k">Quoted or echoed in the New Testament</div>${quotedBy.get(i).map(nt => `<button data-i="${nt}"><b>${esc(ref(nt))}</b>${esc(clip(T[nt], 170))}</button>`).join('')}</div>`;
  $('#rTop').innerHTML = `<div class="card" style="--c:${gcol}">${words.verse(i)}
    <div class="meta"><span>${esc(ref(i))} · BSB</span><span class="acts">${App.cardActions ? App.cardActions(i) : ''}<button class="chip" data-act="copy">Copy</button></span></div>
    <div id="rCardX">${App.cardExtra ? App.cardExtra(i) : ''}</div></div>
    ${words.section()}
    ${App.tagsHtml ? App.tagsHtml(i) : ''}${App.topicsHtml ? App.topicsHtml(i) : ''}
    ${qb}
    ${nx ? `<div class="sec"><span><b>Cross-references</b> · ${nx}</span><span>${page.covers() ? 'tap one to open it' : 'tap one to go there'}</span></div>${xr.slice(0, xAll ? 99 : 5).join('')}${nx > 5 && !xAll ? `<button class="xmore" data-act="xall">Show all ${nx}</button>` : ''}` : `<div class="sec"><span><b>Cross-references</b> · none recorded</span></div>`}`;
  words.fill(i); words.moved();
}
// the Hebrew and Greek behind the words
const words = App.words = makeWords(App, { setFocus, openReader, page });
App.pairs = initPairs(App, { page, words, select });
initHeads(App);
$('#reader').addEventListener('click', async e => {
  const act = e.target.closest('[data-act]');
  if (act) {
    const a = act.dataset.act;
    if (a === 'xall') { xAll = true; renderTop(); return; }
    if (a === 'copy') { App.copyVerse(sel); return; }
    App.emit('action', { a, el: act, i: sel, e }); return;
  }
  const tg = e.target.closest('[data-person],[data-place]');
  if (tg) { App.emit(tg.dataset.person ? 'openPerson' : 'openPlace', +(tg.dataset.person ?? tg.dataset.place)); return; }
  if (e.target.closest('textarea,input,form')) return;
  const t = e.target.closest('[data-i]');
  if (!t) return;
  xAll = false; App.emit('userSelect');
  if (t.closest('#rChap')) select(+t.dataset.i, { pick: true, dist: Math.min(cam.dist, 1.75) }); else jump(+t.dataset.i, { pick: true });
});
$('#rClose').onclick = closeBox;
// the reading as the whole page, or beside the sphere on a wide screen. A phone has only the whole page
App.full = on => { if (document.body.classList.contains('focusread') === on) return; const go = () => { document.body.classList.toggle('focusread', on); page.cover(); }; document.body.classList.contains('reading') ? page.steady(go) : go(); };
$('#rFocus').onclick = () => App.full(!document.body.classList.contains('focusread'));
// a verse was chosen on the sphere: drop straight into the reading, on that verse
App.readHere = i => { App.emit('userSelect'); App.full(true); select(i, { pick: true, dist: 1.75 }); setTimeout(() => $('#rHead')?.focus({ preventScroll: true }), 60); };
$('#bHere').onclick = () => { if (sel >= 0) App.readHere(sel); };
$('#rMenu').onclick = () => openSide('mine');
let toastT;
function toast(m, ms = 2200) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
App.toast = toast;
App.copyVerse = async i => {
  if (!T[i]) { toast(`${ref(i)} is not in the BSB, so there are no words to copy`, 3500); return; }
  try { await navigator.clipboard.writeText(`“${T[i]}” ${ref(i)} (BSB)`); toast('Copied ' + ref(i)); } catch (e) { toast('Copy is blocked here'); }
};

// ---------- reading on the sphere ----------
// follow along: as you scroll a chapter, the verse at your reading line lights up on the sphere and the view drifts to it
let userScroll = 0, followT = 0;
App.readAt = () => readAt;
for (const ev of ['touchstart', 'wheel', 'pointerdown', 'keydown']) rBody.addEventListener(ev, () => { userScroll = performance.now(); }, { passive: true });
let readQ = 0;
rBody.addEventListener('scroll', () => {
  if (readQ || performance.now() - userScroll > 1200 || App.speaking || ride) return;
  readQ = requestAnimationFrame(() => {
    readQ = 0; const pr = rBody.getBoundingClientRect(), line = pr.top + pr.height * (App.beside?.line(rBody) ?? 0.3);
    let best = null;
    for (const p of $('#rChap').querySelectorAll('.v')) { const r = p.getBoundingClientRect(); if (r.bottom >= line) { if (r.top <= line + 60) best = p; break; } }
    const k = best ? +best.dataset.i : -1;
    if (k === readAt) return;
    readAt = k; applyHi(); if (k < 0) return; App.emit('readAt', k);
    try { localStorage.setItem('bsb-place', k); } catch (e) {}
    if (page.covers()) return;
    clearTimeout(followT); followT = setTimeout(() => { if (readAt === k && !ride && !morph) flyVerse(k, Math.max(Math.min(cam.dist, 1.9), 1.5), 1100); }, 160);
  });
}, { passive: true });

// swipe across the chapter to turn the page
{
  let sx = 0, sy = 0, st = 0, on = false;
  rBody.addEventListener('touchstart', e => { if (e.touches.length !== 1 || String(getSelection?.() || '')) { on = false; return; } on = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = performance.now(); }, { passive: true });
  rBody.addEventListener('touchend', e => {
    if (!on) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (performance.now() - st > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
    if (sel < 0) return; const c = App.nextCh(chOf[sel], dx < 0 ? 1 : -1); if (c < 0) return;
    const rd = $('#reader'); rd.classList.remove('turnL', 'turnR'); void rd.offsetWidth; rd.classList.add(dx < 0 ? 'turnL' : 'turnR');
    App.emit('userSelect'); select(CH[c].s);
  }, { passive: true });
}

// ---------- side panel ----------
let sideName = null, bookView = -1, sideTab = {};
const sBody = $('#sBody'), sTabs = $('#sTabs'), sideEl = $('#side'); let sideFrom = null;
const SIDES = App.SIDES = {};
function openSide(name, opts) {
  if (name === sideName && !opts) { closeSide(); return; }
  if (!sideEl.contains(document.activeElement)) sideFrom = document.activeElement;
  sideName = name; document.body.classList.add('side'); sideEl.inert = false;
  sideLit();
  if (opts?.tab) sideTab[name] = opts.tab;
  renderSide(opts);
  setTimeout(() => { if (sideName && !sideEl.contains(document.activeElement)) $('#sTitle').focus({ preventScroll: true }); }, 60);   // the keyboard and VoiceOver go along into the panel
  if (page.covers()) openReader(false);
}
const sideLit = () => { document.querySelectorAll('[data-side]').forEach(b => { const on = b.dataset.side === sideName; b.classList.toggle('hot', on); b.setAttribute('aria-expanded', on); }); $('#rMenu').setAttribute('aria-expanded', !!sideName); };
function closeSide() {
  // back to the button that opened it, if the keyboard or VoiceOver was in the panel
  const back = sideName && sideEl.contains(document.activeElement) && [sideFrom, $(`#dock [data-side=${sideName}]`)].find(e => e?.isConnected && e !== qIn && !e.closest('[inert]') && e !== document.body);
  sideName = null; document.body.classList.remove('side'); sideEl.inert = true; if (back) back.focus({ preventScroll: true, focusVisible: !byFinger });
  sideLit(); VU.uPrev.value = -1; App.emit('sideClosed');
}
let byFinger = false; for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, e => { byFinger = e.pointerType === 'touch'; }, true);     // after a tap no ring is drawn around the button
// Every panel but Books is filled by extra.js, which arrives after the sphere. Until then a panel says that it's coming, and if it
// can't be had, or can't be drawn, it says so and offers to open the page again. No panel is ever left empty.
const SIDE = { explore: 'Explore', mine: 'My path', settings: 'Settings', listen: 'Listening', backup: 'Backup', home: 'This device' };
let part = 'coming', standIn = false;
const waiting = () => ({ title: SIDE[sideName], html: `<p class="empty" role="status">${part === 'coming' ? 'This panel is still loading. It opens here when it’s in.' : part === 'slow' ? 'This panel is taking a while. It opens here when it’s in. If it doesn’t, try again.' : 'This panel couldn’t load. Check your connection, then try again.'}</p>${part === 'coming' ? '' : '<p class="empty">Trying again reloads the page. What you’ve saved stays.</p><button class="chip gold" data-act="again">Try again</button>'}`,
  after: el => { const b = el.querySelector('[data-act=again]'); if (b) b.onclick = () => location.reload(); } });
const partIs = k => { part = k; if (sideName && standIn) renderSide(); };
function renderSide(opts) {
  if (!sideName) return; const S = SIDES[sideName]; let r = null;
  if (S) try { r = S.render(opts || {}, sideTab[sideName]); } catch (e) { console.error('panel failed: ' + sideName, e); if (part !== 'coming') part = 'lost'; }
  standIn = !r; r ||= waiting();
  const a = document.activeElement, was = a !== sideEl && sideEl.contains(a) && sameAs(a);
  $('#sGrp').innerHTML = r.grp || ''; $('#sTitle').textContent = r.title || '';
  $('#sBack').style.display = r.back ? '' : 'none'; $('#sBack').onclick = r.back || null;
  sTabs.innerHTML = (r.tabs || []).map(([k, l]) => `<button role="tab" data-tab="${k}" aria-controls="sBody" aria-selected="${k === (sideTab[sideName] || r.tabs[0][0])}">${esc(l)}</button>`).join('');
  sTabs.style.display = r.tabs ? '' : 'none'; if (r.tabs) sBody.setAttribute('role', 'tabpanel'); else sBody.removeAttribute('role');
  sBody.innerHTML = r.html; sBody.scrollTop = opts?.keepScroll ? sBody.scrollTop : 0;
  r.after && r.after(sBody);
  // the panel was drawn anew: whoever is on the keyboard stays on the same button, or goes to the panel's name
  if (was && (!sideEl.contains(document.activeElement) || (a.id === 'sBack' && !r.back))) ([...sideEl.querySelectorAll('button,input,select,textarea,summary')].find(e => sameAs(e) === was && e.id !== 'sBack') || $('#sTitle')).focus({ preventScroll: true });
}
const sameAs = e => e.tagName + [...e.attributes].filter(x => x.name === 'id' || x.name.startsWith('data-')).map(x => x.name + '=' + x.value).join();
sTabs.addEventListener('keydown', e => { const d = { ArrowRight: 'nextElementSibling', ArrowLeft: 'previousElementSibling' }[e.key], t = d && e.target[d]; if (t) { e.preventDefault(); t.focus(); t.click(); } });
sTabs.addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (!t) return; sideTab[sideName] = t.dataset.tab; renderSide({}); });
sBody.addEventListener('click', e => SIDES[sideName]?.click?.(e));
sBody.addEventListener('input', e => SIDES[sideName]?.input?.(e));
sBody.addEventListener('change', e => SIDES[sideName]?.change?.(e));
sBody.addEventListener('submit', e => { e.preventDefault(); SIDES[sideName]?.submit?.(e); });
sBody.addEventListener('pointerover', e => SIDES[sideName]?.over?.(e));
sBody.addEventListener('pointerleave', () => { VU.uPrev.value = -1; });
$('#sClose').onclick = closeSide;
document.querySelectorAll('[data-side]').forEach(b => b.onclick = () => openSide(b.dataset.side));
Object.assign(App, { openSide, closeSide, renderSide, preview: b => { VU.uPrev.value = b; } });
Object.defineProperty(App, 'sideName', { get: () => sideName });

SIDES.books = {
  render() {
    const cur = sel >= 0 ? vb[sel] : -1, read = App.readSet || new Set();
    if (bookView < 0) {
      return { grp: 'The canon', title: '66 books', html: GROUPS.map(gr => `<div class="bg" style="--c:${gr.c}"><i></i>${esc(gr.n)}</div><div class="bgrid">${BOOKS.slice(gr.a, gr.b + 1).map((n, k) => { const b = gr.a + k, rc = bookCh[b].filter(ci => read.has(ci)).length; return `<button class="bk${b === cur ? ' cur' : ''}" style="--c:${gr.c}" data-b="${b}"><span>${esc(n)}</span><small>${rc ? rc + '/' : ''}${bookCh[b].length}</small>${rc ? `<span class="pr" style="width:${rc / bookCh[b].length * 100}%"></span>` : ''}</button>`; }).join('')}</div>`).join('') +
        `<p class="credit">In the Canon arrangement each book is a band of the sphere, read along one thread from Genesis at the north pole to Revelation at the south. Numbers show chapters; amber shows chapters you have read.</p>` };
    }
    const b = bookView, gr = GROUPS[groupOf[b]], curC = sel >= 0 && vb[sel] === b ? vc[sel] : -1;
    return { grp: `<i style="--c:${gr.c}"></i>${esc(gr.n)}`, title: BOOKS[b], back: () => { bookView = -1; renderSide(); },
      html: `<div class="bsub">${bookCh[b].length} chapters · ${bookN[b].toLocaleString()} verses</div><div class="cgrid" style="--c:${gr.c}">${bookCh[b].map(ci => `<button class="cn${CH[ci].c === curC ? ' cur' : ''}${read.has(ci) ? ' rd' : ''}" data-c="${ci}" aria-label="${esc(chRef(ci))}${read.has(ci) ? ', read' : ''}">${CH[ci].c}</button>`).join('')}</div>` };
  },
  click(e) {
    const bk = e.target.closest('[data-b]'), cn = e.target.closest('[data-c]');
    if (bk) { const b = +bk.dataset.b; bookView = b; VU.uPrev.value = -1; renderSide(); const m = bookFirst[b] + (bookN[b] >> 1); if (flat) flyCentroid(range(bookFirst[b], bookN[b])); else flyTo(LON[m], LAT[m], bookN[b] > 2000 ? 2.1 : 1.8, undefined, O3, 1); }
    if (cn) { select(CH[+cn.dataset.c].s); if (W <= 700) closeSide(); else renderSide({ keepScroll: true }); }
  },
  over(e) { const bk = e.target.closest('[data-b]'); VU.uPrev.value = bk ? +bk.dataset.b : -1; }
};
$('#sGrp').className = 'grp';

// ---------- legend ----------
const legend = $('#legend');
legend.innerHTML = GROUPS.map((gr, k) => `<button class="lg" data-g="${k}" aria-pressed="false" style="--c:${gr.c}" title="Show only ${esc(gr.n)}"><i></i>${esc(gr.n)}</button>`).join('');
legend.addEventListener('wheel', e => { if (!e.deltaX && legend.scrollWidth > legend.clientWidth) { e.preventDefault(); legend.scrollLeft += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY; } }, { passive: false });   // a mouse wheel runs along the parts that don't fit
legend.addEventListener('click', e => {
  const b = e.target.closest('[data-g]'); if (!b) return;
  const k = +b.dataset.g, solo = mask.every((m, j) => (j === k) === !!m);
  for (let j = 0; j < 10; j++) mask[j] = solo ? 1 : (j === k ? 1 : 0);
  legend.querySelectorAll('.lg').forEach((el, j) => { const on = !solo && j === k; el.classList.toggle('off', !mask[j]); el.setAttribute('aria-pressed', on); el.title = on ? 'Show every part again' : `Show only ${GROUPS[j].n}`; });
  drawRibbon();
  if (!solo) flyCentroid(range(gFirst[k], gN[k]), Math.max(2.2, cam.dist));
});

// ---------- ribbon ----------
const rib = $('#ribbon'), rctx = rib.getContext('2d'), ribtip = $('#ribtip');
App.lightLook = () => /cream|white/.test(document.body.dataset.look);   // the bars and panels are light: what is drawn on them is dark
App.on('look', () => drawRibbon());
function drawRibbon() {
  wake();                                                    // every change to what the sphere shows comes through here
  rib.parentElement.classList.toggle('hist', !!focus);
  const w = rib.clientWidth, h = rib.clientHeight; if (!w) return;
  rib.width = w * DPR; rib.height = h * DPR; rctx.setTransform(DPR, 0, 0, DPR, 0, 0); rctx.clearRect(0, 0, w, h);
  const base = h - 18, X = i => i / N * w, light = App.lightLook();
  let hist = null, mx = 0;
  if (focus) { hist = new Float32Array(66); for (const i of focus.set) hist[vb[i]]++; for (let b = 0; b < 66; b++) { hist[b] /= Math.sqrt(bookN[b]); mx = Math.max(mx, hist[b]); } }
  rctx.font = '500 11.5px Inter, system-ui, sans-serif'; rctx.textAlign = 'left';
  for (let b = 0; b < 66; b++) {
    const x0 = X(bookFirst[b]), x1 = X(bookFirst[b] + bookN[b]), on = mask[groupOf[b]];
    rctx.globalAlpha = on ? (hist ? 0.35 : 0.85) : 0.15; rctx.fillStyle = bColor(b);
    rctx.fillRect(x0 + 0.5, base, Math.max(1, x1 - x0 - 1), 5);
    if (hist && hist[b] > 0) { const bh = Math.max(2, (hist[b] / mx) * (base - 14)); rctx.globalAlpha = 0.9; rctx.fillRect(x0 + 0.5, base - 3 - bh, Math.max(1.5, x1 - x0 - 1), bh); }
  }
  // chapters you have read
  if (App.readSet && App.readSet.size) { rctx.globalAlpha = 0.95; rctx.fillStyle = '#f59e26'; for (const ci of App.readSet) { const C = CH[ci]; rctx.fillRect(X(C.s), base + 6, Math.max(1, X(C.s + C.n) - X(C.s)), 2); } }
  rctx.globalAlpha = 1;
  rctx.fillStyle = light ? 'rgba(70,40,8,.6)' : 'rgba(255,255,255,.35)'; rctx.fillRect(X(bookFirst[39]) - 0.5, base - 4, 1, 13);
  if (hist) { rctx.fillStyle = light ? '#2c2117' : '#efe8d6'; rctx.font = '600 12px Inter, system-ui, sans-serif'; rctx.fillText(`${focus.set.length.toLocaleString()} verses · where they fall`, 2, 14); }
  if (sel >= 0) { const x = X(sel); rctx.fillStyle = light ? '#2c2117' : '#fff'; rctx.shadowColor = '#f59e26'; rctx.shadowBlur = 10; rctx.fillRect(Math.max(0, Math.min(w - 2, x - 1)), base - 6, 2, 17); rctx.shadowBlur = 0; }
}
App.drawRibbon = drawRibbon;
let ribDown = false;
const ribAt = e => { const r = rib.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, Math.floor((e.clientX - r.left) / r.width * N))); };
rib.addEventListener('pointermove', e => {
  const i = ribAt(e), r = rib.getBoundingClientRect();
  ribtip.textContent = chRef(chOf[i]); ribtip.style.left = Math.max(50, Math.min(r.width - 50, e.clientX - r.left)) + 'px'; ribtip.style.opacity = 1; ribtip.style.color = bColor(vb[i]);
  if (ribDown && !morph && flat) { const s = CH[chOf[i]].s; if (rib._s !== s) { rib._s = s; flyVerse(s, 2.2, 500); } VU.uPrev.value = vb[i]; }
  else if (ribDown && !morph) { const s = CH[chOf[i]].s; tween = null; cam.q.slerp(qToward(dirLL(LON[s], LAT[s], CR), QB), 0.35); cam.tDist = Math.min(cam.tDist, 2.0); VU.uPrev.value = vb[i]; }
});
rib.addEventListener('pointerdown', e => { ribDown = true; rib.setPointerCapture(e.pointerId); stopJourney(); App.emit('userSelect'); });
rib.addEventListener('pointerup', e => { if (!ribDown) return; ribDown = false; VU.uPrev.value = -1; select(CH[chOf[ribAt(e)]].s, { dist: 1.7 }); });
rib.addEventListener('pointerleave', () => { if (!ribDown) ribtip.style.opacity = 0; });

// ---------- search ----------
const qIn = $('#q'), results = $('#results');
function findBook(key) {
  if (AL.has(key)) return AL.get(key);
  if (key.length < 3) return -1;
  for (let b = 0; b < 66; b++) if (norm(BOOKS[b]).startsWith(key)) return b;
  return -1;
}
const parseRefs = makeRefParser({ books: BOOKS, findBook: k => findBook(norm(k)), chapters: b => bookCh[b].length, verses: (b, c) => CH[bookCh[b][c - 1]].n });
App.parseRefs = parseRefs; App.bookKey = k => AL.get(norm(k)) ?? -1;   // full names and known short forms only, no guessing
let rIdx = -1, sT;
let lastRes = [], lastQ = '';
function runSearch() {
  const q = qIn.value.trim();
  $('#sclear').style.display = q ? 'block' : 'none';
  if (!q) { results.classList.remove('on'); results.innerHTML = ''; clearFocus('search'); return; }
  const found = parseRefs(q), pr = found[0];
  let html = '', tail = '';
  for (const p of found.slice(0, 8)) {
    if (p.none) { html += `<div class="rhead"><span>${esc(p.none)}.</span></div>`; continue; }
    html += `<button class="ri go" data-i="${verseIdx(p.b, p.c, p.v)}"${p.chapterOnly ? ' data-ch="1"' : ''}${p.end ? ` data-e="${verseIdx(p.end.b, p.end.c, p.end.v)}" data-l="${esc(p.label)}"` : ''}><span>Go to</span>${esc(p.label)}${p.note ? ` <small>· ${esc(p.note)}</small>` : ''}</button>`;
  }
  if (App.searchExtra) tail += App.searchExtra(q);
  if (App.topicSearch) tail += App.topicSearch(q);
  // an iPhone types curly quotes, and a sentence often ends in a mark the verse has elsewhere
  const phrase = /^["“”„«].+["“”»]$/.test(q), bare = q.replace(/^['‘]([^]*)['’]$/, '$1').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}’']+$/gu, '') || q;
  const terms = phrase ? [bare] : bare.split(/\s+/).map(w => w.replace(/[,;:!?“”"]+$|^[“”"]+/g, '')).filter(Boolean);
  const pats = terms.map(w => escRx(w).replace(/['‘’]/g, "['’]").replace(/(\\?-|[‐‑])/g, '[-\\s]'));
  let res = [], mode = 'phrase', hl = null;
  if (q.length >= 2 && !(pr && /\d/.test(q))) {
    const ph = new RegExp('\\b' + pats.join('[\\s,;:—–-]+'), 'i');
    for (let i = 0; i < N; i++) if (T[i] && ph.test(T[i])) res.push(i);
    hl = new RegExp('\\b' + pats.join('[\\s,;:—–-]+'), 'gi');
    if (!res.length && pats.length > 1) {
      mode = 'all'; const rxs = pats.map(p => new RegExp('\\b' + p, 'i'));
      for (let i = 0; i < N; i++) { const s = T[i]; if (s && rxs.every(r => r.test(s))) res.push(i); }
      hl = new RegExp('\\b(' + pats.join('|') + ')', 'gi');
    }
  }
  if (!(pr && !pr.none && /\d/.test(q))) html += App.headSearch(q, terms.length === 1 && res.length > 0);
  html += tail;
  if (res.length) setFocus({ key: 'search', set: res, label: `“${esc(bare)}” · <b>${res.length.toLocaleString()}</b> verse${res.length > 1 ? 's' : ''}`, fly: false });
  else clearFocus('search');
  lastRes = res; lastQ = bare;
  if (res.length >= 4 && !App.no3d) html += `<button class="ri path" data-path="1"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M3 17c3-8 6-8 9-3s6 5 9-3"/><circle cx="3" cy="17" r="1.6" fill="currentColor"/><circle cx="21" cy="11" r="1.6" fill="currentColor"/></svg>Ride the path of “${esc(lastQ)}” <small>· ${Math.min(12, res.length)} stops, Genesis to Revelation</small></button>`;
  if (res.length) {
    html += `<div class="rhead"><span><b>${res.length.toLocaleString()}</b> verse${res.length > 1 ? 's' : ''} ${res.length > 1 ? 'contain' : 'contains'}${mode === 'all' ? ' all of' : ''} “${esc(bare)}”</span>${App.no3d ? '' : '<span>lit on the sphere</span>'}</div>`;
    html += res.slice(0, 120).map(i => `<button class="ri" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${snip(T[i], hl)}</button>`).join('');
    if (res.length > 120) html += `<div class="rmore">Showing the first 120, in the order of the Bible.${page.covers() ? ' Add a word to narrow it down.' : ` The ribbon below shows where all ${res.length.toLocaleString()} fall.`}</div>`;
  } else if (!pr && !html) html += `<div class="rhead"><span>No verses match “${esc(q)}”. Try a word, a phrase in quotes, a person or a reference like Psalm 23.</span></div>`;
  results.innerHTML = html; results.classList.toggle('on', !!html); rIdx = -1; qIn.removeAttribute('aria-activedescendant');
  results.querySelectorAll('.ri').forEach((el, k) => { el.id = 'ri' + k; el.setAttribute('role', 'option'); el.setAttribute('aria-selected', false); });
}
function snip(s, hl) {
  hl.lastIndex = 0; const m = hl.exec(s); let a = 0, b = s.length;
  if (s.length > 170 && m) { a = Math.max(0, m.index - 60); b = Math.min(s.length, a + 170); if (a > 0) a = s.indexOf(' ', a) + 1; }
  const part = s.slice(a, b); let out = '', last = 0, mm; hl.lastIndex = 0;
  while ((mm = hl.exec(part))) { out += esc(part.slice(last, mm.index)) + '<mark>' + esc(mm[0]) + '</mark>'; last = mm.index + mm[0].length; if (!mm[0].length) hl.lastIndex++; }
  return (a > 0 ? '…' : '') + out + esc(part.slice(last)) + (b < s.length ? '…' : '');
}
new window.MutationObserver(() => qIn.setAttribute('aria-expanded', results.classList.contains('on'))).observe(results, { attributes: true, attributeFilter: ['class'] });
qIn.addEventListener('input', () => { rIdx = -1; clearTimeout(sT); sT = setTimeout(runSearch, 160); });
qIn.addEventListener('focus', () => { if (results.innerHTML) results.classList.add('on'); });
qIn.addEventListener('keydown', e => {
  const items = [...results.querySelectorAll('.ri')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); rIdx = Math.max(0, Math.min(items.length - 1, rIdx + (e.key === 'ArrowDown' ? 1 : -1))); items.forEach((el, k) => { el.classList.toggle('on', k === rIdx); el.setAttribute('aria-selected', k === rIdx); }); if (items[rIdx]) qIn.setAttribute('aria-activedescendant', items[rIdx].id); items[rIdx]?.scrollIntoView({ block: 'nearest' }); }
  // Enter opens what the arrow keys stand on, or a reference that was typed. For anything else it keeps the list up, to choose from.
  if (e.key === 'Enter') {
    const k = rIdx; clearTimeout(sT); runSearch(); const all = [...results.querySelectorAll('.ri')], it = k >= 0 ? all[k] : all[0]?.matches('.go[data-i]:not([data-head]),[data-con]') ? all[0] : null;
    if (it) pick(it); else if (page.covers() || W <= 700) qIn.blur();                                              // the phone's keyboard makes room for the list
  }
  if (e.key === 'Escape') { if (qIn.value) { qIn.value = ''; runSearch(); } else qIn.blur(); }
});
function pick(it) {
  stopJourney(); results.classList.remove('on'); if (page.covers() || W <= 700) qIn.blur();
  if (it.dataset.path) { startPath(lastRes, lastQ); return; }
  if (it.dataset.i && !document.body.classList.contains('reading')) { if (sideName) closeSide(); if (SP.to > 0) setSpread(0); }
  if (it.dataset.person) { App.emit('openPerson', +it.dataset.person); return; }
  if (it.dataset.place) { App.emit('openPlace', +it.dataset.place); return; }
  if (it.dataset.topic) { App.emit('openTopic', +it.dataset.topic); return; }
  App.emit('userSelect'); select(+it.dataset.i, { card: true, pick: !it.dataset.ch });       // a whole chapter opens at its top, with no verse marked
  if (it.dataset.e) { const a = +it.dataset.i, z = Math.min(+it.dataset.e, a + 400); setFocus({ key: 'range', set: Array.from({ length: z - a + 1 }, (_, k) => a + k), label: `<b>${esc(it.dataset.l)}</b>`, fly: false }); }
}
results.addEventListener('click', e => { const it = e.target.closest('.ri'); if (it) pick(it); });
$('#sclear').onclick = () => { qIn.value = ''; runSearch(); qIn.focus(); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('.sbox')) results.classList.remove('on'); });

// ---------- journeys ----------
const capEl = $('#caption'), capR = capEl.querySelector('.cr'), capT = capEl.querySelector('.ct'), capBar = capEl.querySelector('.cbar i');
const JI = JOURNEY.map(([b, c, v]) => verseIdx(BOOKS.indexOf(b), c, v));
const journeyLit = on => { const b = $('#bJourney'); b.classList.toggle('hot', on); b.setAttribute('aria-pressed', on); };
function startJourney(list = JI, title) {
  if (!list.length) return;
  closeBox(); closeSide();
  journey = { list, k: -1, t: 0, title }; journeyLit(true); $('#hint').classList.remove('on');
  App.emit('journey', true);
  nextStop();
}
function nextStop() {
  if (!journey) return;
  journey.k = (journey.k + 1) % journey.list.length; const i = journey.list[journey.k];
  capEl.classList.remove('on');
  select(i, { open: false, dist: 1.62, dur: RM ? 1 : 3200 });
  journey.t = performance.now();
  setTimeout(() => { if (!journey) return; capR.textContent = (journey.title ? journey.title + ' · ' : '') + ref(i); capR.style.color = bColor(vb[i]); capT.textContent = T[i]; capEl.classList.add('on'); }, RM ? 0 : 2200);
}
function stopJourney() { if (path && !ride) stopPath(); if (!journey) return; journey = null; capEl.classList.remove('on'); journeyLit(false); App.emit('journey', false); }
$('#bJourney').onclick = () => journey ? stopJourney() : startJourney();
Object.assign(App, { startJourney, stopJourney });

// ---------- theme paths: a word lit across the whole Bible, ridden stop by stop ----------
let path = null;
function startPath(res, word) {
  if (!res.length) return;
  stopJourney(); stopPath(); closeBox(); closeSide();
  const n = Math.min(12, res.length), stops = n === 1 ? [res[0]] : Array.from({ length: n }, (_, k) => res[Math.round(k * (res.length - 1) / (n - 1))]);
  setFocus({ key: 'path', set: res, path: stops, label: `Path of “${esc(word)}” · <b>${n}</b> stops`, fly: false });
  path = { stops, k: -1, word, tok: 0 }; App.emit('journey', true);
  pathNext();
}
function pathNext() {
  if (!path) return;
  const p = path, tok = ++p.tok; p.k++;
  if (p.k >= p.stops.length) { stopPath(); toast(`End of the path of “${p.word}”`); return; }
  const i = p.stops[p.k]; capEl.classList.remove('on');
  if (sel < 0 || p.k === 0) select(i, { open: false, dist: 1.62, dur: RM ? 1 : 2600 }); else rideTo(i, { open: false });
  const travel = ride ? ride.dur : RM ? 0 : 2600;
  setTimeout(() => { if (!path || path.tok !== tok) return; capR.textContent = `Path of “${p.word}” · ${p.k + 1} of ${p.stops.length} · ${ref(i)}`; capR.style.color = bColor(vb[i]); capT.textContent = T[i]; capBar.style.width = '0'; capEl.classList.add('on'); p.t = performance.now(); }, travel);
  setTimeout(() => { if (path && path.tok === tok) pathNext(); }, travel + 8000);
}
function stopPath() { if (!path) return; path = null; capEl.classList.remove('on'); if (focus && focus.key === 'path') clearFocus('path'); App.emit('journey', false); }
App.on('focusCleared', k => { if (k === 'path') stopPath(); });
Object.assign(App, { startPath, stopPath });
const randomVerse = () => { stopJourney(); let i; do i = Math.floor(Math.random() * N); while (!T[i]); App.emit('userSelect'); select(i, { card: true, dist: 1.65 }); };
$('#bRandom').onclick = randomVerse;
const homeBtn = $('#bHome');
// the plain way back, from anywhere: no verse, no lit words, one globe, seen whole
App.goHome = () => { stopJourney(); if (ride) ride.t0 = -1e9; closeSide(); clearSel(); clearFocus(); trail.length = 0; showBack(); if (qIn.value) { qIn.value = ''; runSearch(); } if (mask.some(m => !m)) { mask.fill(1); legend.querySelectorAll('.lg').forEach((el, j) => { el.classList.remove('off'); el.setAttribute('aria-pressed', false); el.title = `Show only ${GROUPS[j].n}`; }); drawRibbon(); }
  if (SP.to > 0) setSpread(0); else flyTo(cam.lon, Math.max(-0.5, Math.min(0.5, cam.lat * 0.4 + 0.15)), homeDist(), undefined, O3, 1); App.emit('userSelect'); };
homeBtn.onclick = App.goHome;
const away = () => !morph && (sel >= 0 || !!focus || SP.to > 0 || (tween ? tween.t.dist : cam.tDist) < homeDist() - 0.3 || mask.some(m => !m)) && !(journey || path);
App.resetView = () => { stopJourney(); if (SP.to > 0) flyTo(cam.lon, 0.62, solarDist(), undefined, O3, 0); else flyTo(HOME.lon, HOME.lat, homeDist(), undefined, O3, 1); };

// ---------- pointer ----------
const ptrs = new Map(); let drag = null, pinch0 = 0, pinchM = null, hover = -1, hoverEvt = null, lastTap = null, outPush = 0, tickBook = -1, tickT = 0;
// how far the view turns per pixel of finger travel, so content stays under the finger
const dragK = () => (cam.dist - (cam.rad > 0.01 ? cam.rad : 0)) * 0.83 / H * 1.2 / (cam.rad > 0.01 ? cam.rad : 1) * (cam.rad > 0.01 ? 1 : 0.12) + 0.0004;
// zoom toward a point on screen (the fingers, the cursor, a double-tap) instead of the middle
function zoomAt(x, y, f) {
  const before = cam.tDist - (cam.rad > 0.01 ? cam.rad : 0); zoomTo(f);
  const after = cam.tDist - (cam.rad > 0.01 ? cam.rad : 0); if (!(before > 0) || !(after > 0)) return;
  const s = before / after - 1, ox = x - (W / 2 - VO.x), oy = y - (H / 2 - VO.y), k = dragK();
  if (Math.abs(s) > 1e-4 && !flat) turn(-ox * s * k * 0.62, -oy * s * k * 0.62);
}
// a light tick as the middle of the view crosses from one book into the next
function bookTick() {
  const now = performance.now(); if (now - tickT < 140 || flat || cam.dist > 2.6) return; tickT = now;
  const c = layout === 'canon' ? verseOn(camDir(CD)) : App.centerVerse(); if (c < 0) return;
  if (tickBook >= 0 && vb[c] !== tickBook) App.emit('crossBook', vb[c]);
  tickBook = vb[c];
}
const tip = $('#tip');
const ME = new THREE.Matrix4();
function pickAt(x, y, radius, reach = 1) {                  // up close a dot is wider than the radius asked for: then all of it counts
  if (morph) return -1;
  ME.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const e = ME.elements;
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  let best = -1, bd = Infinity;
  const foc = VU.uFocus.value > 0.5;
  for (let i = 0; i < N; i++) {
    const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
    if (!faces(i, 0.02)) continue;
    if (!mask[groupOf[vb[i]]] || (foc && HI[i] < 0.5) || ORD[i] > VU.uReveal.value) continue;
    const w = e[3] * px + e[7] * py + e[11] * pz + e[15];
    const sx = ((e[0] * px + e[4] * py + e[8] * pz + e[12]) / w + 1) * 0.5 * W, sy = (1 - (e[1] * px + e[5] * py + e[9] * pz + e[13]) / w) * 0.5 * H;
    const d = (sx - x) ** 2 + (sy - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best >= 0 && bd < Math.max(radius, beadR(best) * reach) ** 2 ? best : -1;
}
App.centerVerse = () => pickAt(W / 2 + VO.x * -1, H / 2 - VO.y, Math.max(W, H));
const pickR = () => Math.max(9, Math.min(40, 0.018 * VU.uScale.value / DPR / Math.max(0.05, cam.dist - 1) * 0.55));
// the opening shows the globe alone (index.html). The menus come when the last verse has settled, or at once with a first tap or key
let introTap = false;
const introEnd = () => { if (!document.body.classList.contains('intro')) return false; document.body.classList.replace('intro', 'arriving'); setTimeout(() => document.body.classList.remove('arriving'), 1000); wake(); return true; };
addEventListener('pointerdown', () => { introTap = introEnd(); }, { capture: true, passive: true });
for (const ev of ['keydown', 'wheel', 'focusin']) addEventListener(ev, introEnd, { capture: true, passive: true });
for (const ev of ['userSelect', 'select', 'journey', 'hash']) App.on(ev, introEnd);
if (App.no3d || SOLO) introEnd();
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  $('#hint').classList.remove('on'); results.classList.remove('on');
  App.emit('gesture');
  if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, lastMove: 0 };
  if (ptrs.size === 2) { fingerTag(null); const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); pinchM = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; outPush = 0; if (drag) drag.moved = 99; }
});
cv.addEventListener('pointermove', e => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch0 && !ride) {
      tween = null; if (journey) stopJourney();
      // two fingers: zoom toward where they are, and slide the sphere as they move together
      if (pinchM && !flat) { const k = dragK() * 0.72; turn((m.x - pinchM.x) * k, (m.y - pinchM.y) * k); }
      const atMax = cam.tDist >= maxD() - 0.01;
      zoomAt(m.x, m.y, pinch0 / d);
      // keep pinching out past the whole sphere and it opens into planets
      if (!flat && SP.to === 0 && !morph && atMax && d < pinch0) { outPush += pinch0 - d; if (outPush > 110) { outPush = 0; setSpread(1); } } else if (d > pinch0) outPush = 0;
      bookTick();
    }
    pinch0 = d; pinchM = m; return;
  }
  if (ride) return;
  if (drag && ptrs.size === 1) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 4) {
      tween = null; if (journey) stopJourney(); if (path) stopPath();
      const k = dragK();
      const tk = e.pointerType === 'touch' ? 0.72 : 1, cap = 0.03;
      turn(dx * k * tk, dy * k * tk); bookTick();
      cam.vYaw = Math.max(-cap, Math.min(cap, cam.vYaw * 0.5 + dx * k * tk * 0.5)); cam.vPitch = Math.max(-cap, Math.min(cap, cam.vPitch * 0.5 + dy * k * tk * 0.5)); drag.lastMove = performance.now(); cv.classList.add('drag'); if (drag.moved > 14) fingerTag(e);
    }
    drag.x = e.clientX; drag.y = e.clientY;
  } else if (e.pointerType === 'mouse') hoverEvt = e;
});
const endPtr = e => {
  ptrs.delete(e.pointerId); if (ptrs.size < 2) { pinch0 = 0; pinchM = null; }
  if (drag && ptrs.size === 1) { const [q] = ptrs.values(); drag.x = q.x; drag.y = q.y; cam.vYaw = cam.vPitch = 0; }   // one finger up after a pinch: carry on from the finger still down, without a jump
  if (drag && ptrs.size === 0) {
    cv.classList.remove('drag'); fingerTag(null);
    const tapNow = performance.now();
    // double-tap (or double-click): zoom in toward that spot
    if (e.pointerType !== 'mouse' && drag.moved < 6 && tapNow - drag.t < 600 && lastTap && tapNow - lastTap.t < 330 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40 && !ride) {
      lastTap = null; tween = null; zoomAt(e.clientX, e.clientY, 0.5); App._dblT = tapNow; drag = null; return;
    }
    if (drag.moved < 6 && tapNow - drag.t < 600) lastTap = { x: e.clientX, y: e.clientY, t: tapNow };
    if (drag.moved < 6 && performance.now() - drag.t < 600 && !introTap) {
      const i = pickAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? pickR() : Math.max(pickR(), 18));
      if (i < 0) { const g = hitGlobe(e.clientX, e.clientY); if (g) ripple(g); }
      if (i >= 0) {
        stopJourney(); xAll = false; const link = sel >= 0 && HI[i] >= 1.2 && chOf[i] !== chOf[sel];
        App.emit('tapVerse', { i, link }); App.emit('userSelect');
        if (i === sel && cardAt === i) select(i, { pick: true, dist: 1.75 });                    // a second tap opens its page
        else if (link) rideTo(i, { card: true, dist: Math.min(cam.dist, 1.75) });
        else select(i, { card: true, near: cam.tDist < 2.1, dist: Math.min(cam.dist, 1.75) });   // close in, stay close in
      }
    }
    if (performance.now() - drag.lastMove > 80) { cam.vYaw = cam.vPitch = 0; }
    drag = null;
  }
};
cv.addEventListener('dblclick', e => { if (ride || performance.now() - (App._dblT || 0) < 500) return; e.preventDefault(); tween = null; setTimeout(() => { tween = null; zoomAt(e.clientX, e.clientY, 0.5); }, 30); });
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('pointerleave', () => { hoverEvt = null; hover = -1; tip.style.opacity = 0; cv.classList.remove('pt'); });
// press and hold to see a verse: on trial, all in hold.js
if (!App.no3d) import('./hold.js').then(m => m.init(App, { cv, pick: (x, y, touch) => pickAt(x, y, Math.max(pickR(), touch ? 56 : 32), 1.6), busy: () => !!(morph || tween || ride || journey || path || SP.moving), noTap: () => { if (drag) drag.moved = 99; lastTap = null; fingerTag(null); } })).catch(e => console.error('press and hold failed', e));
// A pinch on a laptop's touchpad arrives as a wheel event marked with Ctrl, though no key is down. Its deltaY is 100 times the
// logarithm of how far the fingers moved apart, so dividing by 100 follows the fingers as closely as a pinch on a phone does.
let ctrlDown = false;
for (const ev of ['keydown', 'keyup']) addEventListener(ev, e => { ctrlDown = e.ctrlKey; }, true);
addEventListener('blur', () => { ctrlDown = false; });
const PINCH_MAX = 0.35;                                     // the most one event may zoom: about 1.4 times
cv.addEventListener('wheel', e => {
  e.preventDefault(); tween = null;
  if (e.ctrlKey && !ctrlDown && e.deltaMode === 0) { zoomAt(e.clientX, e.clientY, Math.exp(Math.max(-PINCH_MAX, Math.min(PINCH_MAX, e.deltaY / 100)))); return; }
  const d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
  zoomAt(e.clientX, e.clientY, Math.exp(d * 0.0016));
}, { passive: false });
function updateHover() {
  const e = hoverEvt;
  const i = pickAt(e.clientX, e.clientY, pickR());
  cv.classList.toggle('pt', i >= 0);
  if (i !== hover) {
    hover = i;
    if (i >= 0) { tip.innerHTML = `<b style="color:${bColor(vb[i])}">${esc(ref(i))}${layout === 'theme' && THEMES ? ` · <span style="font:inherit;color:var(--mute)">${App.topicTip(i)}</span>` : ''}</b><span>${T[i] ? esc(clip(T[i], 220)) : 'Verse omitted in the BSB.'}</span>`; App.emit('hover', i); }
    tip.style.opacity = i >= 0 ? 1 : 0;
  }
  if (i >= 0) {
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 18, y = e.clientY + 18;
    if (x + r.width > W - 10) x = e.clientX - r.width - 18;
    if (y + r.height > H - 10) y = e.clientY - r.height - 18;
    tip.style.transform = `translate(${x}px,${y}px)`;
  }
}

// ---------- keyboard ----------
function step(d) {
  const on = document.body.classList.contains('reading'), i = on && page.picked < 0 ? sel : Math.max(0, Math.min(N - 1, sel + d));
  App.emit('userSelect'); select(i, { open: on, card: !on, pick: true, step: d }); if (on) $(`#rChap .n[data-n="${i}"]`)?.focus({ preventScroll: true });
}
addEventListener('keydown', e => {
  if (e.key === 'Escape' && e.target.closest?.('#side :is(input,textarea,select)')) { $('#sTitle').focus({ preventScroll: true }); return; }     // out of the box first; the next Esc closes the panel
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (k === '/') { e.preventDefault(); qIn.focus(); qIn.select(); }
  else if (k === 'Backspace' && trail.length) { e.preventDefault(); App.back(); }
  else if (k === 'Escape' && path) stopPath();
  else if (k === 'Escape') { if (App.speaking) App.emit('stopListen'); else if (journey) stopJourney(); else if (focus) clearFocus(); else if (document.body.classList.contains('reading')) closeBox(); else if (sideName) closeSide(); else if (sel >= 0) clearSel(); }
  else if ((k === 'ArrowRight' || k === 'ArrowDown') && sel >= 0 && !e.target.closest('button:not(.pg button),.sheet,#side')) { e.preventDefault(); step(1); }
  else if ((k === 'ArrowLeft' || k === 'ArrowUp') && sel >= 0 && !e.target.closest('button:not(.pg button),.sheet,#side')) { e.preventDefault(); step(-1); }
  else if (k === ']' && sel >= 0) $('#rNext').click();
  else if (k === '[' && sel >= 0) $('#rPrev').click();
  else if (k === 'r') randomVerse();
  else if (k === 'j') $('#bJourney').click();
  else if (k === 'b') openSide('books');
  else if (k === 'e') openSide('explore');
  else if (k === 'm') openSide('mine');
  else if (k === 'l') $('#bListen').click();
  else if (k === '1') setLayout('canon');
  else if (k === '2') setLayout('chron');
  else if (k === '3') setLayout('theme');
  else if (k === '0') App.resetView();
  else if (k === '+' || k === '=') zoomTo(0.75);
  else if (k === '-') zoomTo(1 / 0.75);
  else if (k === 'g') setSpread(SP.to > 0 ? 0 : 2);
});

// ---------- labels ----------
const labelsEl = $('#labels'), reticle = $('#reticle');
const pool = (n, cls) => Array.from({ length: n }, () => { const d = document.createElement('div'); d.className = 'lb ' + cls; labelsEl.appendChild(d); d._t = ''; return d; });
const xPool = Array.from({ length: 14 }, () => { const d = document.createElement('button'); d.type = 'button'; d.className = 'lb x'; d.style.pointerEvents = 'none'; labelsEl.appendChild(d); d._t = ''; d._i = -1; return d; });
labelsEl.addEventListener('click', e => { const b = e.target.closest('.lb.x'); if (b && b._i >= 0) { App.emit('tapVerse', { i: b._i, link: true }); App.emit('userSelect'); rideTo(b._i, { card: true, dist: 1.7 }); } });
const lkPool = pool(66, 'lk'), bPool = pool(66, 'b'), thPool = pool(48, 'th'), cPool = pool(48, 'c'), vPool = pool(90, 'v'), tPool = pool(14, 't');
const bookOrder = BOOKS.map((_, b) => b).sort((a, b) => bookN[b] - bookN[a]);
const V3 = new THREE.Vector3(), V4 = new THREE.Vector3();
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function setLabel(el, txt, x, y, op, color, html) {
  if (el._t !== txt) { if (html) el.innerHTML = html; else el.textContent = txt; el._t = txt; }
  if (color && el._c !== color) { el.style.color = color; el._c = color; }
  el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; el.style.opacity = op.toFixed(2);
}
const hideRest = (p, n) => { for (let k = n; k < p.length; k++) if (p[k].style.opacity !== '0') p[k].style.opacity = '0'; };
const midLat = (b0, b1) => { let y = 0; for (let i = b0; i < b1; i++) y += P[i * 3 + 1]; return Math.asin(Math.max(-1, Math.min(1, y / (b1 - b0)))); };
let bandCache = null;
function bands() {
  const slim = W < 700; if (bandCache && bandCache.layout === layout && bandCache.slim === slim) return bandCache.list;
  let list = [];
  if (layout === 'canon') list = bookOrder.map(b => ({ t: BOOKS[b], lat: LAT[bookFirst[b] + (bookN[b] >> 1)], col: bColor(b), b, w: bookN[b] }));
  else if (layout === 'chron') list = ERAS.map(([t, bk, c], k) => { const ci = bookCh[BOOKS.indexOf(bk)][c - 1], C = CH[ci]; return { t, sub: App.when(ci, slim ? 'likely' : 'most likely'), lat: LAT[C.s + (C.n >> 1)], col: bColor(C.b), b: -1, w: 1000 - k }; });
  bandCache = { layout, slim, list }; return list;
}
let vLabT = 0, vLabCache = [];
// how big a bead is on screen, from its middle to its edge
const beadR = i => { const d = Math.max(0.02, camera.position.distanceTo(V3.fromArray(P, i * 3))); return GAP[i] * 0.34 * VU.uScale.value / DPR / d; };
// ---------- which book faces you, said in words as the globe turns ----------
let faceB = 0; const facing = $('#facing'), fName = facing.querySelector('b'), fMore = facing.querySelector('span');
// the verse at a point of the glass: which turn of the thread, and how far along it
function verseOn(d) {
  const K = Math.sqrt(N * Math.PI), th = Math.acos(Math.max(-1, Math.min(1, d.y))), ph = Math.atan2(-d.z, d.x), n = Math.round((K * th - ph) / (2 * Math.PI)), t = Math.max(0, (ph + 2 * Math.PI * n) / K);
  return Math.max(0, Math.min(N - 1, Math.round((N * (1 - Math.cos(Math.min(Math.PI, t))) - 1) / 2)));
}
const bookAt = lat => vb[verseOn(PA.set(Math.cos(lat), Math.sin(lat), 0))], PA = new THREE.Vector3();
function faceFrame() {
  const isle = layout === 'theme' && cam.dist < 1.8 ? TH.island(CD.x, CD.y, CD.z) : -1;       // among the themes: the island you are in, once you are too close to see its name
  const on = (layout === 'canon' ? cam.dist > 2 : isle >= 0) && !flat && !SP.moving && !morph && !ride && !journey && !path && sel < 0 && !bodyCL.contains('reading') && !bodyCL.contains('side') && !capEl.classList.contains('on') && VU.uReveal.value > 0.6;
  if (on !== facing.classList.contains('on')) { facing.classList.toggle('on', on); facing.inert = !on; }
  if (isle >= 0 && !flat && faceB !== -2 - isle) { faceB = -2 - isle; [fName.textContent, fMore.textContent, facing.title, fName.style.color] = TH.islandName(isle); facing.classList.add('isle'); }
  if (layout !== 'canon' || flat) return; const b = bookAt(cam.lat);
  if (b !== faceB || !fName.textContent) { faceB = b; facing.title = 'See this book’s chapters'; facing.classList.remove('isle'); fName.style.color = ''; fName.textContent = BOOKS[b]; const n = bookCh[b].length; fMore.textContent = `${GROUPS[groupOf[b]].n} · ${n} ${n === 1 ? 'chapter' : 'chapters'}`; }
}
facing.onclick = () => { if (faceB < -1) { App.emit('openIsland', -2 - faceB); return; } bookView = faceB; openSide('books', {}); };
// the book under your finger, while you turn the globe
const ftag = $('#ftag');
function fingerTag(e) {
  const p = layout === 'canon' && !flat && !morph && e ? hitGlobe(e.clientX, e.clientY) : null; ftag.hidden = !p; if (!p) return;
  const v = verseOn(p), t = chRef(chOf[v]); if (ftag._t !== t) { ftag.textContent = t; ftag._t = t; }
  ftag.style.transform = `translate(${Math.max(70, Math.min(W - 70, e.clientX)).toFixed(0)}px,${Math.max(40, e.clientY - (e.pointerType === 'mouse' ? 34 : 62)).toFixed(0)}px) translate(-50%,-50%)`;
}
// a ring of light runs around the globe from a place on it
function ripple(d) { if (RM || flat || SP.moving) return; const l = Math.hypot(d.x, d.y, d.z) || 1; LG.uRip.value.set(d.x / l, d.y / l, d.z / l, 0); wake(); }
App.on('land', i => { if (layout !== 'theme') ripple(V3.fromArray(P, i * 3)); });
let touchAt = null; const TA = new THREE.Vector3();          // the place on the glass under the pointer
function touchGlass(e) { const p = e && !RM && !flat && !SP.moving && !morph && !ride ? hitGlobe(e.clientX, e.clientY) : null; touchAt = p ? TA.copy(p) : null; }
cv.addEventListener('pointermove', e => touchGlass(e)); cv.addEventListener('pointerdown', e => touchGlass(e));
for (const ev of ['pointerleave', 'pointercancel']) cv.addEventListener(ev, () => touchGlass(null)); cv.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') touchGlass(null); });
// with one planet in front of you, what lies behind it: names there would float over its glass
const BH = new THREE.Vector3();
function behind(x, y, z) {
  if (!flat || cam.rad < 0.01) return false; BH.set(x, y, z).sub(camera.position); const l = BH.length(); BH.divideScalar(l);
  const ox = camera.position.x - cam.T.x, oy = camera.position.y - cam.T.y, oz = camera.position.z - cam.T.z, b = ox * BH.x + oy * BH.y + oz * BH.z, q = b * b - (ox * ox + oy * oy + oz * oz) + cam.rad * cam.rad * 0.98;
  return q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < l - cam.rad * 0.02;
}
const HG = new THREE.Vector3();
function hitGlobe(x, y) {
  HG.set(x / W * 2 - 1, 1 - y / H * 2, 0.5).unproject(camera).sub(camera.position).normalize(); const c = camera.position, b = c.dot(HG), q = b * b - c.lengthSq() + 1;
  return q < 0 ? null : HG.multiplyScalar(-b - Math.sqrt(q)).add(c);
}
// ---------- a verse's words, beside its dot, at the closest zoom ----------
// The words are cut to fit the open space under the dot, stand right under it, and break off between words, so no neighbour is covered.
const W_LINE = 22, W_TOP = 34, wctx = document.createElement('canvas').getContext('2d'), wide = new Map(), cut = new Map();
const wordW = t => { let v = wide.get(t); if (v === undefined) { wctx.font = '500 17px "Cormorant Garamond",Georgia,serif'; v = wctx.measureText(t).width * 1.02; if (wide.size > 20000) wide.clear(); wide.set(t, v); } return v; };
document.fonts?.ready?.then(() => { wide.clear(); cut.clear(); });
// the verse as lines no wider than w, then the first n of them; three dots only where something was left out
function linesOf(i, w) {
  const key = i * 512 + w; let out = cut.get(key); if (out) return out;
  const sp = wordW(' '); let line = [], x = 0; out = [];
  for (const t of T[i].split(' ')) { const a = wordW(t); if (line.length && x + sp + a > w) { out.push(line); line = []; x = 0; } x += (line.length ? sp : 0) + a; line.push(t); }
  if (line.length) out.push(line); if (cut.size > 400) cut.clear(); cut.set(key, out); return out;
}
const lineW = l => l.reduce((a, t) => a + wordW(t), (l.length - 1) * wordW(' '));
function wordsFor(i, w, n) {
  const all = linesOf(i, w), some = all.slice(0, n).map(l => l.slice());
  if (all.length > n) { const l = some[n - 1]; while (l.length > 1 && lineW(l) + wordW('…') > w) l.pop(); l[l.length - 1] = l[l.length - 1].replace(/[\s,;:\u2013\u2014-]+$/, '') + '…'; }
  return { text: some.map(l => l.join(' ')).join('\n'), w: Math.ceil(Math.max(lineW([ref(i)]) * 0.86, ...some.map(lineW))) };
}
// the first verse of the planet you are at, or -1
const CEN_OF = () => { if (cam.rad < 0.01) return -1; for (let b = 0; b < 66; b++) { const v = bookFirst[b]; if (Math.abs(CEN[v * 3] - cam.T.x) + Math.abs(CEN[v * 3 + 2] - cam.T.z) < 0.01) return v; } return -1; };
const pitchAt = i => beadR(i) / 0.34;                          // pixels from one dot to the next, there
const dotR = i => Math.min(96 / DPR, (SZ[i] < 0.5 ? 0.30 : 0.36 + 0.26 * Math.max(0, Math.min(1, (SZ[i] - 0.75) / 0.94))) * 0.53 * (1 + 0.42 * Math.min(HI[i], 1.4)) * (1 + SV[i] * 0.5) * pitchAt(i));
// each verse keeps its own box while it is in view; boxes fade, and follow their dot meanwhile
const holds = new Map();
function placeWords(now, near, free, proj, op, pc) {
  const want = new Map();
  if (op > 0) {
    const dots = near.map(([, i]) => { const [x, y] = proj(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); return { i, x, y, r: dotR(i) }; });
    // boxes already showing keep their place first, then the nearest to the middle; so nothing blinks as the globe turns
    for (const d of [...dots.filter(o => holds.has(o.i) && holds.get(o.i).style.opacity !== '0'), ...dots.filter(o => !holds.has(o.i) || holds.get(o.i).style.opacity === '0')]) {
      if (want.size >= tPool.length) break; const i = d.i, p = pitchAt(i); if (!T[i] || p < 120 || d.x < 10 || d.x > W - 10) continue;
      const roomy = Math.round(Math.max(150, Math.min(270, pc - 18, W - 40)) / 10) * 10, was = holds.get(i)?._lay;
      let got = null;
      const fits = (cw, n, at) => {
        const t = wordsFor(i, cw, n), w = t.w + 24, h = W_TOP + n * W_LINE, y = d.y + d.r + 7, x = Math.max(8, Math.min(W - 8 - w, d.x - w * at));
        if (d.x < x + 8 || d.x > x + w - 8 || y < 8 || y + h > H - 8 || dots.some(o => o.i !== i && Math.hypot(Math.max(x - o.x, 0, o.x - x - w), Math.max(y - o.y, 0, o.y - y - h)) < o.r + 3) || !free(x - 3, y - 2, w + 6, h + 4)) return false;
        got = { t: t.text, w, dx: x - d.x, dy: y - d.y, lay: was && was.cw === cw && was.n === n && was.at === at ? was : { cw, n, at, pc } }; return true;
      };
      if (was && Math.abs(pc / was.pc - 1) < 0.08) fits(was.cw, was.n, was.at);
      for (const cw of roomy > 180 ? [roomy, 170] : [roomy]) for (let need = linesOf(i, cw).length, n = Math.min(need, 6); n >= Math.min(need, 2) && !got; n--) {
        for (const at of [0.5, 0.3, 0.7]) if (fits(cw, n, at)) break;     // centred, or a little to one side where a neighbour is close
      }
      if (got) want.set(i, got);
    }
  }
  for (const [i, el] of holds) if (!want.has(i)) { if (el.style.opacity !== '0') { el.style.opacity = '0'; el._off = now; } else if (now - el._off > 260) { holds.delete(i); el._i = -1; } }
  for (const [i, g] of want) {
    let el = holds.get(i);
    if (!el) { el = tPool.find(e => !(e._i >= 0)); if (!el) continue; el._i = i; el._t = null; holds.set(i, el); }
    const key = g.w + g.t; if (el._t !== key) { el._t = key; el.style.setProperty('--c', bColor(vb[i])); el.style.width = g.w + 'px'; el.innerHTML = `<em>${esc(ref(i))}</em>${esc(g.t)}`; }
    if (el._dx !== g.dx) el.style.setProperty('--at', Math.max(14, Math.min(g.w - 14, -g.dx)).toFixed(0) + 'px'); el._lay = g.lay; el._dx = g.dx; el._dy = g.dy; el.style.opacity = (op * (HI[i] > 0.5 || !focus ? 1 : 0.35)).toFixed(2);
  }
  for (const [i, el] of holds) { const [x, y] = proj(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); el.style.transform = `translate(${(x + el._dx).toFixed(1)}px,${(y + el._dy).toFixed(1)}px)`; }
}
function updateLabels(now) {
  const boxes = [], cp = camera.position, cd = flat || SP.moving ? (cam.rad > 0.01 ? cam.dist / cam.rad : 99) : cam.dist;
  const bodyC = document.body.classList; LG.uNum.value = 0;
  for (const el of [$('#top .brand'), $('.sbox'), $('#cosmos'), $('#focus.on'), $('#dock'), bodyC.contains('reading') ? $('#reader') : null, bodyC.contains('side') ? $('#side') : null, results.classList.contains('on') ? results : null, capEl.classList.contains('on') ? capEl : null, $('#player.on'), cardAt >= 0 ? cardEl : null, homeBtn.hidden ? null : homeBtn, bodyC.contains('card') ? $('#bHere') : null, $('#toRead'), facing.classList.contains('on') ? facing : null]) {
    if (!el) continue; const r = el.getBoundingClientRect(); if (r.width) boxes.push([r.left - 6, r.top - 6, r.width + 12, r.height + 12]);
  }
  const free = (x, y, w, h) => { for (const b of boxes) if (x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) return false; boxes.push([x, y, w, h]); return true; };
  const proj = (x, y, z) => { V3.set(x, y, z).project(camera); return [(V3.x + 1) / 2 * W, (1 - V3.y) / 2 * H, V3.z]; };
  if (sel >= 0 && !morph) {
    const px = P[sel * 3], py = P[sel * 3 + 1], pz = P[sel * 3 + 2];
    const vis = faces(sel, 0.01);
    const [x, y] = proj(px, py, pz);
    reticle.style.transform = `translate(${x}px,${y}px)`; reticle.style.opacity = vis && VU.uReveal.value > 1 ? 1 : 0; reticle.style.color = '#ffeec3';
    const t = ref(sel); if (reticle._t !== t) { reticle.querySelector('b').textContent = t; reticle._t = t; }
    boxes.push([x - 18, y - 18, 36 + t.length * 8, 36]);
  } else reticle.style.opacity = 0;
  // landing points: where each beam from the selected verse comes down, ready to ride
  let nx = 0, nf = 0;
  if (sel >= 0 && !morph && !ride && view.arcs && App.beamTargets) {
    for (const i of App.beamTargets) {
      if (nx >= xPool.length) break; if (!flat && linkGrown(i) < 0.94) continue;            // a name comes up as its own line arrives
      const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
      const far = !faces(i, 0.03); if (chOf[i] === chOf[sel] || (far && (flat || layout === 'theme' || nf >= 6))) continue;
      const [x, y] = proj(px, py, pz), t = ref(i), w = t.length * 7.3 + 34;
      if (x < 6 || x + w > W - 6 || y < 60 || y > H - 40 || !free(x - 6, y - 13, w, 26)) continue;
      const el = xPool[nx++]; el._i = i; if (far) nf++; el.classList.toggle('far', far);
      if (el._t !== t) { el._t = t; el.innerHTML = `<i></i><span>${esc(t)}</span>`; el.style.setProperty('--c', bColor(vb[i])); el.setAttribute('aria-label', 'Travel to ' + t); }
      el.style.transform = `translate(${(x - 7).toFixed(1)}px,${(y - 13).toFixed(1)}px)`; el.style.opacity = '1'; el.style.pointerEvents = 'auto';
    }
  }
  for (let k = nx; k < xPool.length; k++) { const el = xPool[k]; el._i = -1; if (el.style.opacity !== '0') { el.style.opacity = '0'; el.style.pointerEvents = 'none'; } }
  if (!view.labels || VU.uReveal.value < 1 || morph || ride) { hideRest(bPool, 0); hideRest(thPool, 0); hideRest(cPool, 0); hideRest(vPool, 0); placeWords(now, [], free, proj, 0, 0); return; }
  // bands: book names (canon) or eras (time) along a meridian beside the centre of view
  const bOp = sstep(1.22, 1.6, cd);
  let nb = 0, nl = 0;
  if (flat || SP.moving) {
    // planet names: sections near the middle stop, books further out
    const books = SP.v > 1.5, op = sstep(0.4, 0.9, SP.v) * (books ? sstep(1.5, 1.85, SP.v) : 1 - sstep(1.2, 1.5, SP.v));
    for (let k = 0; k < (books ? 66 : 10) && op > 0.02; k++) {
      const c = books ? BKC[k] : SECC[k], r = books ? BKR[k] : SECR[k], g = books ? groupOf[k] : k;
      if (!mask[g] || behind(c[0], c[1] + r * 1.18, c[2])) continue;
      V3.set(c[0], c[1] + r * 1.18, c[2]); const dd = V3.distanceTo(cp); V3.project(camera); if (V3.z > 1) continue;
      const x = (V3.x + 1) / 2 * W, y = (1 - V3.y) / 2 * H, txt = books ? BOOKS[k] : GROUPS[k].n, w = txt.length * 7.2 + 18;
      if (x - w / 2 < 6 || x + w / 2 > W - 6 || y < 20 || y > H - 20 || !free(x - w / 2, y - 9, w, 18)) continue;
      const el = bPool[nb++]; el.classList.remove('l', 'two');
      setLabel(el, txt, x - w / 2, y - 6.5, op * Math.min(1, 6 / Math.max(dd, 0.5)) * (sel >= 0 && (books ? vb[sel] === k : groupOf[vb[sel]] === k) ? 1 : 0.9), GROUPS[g].c);
    }
  } else if (bOp > 0 && layout !== 'theme') {
    const side = bodyC.contains('reading') && W > 700 ? -1 : 1;
    const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const offA = Math.min(Math.acos(1 / cd) * 0.86, (cd - 1) * Math.tan(half) * 0.8);
    let list = bands();
    const two = layout === 'chron' && W < 700;                 // on a phone the date goes under the name, nearer the middle, so it fits
    const lonL = cam.lon - side * offA * (two ? 0.12 : 1);
    if (sel >= 0 && layout === 'canon') { const own = list.find(o => o.b === vb[sel]); list = W <= 700 ? [own] : [own, ...list.filter(o => o !== own)]; }
    for (const o of list) {
      if (o.b >= 0 && !mask[groupOf[o.b]]) continue;
      const la = o.lat, x0 = Math.cos(la) * Math.cos(lonL), y0 = Math.sin(la), z0 = Math.cos(la) * Math.sin(lonL);
      const f = x0 * cp.x + y0 * cp.y + z0 * cp.z; if (f < 1.06) continue;
      const [x, y] = proj(x0 * 1.01, y0 * 1.01, z0 * 1.01);
      const txt = o.sub ? `${o.t} ${o.sub}` : o.t;
      const w = (two ? Math.max(o.t.length * 7.2, o.sub.length * 6.6) : txt.length * 7.2) + 18;
      const bx = side > 0 ? x - 4 : x - w + 4;
      if (bx < 6 || bx + w > W - 6 || y < 20 || y > H - 20) continue;
      // close in, a crowded name slides up or down beside its band, with a thin line pointing home
      let dy = null; for (const t of layout === 'chron' ? [0, 15, 30, 45, 60, 75] : cd > 1.9 ? [0] : [0, -15, 15, -30, 30, -45, 45]) {   // eras only slide down, and on the whole globe a book's name sits right at its band, so they always read in order
         if (y + t < 20 || y + t > H - 20) continue; if (free(bx + (t ? 10 * side : 0), y + t - 8, w, two ? 31 : 16)) { dy = t; break; } }
      if (dy === null) continue;
      const el = bPool[nb++]; el.classList.toggle('l', side < 0); el.classList.toggle('two', two);
      const sx = dy ? 10 * side : 0, lo = bOp * Math.min(1, (f - 1.06) * 6);
      if (dy) { const lk = lkPool[nl++], x1 = side > 0 ? bx + 1 + sx + 2.5 : bx + 1 + sx + w - 2.5, y1 = y + dy, dxl = x - x1, dyl = y - y1; lk.style.width = Math.hypot(dxl, dyl).toFixed(1) + 'px'; lk.style.transform = `translate(${x1.toFixed(1)}px,${y1.toFixed(1)}px) rotate(${Math.atan2(dyl, dxl)}rad)`; lk.style.opacity = (lo * 0.55).toFixed(2); lk.style.color = o.col; }
      setLabel(el, two ? txt + '\n' : txt, bx + 1 + sx, y - 6.5 + dy, bOp * Math.min(1, (f - 1.06) * 6) * (sel >= 0 && o.b === vb[sel] ? 1 : 0.88), o.col, o.sub ? two ? `<span>${esc(o.t)}<small>${esc(o.sub)}</small></span>` : `${esc(o.t)} <small>${esc(o.sub)}</small>` : null);
    }
  }
  hideRest(bPool, nb); hideRest(lkPool, nl);
  // themes: the names of the headings, then of the topics (themes.js)
  let nth = 0;
  if (layout === 'theme' && THEMES && !flat && !SP.moving) nth = App.themeLabels({ pool: thPool, set: setLabel, free, proj, cp, cd, W, H, fov: THREE.MathUtils.degToRad(camera.fov), op: sstep(1.6, 1.95, cd), up: V4.set(0, 1, 0).applyQuaternion(camera.quaternion) });
  hideRest(thPool, nth);
  // chapters
  const inBead = layout !== 'theme' && !SP.moving; let nc = 0; const cOp = sstep(2.05, 1.7, cd);
  if (cOp > 0 && layout !== 'theme') {
    const cand = [];
    for (let ci = 0; ci < CH.length; ci++) {
      const s = CH[ci].s, px = P[s * 3], py = P[s * 3 + 1], pz = P[s * 3 + 2];
      if (!mask[groupOf[CH[ci].b]] || !faces(s, 0.03) || (flat && Math.abs(CEN[s * 3] - cam.T.x) + Math.abs(CEN[s * 3 + 2] - cam.T.z) > 0.01)) continue;
      const [x, y] = proj(px, py, pz); if (x < 0 || x > W || y < 40 || y > H - 30) continue;
      cand.push([(x - W / 2) ** 2 + (y - H / 2) ** 2, ci, x, y]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, ci, x, y] of cand) {
      if (nc >= cPool.length) break;
      const t = chRef(ci), w = t.length * 7.6 + 6, r = inBead ? beadR(CH[ci].s) : 0;
      if (x + 9 + w > W - 4 || !free(x + 8 + r * 0.7, y - 8 - r, w, 18)) continue;
      setLabel(cPool[nc++], t, x + 9 + r * 0.7, y - 7 - r, cOp, null);
    }
  }
  hideRest(cPool, nc);
  // verses when close; in themes, full references sooner
  const vStart = layout === 'theme' ? 1.75 : 1.34;
  const vOp = sstep(vStart, vStart - 0.14, cd), home = flat ? CEN_OF() : -1;
  const pc = 0.0201 * VU.uScale.value / DPR / Math.max(0.01, cam.dist - cam.rad) * (flat ? home < 0 ? 0 : GAP[home] / 0.0201 : 1);   // pixels from dot to dot, straight ahead
  const tOp = layout === 'theme' || SP.moving ? 0 : sstep(180, 210, pc);
  let nv = 0;
  if (vOp > 0 || tOp > 0) {
    if (now - vLabT > 90 && (!inBead || tOp > 0)) {
      vLabT = now; vLabCache = [];
      ME.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const e = ME.elements;
      // on the spiral only the turns of the thread in view are gone through, not all 31,102 verses
      const seq = inBead && !flat ? SEQ[layout] : null, near = Math.min(Math.acos(1 / Math.max(cd, 1.0001)), (cd - 1) * 2 + 0.05), tilt = q => PA.set(Math.sin(Math.min(Math.PI, Math.max(0, q))), Math.cos(Math.min(Math.PI, Math.max(0, q))), 0), pol = Math.PI / 2 - cam.lat;
      const k1 = seq ? Math.min(N, verseOn(tilt(pol + near)) + 400) : N;
      for (let k = seq ? Math.max(0, verseOn(tilt(pol - near)) - 400) : 0; k < k1; k++) {
        const i = seq ? seq[k] : k, px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
        if (!faces(i, 0.02) || (vv[i] === 1 && layout !== 'theme' && !inBead) || !mask[groupOf[vb[i]]]) continue;
        const w = e[3] * px + e[7] * py + e[11] * pz + e[15];
        const sx = ((e[0] * px + e[4] * py + e[8] * pz + e[12]) / w + 1) * 0.5 * W, sy = (1 - (e[1] * px + e[5] * py + e[9] * pz + e[13]) / w) * 0.5 * H;
        if (sx < 0 || sx > W || sy < 40 || sy > H - 30) continue;
        vLabCache.push([(sx - W / 2) ** 2 + (sy - H / 2) ** 2 - (HI[i] > 0.5 ? 1e5 : 0), i]);
      }
      vLabCache.sort((a, b) => a[0] - b[0]); vLabCache.length = Math.min(vLabCache.length, 260);
    }
    if (!inBead) for (const [, i] of vLabCache) {
      if (nv >= vPool.length) break;
      const [x, y] = proj(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); const t = layout === 'theme' ? ref(i) : `${vc[i]}:${vv[i]}`;
      if (x + 7 + t.length * 7 > W - 4 || !free(x + 7, y - 7, t.length * 7 + 4, 14)) continue;
      setLabel(vPool[nv++], t, x + 7, y - 6, vOp * (HI[i] > 0.5 || !focus ? 1 : 0.4), layout === 'theme' ? bColor(vb[i]) : null);
    }
  }
  if (inBead) {                                            // the beads draw their own numbers (sphere.js); here, only how strongly, and where words are in the way
    LG.uNum.value = flat ? sstep(2.4, 2.1, cd) : sstep(1.37, 1.3, cd); LG.uPage.value.set(W, H); LG.uDPR.value = DPR; const n = Math.min(boxes.length, LG.uBox.value.length); LG.uBoxN.value = n;
    for (let k = 0; k < n; k++) LG.uBox.value[k].set(...boxes[k]);
  }
  hideRest(vPool, nv); placeWords(now, tOp > 0 ? vLabCache : [], free, proj, tOp, pc);
}

// ---------- frame loop ----------
let last = performance.now(), revealStart = 0, frameN = 0, perf = { t: 0, n: 0, slow: 0 };
App.quality = 'auto';
App.setQuality = q => { App.quality = q; DPR = q === 'low' ? 1 : Math.min(devicePixelRatio || 1, 2); view.bloom = q !== 'low'; resize(); };
const DRIFT = { after: 4000, last: 60000, speed: 0.05 }; let touched = performance.now(), drift = 0, dUp = 1;   // wait, then turn for a minute, then rest, so a laptop or phone stays cool
const still = () => { touched = performance.now(); drift = 0; };
for (const ev of ['pointerdown', 'wheel', 'keydown', 'input', 'touchstart']) addEventListener(ev, still, { capture: true, passive: true });
const drifting = now => !RM && !SOLO && sel < 0 && !focus && !flat && !SP.moving && !tween && !drag && !ptrs.size && !morph && !journey && !path && !ribDown && VU.uReveal.value >= 2 && !bodyCL.contains('reading') && !bodyCL.contains('side') && !results.classList.contains('on') && cam.dist > homeDist() - 0.35 && now - touched > DRIFT.after && now - touched < DRIFT.after + DRIFT.last;
App.drifting = () => drift > 0.001;
const moving = () => !!(drifting(performance.now()) || tween || morph || ride || journey || path || drag || ptrs.size || ribDown || SP.moving || App.speaking || VU.uReveal.value < 2 || burst.visible || LG.uRip.value.w < 3.2 || (LG.uTouch.value.w > 0.002 && !touchAt));
// what wakes it: any press, key or typing; the mouse or a wheel over the sphere; every change the app itself makes
for (const ev of ['pointerdown', 'pointerup', 'click', 'keydown', 'input']) addEventListener(ev, wake, { capture: true, passive: true });
for (const ev of ['pointermove', 'wheel']) cv.addEventListener(ev, wake, { capture: true, passive: true });
for (const ev of ['select', 'ride', 'layoutStart', 'layout', 'spread', 'journey', 'focusCleared', 'userSelect', 'stopListen']) App.on(ev, wake);
document.addEventListener('visibilitychange', wake); addEventListener('focus', wake); addEventListener('pageshow', wake);
function frame(now) {
  if (refit) resize();
  if (moving()) wokeAt = now;
  const quiet = now - wokeAt > REST_AFTER, dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
  pace = quiet ? Math.max(0, pace - dt / SETTLE) : Math.min(1, pace + dt * 4);
  U.uTime.value += dt * pace;
  if (quiet && pace === 0) { resting = App.resting = true; document.body.classList.add('resting'); }   // this frame is the last until a wake
  else requestAnimationFrame(frame);
  // adaptive quality: if frames run slow for a few seconds, ease off
  if (App.quality === 'auto' && VU.uReveal.value >= 2 && !document.hidden) {
    perf.t += dt; perf.n++;
    if (perf.t > 3) { if (perf.t / perf.n > 1 / 28) { perf.slow++; if (perf.slow >= 2 && DPR > 1) { DPR = DPR > 1.5 ? 1.5 : 1; perf.slow = 0; resize(); } else if (perf.slow >= 3 && view.bloom) { view.bloom = false; } } else perf.slow = 0; perf.t = 0; perf.n = 0; }
  }
  if (VU.uReveal.value < 2) { if (!revealStart) { revealStart = App.openedAt = now; App.emit('opening'); } VU.uReveal.value = Math.min(2, (now - revealStart) / 4200 * 1.02); if (VU.uReveal.value >= 2) introEnd(); }
  const rev = Math.min(1, VU.uReveal.value);
  threadGeo.setDrawRange(0, Math.floor(rev * N));
  if (morph) { const k = Math.min(1, (now - morph.t0) / morph.dur); VU.uMorph.value = k; if (k >= 1) endMorph(); }
  if (SP.moving) {
    const d = SP.to - SP.v, step = dt * (SP.held ? Math.max(0.9, Math.abs(d) * 6) : Math.max(0.3, Math.abs(d) * 1.5));   // close behind the finger, then an easy settle
    SP.v = Math.abs(d) <= step ? SP.to : SP.v + Math.sign(d) * step;
    flat = SP.v > 0.001; applySpread(SP.v); posAttr.needsUpdate = cenAttr.needsUpdate = true; sendRoom(); placeBodies(SP.v);
    if (SP.v === SP.to) settleSpread();
  }
  { const w = sstep(0.15, 0.9, SP.v), gw = 1 - sstep(0, 0.5, SP.v);
    sun.visible = w > 0.01; sun.scale.setScalar(1.2 * w + 0.001); for (const o of orbits) { o.visible = w > 0.01; o.material.opacity = 0.2 * w; }
    atmo.visible = gw > 0.01; atmo.scale.setScalar(Math.max(gw, 0.001)); BALL.value = flat ? 0 : 1; LG.uGlass.value = gw * gw * Math.min(1, VU.uReveal.value * 3);
    look.room.visible = look.skin.visible = gw > 0.01;
    look.dust.visible = gw > 0.01 && !RM; LG.uLive.value = drift; LG.uRip.value.w += dt;
    { const t = LG.uTouch.value, on = touchAt ? 1 : 0; if (on) { V3.set(t.x, t.y, t.z).lerp(touchAt, Math.min(1, dt * 14)).normalize(); t.set(V3.x, V3.y, V3.z, t.w); } t.w += (on - t.w) * Math.min(1, dt * 7); if (t.w < 0.002) t.w = 0; }
    LG.uBack.value = (0.44 + 0.56 * sstep(1.2, 2.2, cam.dist / Math.max(cam.rad, 0.01))) * (1 - 0.9 * LG.uIsle.value); if (SP.v > 0 && cam.rad < 0.01) LG.uBack.value = 1; look.back.visible = LG.uBack.value > 0.02;
    LG.uSel.value += ((sel >= 0 && !morph && !journey ? 1 : 0) - LG.uSel.value) * Math.min(1, dt * 5); LG.uOn.value = sel >= 0 ? vb[sel] : layout === 'theme' ? -1 : faceB; }
  { faceFrame(); const on = away(); if (homeBtn.hidden === on) homeBtn.hidden = !on;
    VU.uFlat.value = Math.min(1, SP.v); }
  if (tween) {
    const k = Math.min(1, (now - tween.t0) / tween.dur), e = ease(k);
    cam.q.slerpQuaternions(tween.f.q, tween.t.q, e);
    cam.dist = tween.f.dist + (tween.t.dist - tween.f.dist) * e + tween.hop * Math.sin(Math.PI * e);
    if (tween.t.T) cam.T.lerpVectors(tween.f.T, tween.t.T, e);
    cam.tDist = cam.dist; if (k >= 1) tween = null;
  } else {
    if (!drag) { const f60 = Math.min(3, dt * 60); turn(cam.vYaw * f60, cam.vPitch * f60); const dk = Math.pow(0.88, f60); cam.vYaw *= dk; cam.vPitch *= dk; if (Math.abs(cam.vYaw) + Math.abs(cam.vPitch) < 0.002) rightUp(dt * 1.4); }
    if (rev < 1 || morph) { QA.setFromAxisAngle(YB, -dt * (rev < 1 ? 0.22 * (1 - rev) + 0.02 : 0.08) * (RM ? 0 : 1)); cam.q.premultiply(QA); }
    drift += ((drifting(now) ? 1 : 0) - drift) * Math.min(1, dt * 0.9); if (drift > 0.001) { QA.setFromAxisAngle(YB, -dt * DRIFT.speed * drift); cam.q.premultiply(QA);
      if (cam.lat < -0.42) dUp = -1; else if (cam.lat > 0.46) dUp = 1; turn(0, -dt * 0.016 * dUp * drift); rightUp(dt * drift); }             // and lean slowly from Genesis toward Revelation and back
    cam.dist += (cam.tDist - cam.dist) * Math.min(1, dt * (rev < 1 ? 0.95 : 7));
  }
  if (journey && !tween && now - journey.t > 9500) nextStop();
  if (journey) capBar.style.width = Math.min(100, (now - journey.t) / 9500 * 100) + '%';
  else if (path && path.t && capEl.classList.contains('on')) capBar.style.width = Math.min(100, (now - path.t) / 8000 * 100) + '%';
  camDir(CD); cam.lon = Math.atan2(CD.z, CD.x); cam.lat = Math.asin(Math.max(-1, Math.min(1, CD.y)));
  burstFrame(now);
  if (ride) rideFrame(now);
  else { camera.position.copy(cam.T).addScaledVector(CD, cam.dist); camera.quaternion.copy(cam.q); }
  if (!ride) rideMat.uniforms.uOp.value *= Math.max(0, 1 - dt * 1.6);
  rideGroup.visible = rideMat.uniforms.uOp.value > 0.01;
  LINK.uOp.value += ((sel >= 0 && view.arcs && !morph && !SP.moving ? (ride ? 0.12 : 1) : 0) - LINK.uOp.value) * Math.min(1, dt * 6);
  if (now > growAt) { growAt = Infinity; LINK.uGrow.value = 1e-6; App.emit('linksOut', sel); }
  if (LINK.uGrow.value > 0 && LINK.uGrow.value < 1) LINK.uGrow.value = RM ? 1 : Math.min(1, LINK.uGrow.value + dt / LINK.secs);
  inMesh.visible = outMesh.visible = LINK.uOp.value > 0.01; hidMesh.visible = inMesh.visible && !flat;
  const mob = W <= 700, riding = mob && document.body.classList.contains('riding'), reading = document.body.classList.contains('reading') && !page.covers(), side = document.body.classList.contains('side') && !riding;
  const carded = cardAt >= 0 && !riding, tx = mob ? 0 : (reading ? ($('#reader').offsetWidth + 16) / 2 : carded ? (cardEl.offsetWidth + 16) / 2 : 0) - (side ? ($('#side').offsetWidth + 16) / 2 : 0);
  const ty = mob ? ((reading ? $('#reader').offsetHeight : side ? $('#side').offsetHeight : carded ? cardEl.offsetHeight - 96 : 0) / 2 + (reading || side || carded ? 0 : -2)) : ($('#dock').offsetHeight + 16) * 0.32;
  VO.x += (tx - VO.x) * Math.min(1, dt * 5); VO.y += (ty - VO.y) * Math.min(1, dt * 5);
  if (Math.abs(VO.x) > 0.5 || Math.abs(VO.y) > 0.5) camera.setViewOffset(W, H, VO.x, VO.y, W, H); else camera.clearViewOffset();
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  VU.uCam.value.copy(camera.position);
  for (let k = 0; k < 10; k++) VU.uMask.value[k] += (mask[k] - VU.uMask.value[k]) * Math.min(1, dt * 6);
  VU.uLight.value += ((App.light ? 1 : 0) - VU.uLight.value) * Math.min(1, dt * 3);
  VU.uHeat.value += ((App.heat ? 1 : 0) - VU.uHeat.value) * Math.min(1, dt * 3);
  lensMat.uniforms.uOp.value += ((focus && (focus.path || focus.arcs) && !morph && !SP.moving ? 1 : 0) - lensMat.uniforms.uOp.value) * Math.min(1, dt * 3);
  lensMesh.visible = lensMat.uniforms.uOp.value > 0.01;
  chLine.visible = sel >= 0 && layout !== 'theme' && !morph && !SP.moving;
  threadMat.opacity += ((SEQ[layout] && !morph && !SP.moving && !flat && view.thread ? 0.55 : 0) - threadMat.opacity) * Math.min(1, dt * 3);
  thread.visible = threadMat.opacity > 0.01;
  atmo.material.uniforms.uK.value = flat ? 1 : 0.25 + 0.75 * sstep(1.12, 1.3, camera.position.length());
  if (bloom) bloom.strength = flat ? 0.38 : 0.20 + 0.16 * Math.min(1, Math.max(0, (cam.dist - 1.3) / 2));
  if (!App.no3d && (!bodyCL.contains('covered') || ride)) { if (composer && view.bloom) composer.render(); else renderer.render(scene, camera); }
  if (hoverEvt && !drag && (frameN++ & 1) === 0) updateHover();
  updateLabels(now);
  App.emit('frame', dt);
}

document.addEventListener('touchstart', () => {}, { passive: true });     // an iPhone shows a button being pressed only when the page listens for touches
addEventListener('resize', () => { refit = true; wake(); });      // a new size wipes the picture, so it is taken up in the same step that draws the next one
resize();
requestAnimationFrame(frame);
setTimeout(() => $('#loader').classList.add('done'), 60);
setTimeout(introEnd, 9000);                                       // whatever happens to the picture, the menus come
setTimeout(() => { if (sel < 0 && !journey && !capEl.classList.contains('on')) $('#hint').classList.add('on'); }, 1800);   // gone again before the verse of the day needs its place
setTimeout(() => $('#hint').classList.remove('on'), 13000);
if (matchMedia('(pointer: coarse)').matches) $('#hint').textContent = 'Drag to turn · Pinch to zoom · Tap any dot';

function fromHash() {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) {}                 // a stray % is no reason to stop
  h = h.replace(/[^\p{L}\d_-]+$/u, ''); if (!h) return false;                                                    // nor a full stop or bracket caught up in a link
  if (/^plan-/.test(h)) { App.emit('hash', h); cleanAddress(); return true; }
  if (/^c-/.test(h)) { App.emit('hash', h); history.replaceState({ own: 1 }, '', location.href); return true; }
  const m = h.toLowerCase().replace(/^psalm-/, 'psalms-').match(/^(.+?)-(\d+)(?:-(\d+))?$/); if (!m) return false;
  const b = BOOKS.findIndex(n => n.toLowerCase().replace(/ /g, '-') === m[1]); if (b < 0) return false;
  if (+m[2] < 1 || +m[2] > bookCh[b].length) return false;
  select(verseIdx(b, +m[2], m[3] ? +m[3] : 1), { dur: 2600, link: true, card: !history.state?.own || !!history.state.card, pick: !!m[3] && +m[3] > 1 });
  return true;
}
cam.tDist = homeDist(); if (RM) cam.dist = cam.tDist;
addEventListener('hashchange', () => {
  if (!location.hash.slice(1)) { if (sel >= 0) { stopJourney(); openReader(false); clearSel(); if (!flat) flyTo(cam.lon, HOME.lat, homeDist(), undefined, O3, 1); } return; }   // back to where you started
  if (sel < 0 || location.hash.slice(1) !== slug(sel)) { stopJourney(); fromHash(); }
});
// for the sound (sound.js): what is moving, and why
App.motion = () => ({ aim: tween ? tween.t : null, drag: !!(drag && drag.moved > 4), pinch: ptrs.size === 2, ride, reveal: VU.uReveal.value, flat, home: homeDist() });
App.hitGlobe = hitGlobe;
// the opening once more: the verses wrap around the globe again
App.replayOpening = RM || App.no3d ? null : () => {
  if (morph) return; if (ride) ride.t0 = -1e9; stopJourney(); stopPath(); openReader(false); clearSel(); clearFocus(); trail.length = 0; showBack(); tween = null;
  if (SP.v > 0 || SP.to > 0) { SP.v = SP.to = 0; placeBodies(0); settleSpread(); showSpread(); }
  cam.vYaw = cam.vPitch = 0; cam.T.set(0, 0, 0); cam.rad = 1; qUpright(dirLL(HOME.lon, HOME.lat, new THREE.Vector3()), cam.q); cam.tDist = homeDist(); cam.dist = 7.5; revealStart = 0; VU.uReveal.value = 0; document.body.classList.add('intro'); wake();
};
App.ready = true;
// Coming back or following a link? The app marks every address it writes itself (the mark stays with that page of the browser's
// history, never in the link). So a marked address is a reload or a restored tab, and the site opens fresh with the box closed;
// an unmarked one was followed, typed or pasted: the sphere comes first, turned to that verse with its small card at the side,
// and Read opens the page. A site started from the Home Screen always opens fresh.
if (location.hash && (history.state?.own || navigator.standalone || matchMedia('(display-mode: standalone)').matches)) cleanAddress();
const slow = setTimeout(() => partIs('slow'), 10000);            // the panels still wait for their part: now they offer to try again
try { TH = (await import('./themes.js')).init(App, { load: loadThemes, labels: { col: COL, gap: GAP0, spread: () => SP.to > 0, still: RM, THREE, scene, look: LG,
  changed: () => { vGeo.attributes.aColor.needsUpdate = true; if (!flat && !SP.moving) { GAP.set(GAP0); sendRoom(); } } } }); } catch (e) { console.error('themes failed', e); }
// features: listening, sound, people and places, plans and constellations, settings
// A file lost on the way is asked for again before giving up, under a new name, since a browser may remember that the old one failed
const extras = async () => { for (let k = 1; ; k++) try { return await import('./extra.js' + (k > 1 ? '?again=' + k : '')); } catch (e) { if (k > 2) throw e; await new Promise(r => setTimeout(r, 1000 * k)); } };
try { const X = await extras(); await X.init(App); TH?.wrap(); clearTimeout(slow); partIs('here'); } catch (e) { clearTimeout(slow); partIs('lost'); console.error('extras failed', e); toast('Some parts couldn’t load. Check your connection, then reload the page.', 9000); }
try { initBeside(App); } catch (e) { console.error('two screens failed', e); }
if (location.hash) fromHash();   // a shared link opens its verse at once
if (App.no3d && sel < 0 && !SOLO) App.readNow();
}
