// BSB Sphere: core engine. Text: Berean Standard Bible (public domain).
import * as THREE from 'three';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lnum = $('#lnum'), lbar = $('#lbar');
const fail = msg => { lnum.textContent = msg; lnum.style.color = '#ff8a8a'; };
addEventListener('error', e => { if (!$('#loader').classList.contains('done')) fail('Something went wrong: ' + (e.message || 'unknown error')); });

const BOOKS = ['Genesis','Exodus','Leviticus','Numbers','Deuteronomy','Joshua','Judges','Ruth','1 Samuel','2 Samuel','1 Kings','2 Kings','1 Chronicles','2 Chronicles','Ezra','Nehemiah','Esther','Job','Psalms','Proverbs','Ecclesiastes','Song of Solomon','Isaiah','Jeremiah','Lamentations','Ezekiel','Daniel','Hosea','Joel','Amos','Obadiah','Jonah','Micah','Nahum','Habakkuk','Zephaniah','Haggai','Zechariah','Malachi','Matthew','Mark','Luke','John','Acts','Romans','1 Corinthians','2 Corinthians','Galatians','Ephesians','Philippians','Colossians','1 Thessalonians','2 Thessalonians','1 Timothy','2 Timothy','Titus','Philemon','Hebrews','James','1 Peter','2 Peter','1 John','2 John','3 John','Jude','Revelation'];
const ALIAS = 'gen ge gn|ex exo exod|lev lv le|num nm nu nb|deut dt de deu|josh jos jsh|judg jdg jg jdgs|ru rut rth|1sam 1sa 1sm 1s|2sam 2sa 2sm 2s|1kgs 1ki 1kin 1k 1kings|2kgs 2ki 2kin 2k 2kings|1chr 1ch 1chron|2chr 2ch 2chron|ezr|neh ne|est esth|jb|ps psa psalm pss psm|pr prov prv pro|ecc eccl ec qoh eccles|song sos ss songofsongs canticles sng|isa is|jer je jr|lam la|ezek eze ezk|dan dn da|hos ho|joe jl|am amo|ob obad oba|jon jnh|mic mi|nah na|hab hb|zeph zep zp|hag hg|zech zec zc|mal ml|mt matt mat|mk mrk mar mr|lk luk lu|jn jhn joh jo|ac act|ro rom rm|1cor 1co|2cor 2co|gal ga|eph ephes|phil php pp|col co|1thess 1th 1thes|2thess 2th 2thes|1tim 1ti 1tm|2tim 2ti 2tm|tit ti|phlm phm philem|heb he|jas jm jam|1pet 1pe 1pt 1p|2pet 2pe 2pt 2p|1jn 1jo 1jhn 1joh|2jn 2jo 2jhn 2joh|3jn 3jo 3jhn 3joh|jud jde|rev re rv revelations apocalypse'.split('|');
const GROUPS = [
  { n: 'Torah', c: '#ffb547', a: 0, b: 4 }, { n: 'History', c: '#ec7a3c', a: 5, b: 16 }, { n: 'Wisdom & Poetry', c: '#f6a8a0', a: 17, b: 21 },
  { n: 'Major Prophets', c: '#cf4a2e', a: 22, b: 26 }, { n: 'Minor Prophets', c: '#d6935a', a: 27, b: 38 }, { n: 'Gospels', c: '#fff0cc', a: 39, b: 42 },
  { n: 'Acts', c: '#f3d26b', a: 43, b: 43 }, { n: 'Pauline Epistles', c: '#ff8462', a: 44, b: 56 }, { n: 'General Epistles', c: '#e8bd8f', a: 57, b: 64 }, { n: 'Revelation', c: '#e8436a', a: 65, b: 65 }];
const groupOf = BOOKS.map((_, b) => GROUPS.findIndex(g => b >= g.a && b <= g.b));
const bColor = b => GROUPS[groupOf[b]].c;
const norm = s => s.toLowerCase().replace(/[\s.]/g, '');
const AL = new Map();
BOOKS.forEach((n, b) => { AL.set(norm(n), b); ALIAS[b].split(' ').forEach(a => AL.set(a, b)); });
const JOURNEY = [['Genesis',1,1],['Genesis',1,27],['Exodus',3,14],['Deuteronomy',6,4],['Joshua',1,9],['Psalms',23,1],['Psalms',46,10],['Proverbs',3,5],['Isaiah',40,31],['Isaiah',53,5],['Jeremiah',29,11],['Micah',6,8],['Matthew',5,9],['Matthew',11,28],['John',1,1],['John',3,16],['John',11,25],['Romans',8,28],['1 Corinthians',13,4],['Philippians',4,13],['Hebrews',11,1],['1 John',4,8],['Revelation',21,4],['Revelation',22,21]];
const ERAS = [['Creation','Genesis',1],['The Flood','Genesis',7],['Abram called','Genesis',12],['The Exodus','Exodus',14],['Sinai','Exodus',20],['Into the land','Joshua',3],['The judges','Judges',2],['David anointed','1 Samuel',16],['The temple built','1 Kings',6],['The kingdom divides','1 Kings',12],['Samaria falls','2 Kings',17],['Jerusalem falls','2 Kings',25],['Return from exile','Ezra',1],['Jesus is born','Luke',2],['The cross','John',19],['Pentecost','Acts',2],['Paul’s letters','Romans',1],['Revelation','Revelation',1]];
const fmtYear = y => y <= 0 ? `${1 - y} BC` : `AD ${y}`;

// ---------- events ----------
const App = window.App = { L: {}, on(e, f) { (this.L[e] ||= []).push(f); }, emit(e, a) { for (const f of this.L[e] || []) try { f(a); } catch (err) { console.error(err); } } };

// ---------- loading ----------
const SIZES = { 'bsb.json': 3952894, 'xref.json': 1874706, 'quotes.json': 8780, 'chron.json': 10767 };
const TOTAL = Object.values(SIZES).reduce((a, b) => a + b, 0);
let got = 0;
const prog = n => { got += n; lbar.style.width = (Math.min(1, got / TOTAL) * 100).toFixed(1) + '%'; lnum.textContent = (got / 1048576).toFixed(1) + ' of ' + (TOTAL / 1048576).toFixed(1) + ' MB'; };
async function load(url, onp) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body || !r.body.getReader) { const t = await r.text(); onp && onp(t.length); return JSON.parse(t); }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onp && onp(value.length); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}
App.load = load;

try {
  const [chRaw, xRaw, quotes, chron] = await Promise.all([load('bsb.json', prog), load('xref.json', prog), load('quotes.json', prog), load('chron.json', prog)]);
  lnum.textContent = 'Winding the sphere…';
  await new Promise(r => setTimeout(r, 30));
  await main(chRaw, xRaw, quotes, chron);
} catch (e) { fail('Could not load: ' + e.message); console.error(e); }

async function main(chRaw, xRaw, QUOTES, CHRON) {
// ---------- data ----------
const N = chRaw.reduce((s, c) => s + c[2].length, 0);
const T = new Array(N), vb = new Uint8Array(N), vc = new Uint16Array(N), vv = new Uint16Array(N), chOf = new Uint16Array(N);
const CH = [], bookFirst = new Int32Array(66), bookN = new Int32Array(66), bookCh = BOOKS.map(() => []);
let g = 0, words = 0;
chRaw.forEach(([b, c, vs], ci) => {
  if (!bookCh[b].length) bookFirst[b] = g;
  CH.push({ b, c, s: g, n: vs.length }); bookCh[b].push(ci);
  vs.forEach((t, k) => { T[g] = t; vb[g] = b; vc[g] = c; vv[g] = k + 1; chOf[g] = ci; words += t ? t.split(' ').length : 0; g++; });
  bookN[b] += vs.length;
});
const off = new Uint32Array(N + 1); let xn = 0;
xRaw.forEach((a, i) => { off[i] = xn; xn += a.length / 3; }); off[N] = xn;
const xt = new Uint16Array(xn), xs = new Uint8Array(xn), xv = new Uint16Array(xn);
xRaw.forEach((a, i) => { for (let k = 0, o = off[i]; k < a.length; k += 3, o++) { xt[o] = a[k]; xs[o] = a[k + 1]; xv[o] = a[k + 2]; } });
const quoteOf = new Map(), quotedBy = new Map();
for (const [nt, ot, sp] of QUOTES) { (quoteOf.get(nt) || quoteOf.set(nt, []).get(nt)).push([ot, sp]); (quotedBy.get(ot) || quotedBy.set(ot, []).get(ot)).push(nt); }
$('#stats').textContent = `66 books · ${CH.length.toLocaleString()} chapters · ${N.toLocaleString()} verses · ${words.toLocaleString()} words`;
const ref = i => `${BOOKS[vb[i]]} ${vc[i]}:${vv[i]}`;
const refR = (i, s) => s ? `${ref(i)}–${vv[i] + s}` : ref(i);
const chRef = ci => `${BOOKS[CH[ci].b]} ${CH[ci].c}`;
const verseIdx = (b, c, v) => { const ci = bookCh[b][Math.min(Math.max(c, 1), bookCh[b].length) - 1]; const C = CH[ci]; return C.s + Math.max(0, Math.min(v, C.n) - 1); };
const slug = i => `${BOOKS[vb[i]].toLowerCase().replace(/ /g, '-')}-${vc[i]}-${vv[i]}`;
const clip = (s, n) => s.length > n ? s.slice(0, s.lastIndexOf(' ', n) > n * .6 ? s.lastIndexOf(' ', n) : n) + '…' : s;
Object.assign(App, { N, T, vb, vc, vv, chOf, CH, BOOKS, GROUPS, groupOf, bookCh, bookFirst, bookN, ref, refR, chRef, slug, esc, clip, bColor, verseIdx, QUOTES, quoteOf, quotedBy, CHRON, fmtYear, off, xt, xv, parseRef });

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
const LAY = { canon: spiral(SEQ.canon), chron: spiral(SEQ.chron), theme: null };
let THEMES = null;
let layout = 'canon';
const P = new Float32Array(LAY.canon), TO = new Float32Array(LAY.canon);
const LON = new Float64Array(N), LAT = new Float32Array(N);
const calcLL = () => { for (let i = 0; i < N; i++) { LON[i] = Math.atan2(P[i * 3 + 2], P[i * 3]); LAT[i] = Math.asin(Math.max(-1, Math.min(1, P[i * 3 + 1]))); } };
calcLL();
async function loadThemes() {
  if (THEMES) return THEMES;
  toast('Gathering the themes…');
  const t = await load('themes.json');
  const out = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const lo = t.pos[i * 2] / 1e4, la = t.pos[i * 2 + 1] / 1e4; out[i * 3] = Math.cos(la) * Math.cos(lo); out[i * 3 + 1] = Math.sin(la); out[i * 3 + 2] = Math.cos(la) * Math.sin(lo); }
  LAY.theme = out; t.count = new Int32Array(t.names.length); for (const l of t.label) t.count[l]++;
  THEMES = App.THEMES = t; return t;
}

// ---------- colours and attributes ----------
const GC = GROUPS.map(gr => new THREE.Color(gr.c));
const SV = new Float32Array(N), COL = new Float32Array(N * 3), SZ = new Float32Array(N), PH = new Float32Array(N), GR = new Float32Array(N), BK = new Float32Array(N), ORD = new Float32Array(N), HI = new Float32Array(N), RD = new Float32Array(N);
let avg = 0; for (let i = 0; i < N; i++) avg += T[i].length; avg /= N;
for (let i = 0; i < N; i++) {
  const c = GC[groupOf[vb[i]]], j = 0.9 + Math.random() * 0.2;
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
const BKC = [], BKR = BOOKS.map((_, b) => 0.05 + 0.2 * Math.sqrt(bookN[b] / 2461));
GROUPS.forEach((gr, g) => { const n = gr.b - gr.a + 1, d = Math.min(0.5, 2 * Math.PI * 0.85 / n); for (let k = 0; k < n; k++) { const a = GANG[g] + (k - (n - 1) / 2) * d; BKC[gr.a + k] = [RING[g] * Math.cos(a), 0.05 * Math.sin(k * 1.9 + g), -RING[g] * Math.sin(a)]; } });
const SECP = new Float32Array(N * 3), BKP = new Float32Array(N * 3), CEN = new Float32Array(N * 3), RAD = new Float32Array(N).fill(1);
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
      RAD[i] = 1 + (SECR[g] - 1) * k;
    } else {
      const k = sm((v - 1) * 1.3 - st), c0 = SECC[g], c1 = BKC[b];
      for (let q = 0; q < 3; q++) { P[o + q] = SECP[o + q] + (BKP[o + q] - SECP[o + q]) * k; CEN[o + q] = c0[q] + (c1[q] - c0[q]) * k; }
      RAD[i] = SECR[g] + (BKR[b] - SECR[g]) * k;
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
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { fail('This view needs WebGL, which this browser has turned off.'); return; }
let DPR = Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.setClearColor(0x0a0705, 1);
stage.appendChild(renderer.domElement);
const cv = renderer.domElement;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 300);
const U = { uTime: { value: 0 } };
const NOISE = `float h3(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+1.7;a*=.5;}return s;}`;
const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 32), new THREE.ShaderMaterial({
  uniforms: U, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader: `uniform float uTime;varying vec3 vP;${NOISE}
  void main(){vec3 d=vP;float t=uTime*0.004;
    float n=fbm(d*1.6+vec3(t,0.,-t));float m=fbm(d*3.4+vec3(4.0)-t);
    float band=exp(-pow(dot(d,normalize(vec3(.35,.8,-.45)))*2.2,2.0));
    vec3 c=vec3(0.0046,0.0026,0.0014);
    c+=vec3(0.040,0.018,0.008)*smoothstep(.38,.9,n)*(0.4+band);
    c+=vec3(0.042,0.010,0.006)*pow(smoothstep(.45,1.,m),2.0)*band;
    c+=vec3(0.030,0.020,0.006)*pow(smoothstep(.5,1.,n*m*1.6),2.0);
    gl_FragColor=vec4(c,1.0);
    #include <colorspace_fragment>
  }`
}));
sky.renderOrder = -10; scene.add(sky);
{
  const n = 4200, p = new Float32Array(n * 3), s = new Float32Array(n), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 60, q = Math.sqrt(1 - u * u);
    p.set([r * q * Math.cos(a), r * u, r * q * Math.sin(a)], i * 3);
    s[i] = Math.pow(Math.random(), 3) * 2.2 + 0.4;
    const w = Math.random(); c.set(w < .3 ? [1, .78, .55] : w < .6 ? [1, .88, .72] : [1, .95, .88], i * 3);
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
const globe = new THREE.Mesh(new THREE.SphereGeometry(0.972, 128, 96), new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN,vV,vP;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vP=position;gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `varying vec3 vN,vV,vP;${NOISE}void main(){float f=1.0-max(dot(vN,vV),0.0);float n=fbm(vP*5.0);
    vec3 c=vec3(0.003,0.0016,0.0008)+vec3(0.010,0.005,0.0025)*n+vec3(0.17,0.075,0.025)*pow(f,3.2);
    gl_FragColor=vec4(c,1.0);
    #include <colorspace_fragment>
  }`
}));
scene.add(globe);
const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.2, 96, 64), new THREE.ShaderMaterial({
  uniforms: { uK: { value: 1 } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform float uK;varying vec3 vN;void main(){float i=pow(smoothstep(0.0,0.62,-vN.z),2.2)*uK;vec3 c=mix(vec3(0.85,0.36,0.12),vec3(1.0,0.78,0.45),pow(i,2.0)*0.45);gl_FragColor=vec4(c*i*0.2,1.0);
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
const arcMat = (base, pulse, speed) => new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uBase: { value: base }, uPulse: { value: pulse }, uSpeed: { value: speed }, uOp: { value: 0 } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 aC;attribute float aT,aPh;varying vec3 vC;varying float vT,vPh;void main(){vC=aC;vT=aT;vPh=aPh;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform float uTime,uBase,uPulse,uSpeed,uOp;varying vec3 vC;varying float vT,vPh;
    void main(){float hd=fract(uTime*uSpeed+vPh)*1.3-0.15;float d=vT-hd;float p=exp(-d*d*140.0)*step(d,0.04);
      float body=0.3+0.7*sin(3.14159*vT);float a=(uBase*body+uPulse*p)*uOp;
      gl_FragColor=vec4(vC*(1.0+p*1.5),a);
      #include <colorspace_fragment>
    }`
});
const A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), Q3 = new THREE.Vector3();
const GOLD = new THREE.Color('#f2994a');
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
  const h = (fixed ? 0.012 : 0.02) + (fixed ? 0.3 : 0.42) * Math.pow(th / Math.PI, 0.85), r = 1.004 + h * Math.sin(Math.PI * t);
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
const top = [];
for (let i = 0; i < N; i++) for (let o = off[i]; o < off[i + 1]; o++) if (xt[o] > i && xv[o] >= 24) top.push([i, xt[o], xv[o]]);
top.sort((a, b) => b[2] - a[2]);
const latMat = arcMat(0.034, 0.26, 0.05);
const latMesh = new THREE.LineSegments(new THREE.BufferGeometry(), latMat); scene.add(latMesh);
function buildLattice() {
  const lat = top.filter(([a, b]) => { A3.fromArray(P, a * 3); B3.fromArray(P, b * 3); return flat ? A3.distanceTo(B3) > 0.08 : A3.dot(B3) < 0.995; }).slice(0, App.quality === 'low' ? 1400 : 2600);
  latMesh.geometry.dispose(); latMesh.geometry = arcGeo(lat, 20);
}
buildLattice();
const selMat = arcMat(0.3, 1.0, 0.32);
const selMesh = new THREE.LineSegments(new THREE.BufferGeometry(), selMat); scene.add(selMesh);

// a point along the beam from verse a to verse b: the same curve the arcs draw
const arcPt = (a, b, t, out) => curve(a, b, t, out, false);
// ---------- light beams ----------
// Every beam is a ribbon drawn at a fixed width on screen: a hairline core with a soft halo.
// It stays crisp whether it runs across the far side of the sphere or right under the camera.
const RIB = { uRes: { value: new THREE.Vector2(1, 1) }, uDPR: { value: 1 } };
const RIB_VS = `uniform vec2 uRes;uniform float uDPR,uW;
  attribute vec3 aPrev,aNext,aC;attribute float aSide,aT,aPh;
  varying vec3 vC;varying float vT,vPh,vX,vOk;
  void main(){
    mat4 m=projectionMatrix*modelViewMatrix;
    vec4 c=m*vec4(position,1.0),p=m*vec4(aPrev,1.0),n=m*vec4(aNext,1.0);
    vOk=step(0.004,c.w);
    vec2 cs=c.xy/max(c.w,0.004),ps=p.xy/max(p.w,0.004),ns=n.xy/max(n.w,0.004);
    vec2 d1=(cs-ps)*uRes,d2=(ns-cs)*uRes;
    vec2 d=p.w>0.004&&n.w>0.004?normalize(d1+1e-5)+normalize(d2+1e-5):(n.w>0.004?d2:d1);
    d=normalize(d+1e-5);
    c.xy+=vec2(-d.y,d.x)*aSide*uW*uDPR/uRes*2.0*c.w;
    vC=aC;vT=aT;vPh=aPh;vX=aSide;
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
    varying vec3 vC;varying float vT,vPh,vX,vOk;${RIB_PROF}
    void main(){if(vOk<0.5)discard;float c=coreOf(vX,uCore),g=haloOf(vX);${frag}
      #include <colorspace_fragment>
    }`
});
function ribbonGeo(pts, col, ph, closed) {
  const n = pts.length, pos = new Float32Array(n * 6), pv = new Float32Array(n * 6), nx = new Float32Array(n * 6);
  const sd = new Float32Array(n * 2), tt = new Float32Array(n * 2), cc = new Float32Array(n * 6), pp = new Float32Array(n * 2).fill(ph);
  const ext = (a, b) => [2 * a.x - b.x, 2 * a.y - b.y, 2 * a.z - b.z];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = i > 0 ? pts[i - 1] : closed ? pts[n - 2] : null, b = i < n - 1 ? pts[i + 1] : closed ? pts[1] : null;
    const A = a ? [a.x, a.y, a.z] : ext(p, b), B = b ? [b.x, b.y, b.z] : ext(p, a);
    for (let s = 0; s < 2; s++) {
      const v = i * 2 + s;
      pos.set([p.x, p.y, p.z], v * 3); pv.set(A, v * 3); nx.set(B, v * 3);
      sd[v] = s ? 1 : -1; tt[v] = i / (n - 1); cc.set([col.r, col.g, col.b], v * 3);
    }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aPrev', new THREE.BufferAttribute(pv, 3));
  g.setAttribute('aNext', new THREE.BufferAttribute(nx, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(sd, 1));
  g.setAttribute('aT', new THREE.BufferAttribute(tt, 1)); g.setAttribute('aC', new THREE.BufferAttribute(cc, 3));
  g.setAttribute('aPh', new THREE.BufferAttribute(pp, 1)); g.setIndex(idx);
  return g;
}
const ribMesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };
// resting beams from the selected verse: quiet hairlines in the colour of where they land,
// with a single small spark travelling out along each one
const tubeMat = ribMat(3.2, 0.34, `
  float hd=fract(uTime*0.2+vPh)*1.3-0.15;float d=vT-hd;float sp=exp(-d*d*1400.0)*step(d,0.01);
  float rise=smoothstep(0.0,0.08,vT);
  float body=0.34+0.2*smoothstep(0.75,1.0,vT);
  float a=(c*(body+1.3*sp)+g*(0.09+0.35*sp))*rise*uOp*uBright;
  gl_FragColor=vec4(mix(vC,vec3(1.0,0.95,0.86),c*(0.2+0.6*sp)),a);`, { uBright: { value: 1 } });
const tubes = new THREE.Group(); scene.add(tubes);
const C3 = new THREE.Color();
function beamPts(a, b, n = 72) { const pts = []; for (let k = 0; k <= n; k++) pts.push(arcPt(a, b, k / n, new THREE.Vector3())); return pts; }
function beamTube(a, b, rad, col, ph) { return ribbonGeo(beamPts(a, b), col, ph, false); }
function clearGroup(gr) { for (const m of [...gr.children]) { m.geometry.dispose(); gr.remove(m); } }

// a thread between two verses: one golden ribbon, drawn in step by step, with a light running its whole length
const strandMat = ribMat(4.2, 0.36, `
  float s=vPh+vT;if(s>uGrow)discard;
  float hd=mod(uTime*1.5,uLen+2.0)-0.5;float d=s-hd;float sp=exp(-d*d*(d>0.0?300.0:14.0));
  float tip=exp(-(uGrow-s)*9.0)*step(uGrow,uLen-0.001);sp=max(sp,tip);
  float a=(c*(0.7+0.9*sp)+g*(0.16+0.4*sp))*uOp;
  gl_FragColor=vec4(mix(vC,vec3(1.0,0.95,0.86),c*(0.2+0.6*sp)),a);`, { uGrow: { value: 0 }, uLen: { value: 1 } });
const strand = new THREE.Group(); scene.add(strand);
function buildStrand() {
  clearGroup(strand); const v = focus && focus.strand; if (!v) return;
  strandMat.uniforms.uLen.value = v.length - 1;
  for (let k = 1; k < v.length; k++) strand.add(ribMesh(ribbonGeo(beamPts(v[k - 1], v[k]), GOLD, k - 1, false), strandMat));
}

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
  gl_FragColor=vec4(mix(vC,vec3(1.0,0.97,0.9),c*0.75),(aA+aW)*uOp);`, { uHead: HEAD });
const rideGroup = new THREE.Group(); scene.add(rideGroup);
const RP = new THREE.Vector3(), RL = new THREE.Vector3(), RN = new THREE.Vector3(), RE = new THREE.Vector3(), RQ = new THREE.Vector3(), ORIGIN = new THREE.Vector3(), YUP = new THREE.Vector3(0, 1, 0);
const glowTex = (stops, sz = 64) => { const c = document.createElement('canvas'); c.width = c.height = sz; const x = c.getContext('2d'), h = sz / 2, g2 = x.createRadialGradient(h, h, 0, h, h, h); for (const [o, col] of stops) g2.addColorStop(o, col); x.fillStyle = g2; x.fillRect(0, 0, sz, sz); return new THREE.CanvasTexture(c); };
// the comet: a pin-sharp white heart with a tight warm halo
const comet = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex([[0, 'rgba(255,255,250,1)'], [0.08, 'rgba(255,248,230,1)'], [0.2, 'rgba(255,205,130,.55)'], [0.5, 'rgba(255,150,60,.12)'], [1, 'rgba(255,120,40,0)']], 128), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
comet.scale.setScalar(0.03); comet.visible = false; scene.add(comet);
// the comet's tail: small embers that trail the dot along the beam
const tailTex = glowTex([[0, 'rgba(255,236,200,1)'], [0.25, 'rgba(255,170,80,.5)'], [1, 'rgba(255,110,40,0)']]);
const tail = Array.from({ length: 8 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tailTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return m; });
// the landing: a crisp ring of light that blooms where you arrive, then a fainter second wave
const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const g2 = x.createRadialGradient(128, 128, 96, 128, 128, 126); g2.addColorStop(0, 'rgba(255,200,120,0)'); g2.addColorStop(0.62, 'rgba(255,226,170,.95)'); g2.addColorStop(0.72, 'rgba(255,170,80,.45)'); g2.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = g2; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); burst.visible = false; scene.add(burst);
const burst2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); burst2.visible = false; scene.add(burst2);
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex([[0, 'rgba(255,252,240,1)'], [0.12, 'rgba(255,230,180,.9)'], [0.35, 'rgba(255,180,90,.3)'], [1, 'rgba(255,140,50,0)']], 128), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); flash.visible = false; scene.add(flash);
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
hudSt.textContent = `#rideHud{position:fixed;left:50%;top:calc(18px + env(safe-area-inset-top,0px));transform:translate(-50%,-8px);z-index:6;width:min(440px,calc(100vw - 32px));padding:12px 16px 13px;border-radius:16px;background:rgba(22,15,10,.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.08);box-shadow:0 18px 50px rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .35s,transform .35s;text-align:center}
#rideHud.on{opacity:1;transform:translate(-50%,0)}
.rh-route{display:flex;align-items:center;justify-content:center;gap:10px;font:600 15px/1.2 var(--sans);letter-spacing:.01em}
.rh-route svg{color:var(--mute);flex:none}
.rh-from{color:var(--mute);font-weight:500}
.rh-bar{height:2px;margin:10px 4px 0;border-radius:2px;background:rgba(255,255,255,.08);overflow:hidden}
.rh-bar i{display:block;height:100%;width:0;border-radius:2px;background:linear-gradient(90deg,rgba(242,153,74,.2),var(--c,#f2994a));box-shadow:0 0 8px var(--c,#f2994a)}
.rh-text{margin:9px 0 0;font:500 16px/1.38 var(--serif);color:#efe8d8;opacity:0;transition:opacity .6s;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.rh-text.on{opacity:1}
body.riding #top,body.riding #dock,body.riding #labels,body.riding #hint{opacity:0!important;pointer-events:none}
@media (min-width:701px){body.reading #rideHud{left:calc((100vw - var(--rw) - 32px) / 2)}}
@media (max-width:700px){#rideHud{padding:10px 14px 11px}.rh-text{font-size:15px}body.riding #reader,body.riding #side{transform:translateY(calc(100% + 20px))!important}}
@media (prefers-reduced-motion:reduce){#rideHud{transition:none}}`;
document.head.appendChild(hudSt);
const hudBar = hud.querySelector('.rh-bar i'), hudText = hud.querySelector('.rh-text');
function buildRide(a, b) {
  clearGroup(rideGroup);
  rideGroup.add(ribMesh(ribbonGeo(beamPts(a, b, 160), C3.set('#ffd9a0'), 0, false), rideMat));
}
// breadcrumbs: every ride remembers where it began, and Back rides you home in reverse
const trail = [];
const backBtn = $('#bBack');
function showBack() {
  const on = trail.length > 0 && !ride; backBtn.hidden = !on;
  if (on) { const p = trail[trail.length - 1]; backBtn.querySelector('span').textContent = ref(p); backBtn.style.setProperty('--c', bColor(vb[p])); }
}
backBtn.onclick = () => { if (!trail.length || ride) return; const p = trail.pop(); App.emit('userSelect'); if (sel < 0) { select(p); showBack(); return; } rideTo(p, { back: true, dist: Math.min(cam.dist, 1.75) }); };
App.back = () => backBtn.onclick();
const RU = new THREE.Vector3(), LK = new THREE.Vector3(), LOOK0 = new THREE.Vector3();
function rideTo(to, opt = {}) {
  if (sel >= 0 && to !== sel && !opt.back && view.fly === false && !ride) { trail.push(sel); if (trail.length > 40) trail.shift(); select(to, opt); showBack(); landBurst(to, 1); return; }
  if (sel < 0 || to === sel || morph || RM || ride || SP.moving) { select(to, opt); return; }
  A3.fromArray(P, sel * 3); B3.fromArray(P, to * 3);
  const span = flat ? A3.distanceTo(B3) : Math.acos(Math.max(-1, Math.min(1, A3.dot(B3))));
  if (span < (flat ? 0.01 : 0.03)) { select(to, opt); return; }
  if (!path) stopJourney(); tween = null; cam.vYaw = cam.vPitch = 0;
  // where the ride settles: above the verse on the sphere, or above it on its own planet
  const o = to * 3, end = {};
  if (flat) { end.T = new THREE.Vector3(CEN[o], CEN[o + 1], CEN[o + 2]); end.rad = RAD[to]; end.dist = RAD[to] * 1.7; end.dir = B3.clone().sub(end.T).normalize(); }
  else { end.T = new THREE.Vector3(); end.rad = 1; end.dist = 1.62; end.dir = B3.clone().normalize(); }
  end.pos = end.T.clone().addScaledVector(end.dir, end.dist);
  end.q = qToward(end.dir, new THREE.Quaternion()); end.up = new THREE.Vector3(0, 1, 0).applyQuaternion(end.q);
  const hs = flat ? Math.max(1, Math.min(6, span * 0.7)) : 1;
  const dur = flat ? 1700 + 900 * Math.min(1, span / 8) : 1500 + 900 * Math.min(1, span / 2.2);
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
function rideFrame(now) {
  const r = ride, u = Math.min(1, (now - r.t0) / r.dur);
  const wIn = sstep(0, 0.3, u), wOut = sstep(0.7, 1, u);
  const t = ease(Math.max(0, Math.min(1, (u - 0.05) / 0.85)));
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
vGeo.setAttribute('aOrd', new THREE.BufferAttribute(ORD, 1));
const hiAttr = new THREE.BufferAttribute(HI, 1); hiAttr.setUsage(THREE.DynamicDrawUsage); vGeo.setAttribute('aHi', hiAttr);
const rdAttr = new THREE.BufferAttribute(RD, 1); vGeo.setAttribute('aRead', rdAttr);
const svAttr = new THREE.BufferAttribute(SV, 1); vGeo.setAttribute('aSaved', svAttr);
const cenAttr = new THREE.BufferAttribute(CEN, 3), radAttr = new THREE.BufferAttribute(RAD, 1);
vGeo.setAttribute('aCen', cenAttr); vGeo.setAttribute('aRad', radAttr);
// FX: a light level per verse that a mode (music, time, compline) can paint; GRAV: how heavily each verse is linked
const FX = new Float32Array(N).fill(1), GRAV = new Float32Array(N).fill(1);
const fxAttr = new THREE.BufferAttribute(FX, 1); fxAttr.setUsage(THREE.DynamicDrawUsage); vGeo.setAttribute('aFx', fxAttr);
const DEG = App.degree = new Uint16Array(N);
{ const pair = new Set(); for (let i = 0; i < N; i++) for (let o = off[i]; o < off[i + 1]; o++) { const j = xt[o], k = i < j ? i * N + j : j * N + i; if (i !== j && !pair.has(k)) { pair.add(k); DEG[i]++; DEG[j]++; } } }
{ const mx = DEG.reduce((a, b) => Math.max(a, b), 1); for (let i = 0; i < N; i++) GRAV[i] = 0.35 + 4.6 * Math.pow(DEG[i] / mx, 0.8); }
// phase, group, book and gravity never change, so they share one slot: WebGL only guarantees 16
{ const pk = new Float32Array(N * 4); for (let i = 0; i < N; i++) { pk[i * 4] = PH[i]; pk[i * 4 + 1] = GR[i]; pk[i * 4 + 2] = BK[i]; pk[i * 4 + 3] = GRAV[i]; } vGeo.setAttribute('aPack', new THREE.BufferAttribute(pk, 4)); }
App.fx = { a: FX, on: false, touch() { fxAttr.needsUpdate = true; } }; App.gravity = false;
posAttr.setUsage(THREE.DynamicDrawUsage); cenAttr.setUsage(THREE.DynamicDrawUsage); radAttr.setUsage(THREE.DynamicDrawUsage);
vGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);
const VU = {
  uTime: U.uTime, uScale: { value: 1000 }, uWorld: { value: 0.013 }, uReveal: { value: RM ? 2 : 0 }, uFocus: { value: 0 }, uMorph: { value: 0 },
  uCam: { value: new THREE.Vector3() }, uMask: { value: new Array(10).fill(1) }, uPrev: { value: -1 }, uLight: { value: 0 }, uFlat: { value: 0 }, uHeat: { value: 0 }, uFx: { value: 0 }, uGrav: { value: 0 }
};
const vMat = new THREE.ShaderMaterial({
  uniforms: VU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `uniform float uTime,uScale,uWorld,uReveal,uFocus,uPrev,uMorph,uLight,uFlat,uHeat,uFx,uGrav;uniform vec3 uCam;uniform float uMask[10];
    attribute vec3 aColor,aTo,aCen;attribute vec4 aPack;attribute float aSize,aHi,aOrd,aRead,aRad,aSaved,aFx;varying vec3 vColor;varying float vA;
    void main(){
      float aPhase=aPack.x,aGroup=aPack.y,aBook=aPack.z,aGrav=aPack.w;
      float m=clamp(uMorph*1.35-aPhase*0.35,0.0,1.0);m=m*m*(3.0-2.0*m);
      vec3 p=position;
      if(uMorph>0.0){p=normalize(mix(position,aTo,m)+vec3(1e-4))*(1.0+0.32*sin(3.14159*m)*(0.25+aPhase));}
      vec4 mv=modelViewMatrix*vec4(p,1.0);
      float since=uReveal-aOrd;float rv=clamp(since/0.02,0.0,1.0);float flare=rv*exp(-max(since,0.0)*38.0);
      float pv=(uPrev>-0.5&&abs(aBook-uPrev)<0.5)?1.0:0.0;
      float hi=max(aHi,pv*0.9);
      float mk=uMask[int(aGroup+0.5)];
      float tw=0.8+0.2*sin(uTime*1.3+aPhase*6.2831);
      vec3 dc=uCam-aCen;float cl=length(dc);float rr=max(aRad,0.001);float ca=dot(normalize(p-aCen+vec3(1e-6)),dc)/cl;float edge=smoothstep(rr/cl,rr/cl+0.22,ca);
      float foc=max(uFocus,(uPrev>-0.5)?0.75:0.0);
      float keep=max(hi>0.5?1.0:0.11,aSaved*0.8);
      float rd=step(0.01,aRead);
      float lit=mix(1.0,mix(0.13,1.25,rd),uLight)*mix(1.0,mix(0.45,1.0+0.5*aRead,rd),uHeat);
      vA=rv*mix(1.0,keep,foc)*mix(0.07,1.0,mk)*tw*(0.3+0.7*edge)*0.82*lit*mix(1.0,aFx,uFx)*mix(1.0,clamp(aGrav,0.3,1.4),uGrav);
      float s=aSize*(1.0+0.7*min(hi,1.4))*(1.0+flare*2.2)*(1.0+rd*uLight*0.35)*(1.0+aSaved*(1.1+0.25*sin(uTime*1.6+aPhase*6.0)));
      if(aHi>2.0) s*=1.6+0.3*sin(uTime*3.5);
      s*=mix(1.0,0.75+0.45*aFx,uFx)*mix(1.0,aGrav,uGrav);
      s*=pow(max(aRad,0.02),0.8);
      vec3 col=mix(aColor,vec3(1.0,0.78,0.36),rd*uLight*0.6);
      // the heat map: read once glows ember, read often burns gold-white
      vec3 heat=aRead<0.5?mix(vec3(0.78,0.22,0.07),vec3(1.0,0.56,0.16),aRead*2.0):mix(vec3(1.0,0.56,0.16),vec3(1.0,0.93,0.72),aRead*2.0-1.0);
      col=mix(col,heat,uHeat*rd);
      col=mix(col,vec3(1.0,0.9,0.66),aSaved*0.55);
      vColor=mix(col,vec3(1.0,0.95,0.85),clamp(hi*0.3,0.0,0.55)+flare*0.5)*(0.85+flare*1.4+min(hi,2.5)*0.28)*(1.0+max(aFx-1.0,0.0)*0.5*uFx);
      gl_PointSize=clamp(s*uWorld*uScale/(-mv.z+0.14*max(aRad,0.05)),1.3+0.9*uFlat,150.0);
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader: `varying vec3 vColor;varying float vA;
    void main(){vec2 p=gl_PointCoord-0.5;float d=length(p)*2.0;if(d>1.0)discard;
      float core=smoothstep(0.3,0.0,d);float glow=exp(-d*d*6.5)*0.55*(1.0-d);
      float a=(core+glow)*vA;if(a<0.003)discard;
      gl_FragColor=vec4(vColor,a);
      #include <colorspace_fragment>
    }`
});
const stars = new THREE.Points(vGeo, vMat); stars.renderOrder = 10; scene.add(stars);

// planet bodies (one per section and one per book), the central light, and the orbits
const bodies = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN,vV,vC;void main(){vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.0);vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vV=normalize(-mv.xyz);vC=instanceColor;gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `varying vec3 vN,vV,vC;void main(){float f=1.0-max(dot(vN,vV),0.0);vec3 c=vC*0.03+vC*0.5*pow(f,2.6);gl_FragColor=vec4(c,1.0);
    #include <colorspace_fragment>
  }`
}), 76);
{ const c = new THREE.Color(); for (let g = 0; g < 10; g++) bodies.setColorAt(g, c.set(GROUPS[g].c)); for (let b = 0; b < 66; b++) bodies.setColorAt(10 + b, c.set(bColor(b))); }
bodies.frustumCulled = false; bodies.visible = false; scene.add(bodies);
const BM = new THREE.Matrix4(), BV = new THREE.Vector3(), BQ = new THREE.Quaternion(), BS = new THREE.Vector3();
function placeBodies(v) {
  const ws = v <= 1 ? sstep(0.55, 1, v) : 1 - sstep(1, 1.4, v), wb = sstep(1.6, 2, v);
  for (let g = 0; g < 10; g++) bodies.setMatrixAt(g, BM.compose(BV.fromArray(SECC[g]), BQ, BS.setScalar(Math.max(1e-4, SECR[g] * 0.965 * ws))));
  for (let b = 0; b < 66; b++) bodies.setMatrixAt(10 + b, BM.compose(BV.fromArray(BKC[b]), BQ, BS.setScalar(Math.max(1e-4, BKR[b] * 0.965 * wb))));
  bodies.instanceMatrix.needsUpdate = true; bodies.visible = v > 0.5;
}
const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g2 = x.createRadialGradient(64, 64, 0, 64, 64, 64); g2.addColorStop(0, 'rgba(255,248,230,1)'); g2.addColorStop(0.18, 'rgba(255,214,150,.9)'); g2.addColorStop(0.45, 'rgba(255,150,60,.28)'); g2.addColorStop(1, 'rgba(255,110,30,0)'); x.fillStyle = g2; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
sun.visible = false; scene.add(sun);
const orbits = GROUPS.map((gr, g) => {
  const pts = []; for (let k = 0; k <= 160; k++) { const a = k / 160 * Math.PI * 2; pts.push(new THREE.Vector3(RING[g] * Math.cos(a), 0, -RING[g] * Math.sin(a))); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: gr.c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  l.visible = false; scene.add(l); return l;
});

let composer = null, bloom = null;
try {
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.6, 0.42, 0.22);
  composer.addPass(bloom); composer.addPass(new OutputPass());
} catch (e) { console.warn('bloom off', e); composer = null; }

// ---------- camera ----------
const cam = { lon: 0.9, lat: 0.62, dist: RM ? 3.3 : 9.5, tDist: 3.3, vYaw: 0, vPitch: 0, T: new THREE.Vector3(), rad: 1, q: new THREE.Quaternion() };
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
const HOME = { lon: 0.9, lat: 0.38 };
const homeDist = () => Math.max(3.3, 1.12 / Math.sin(Math.atan(Math.tan(THREE.MathUtils.degToRad(22.5)) * innerWidth / innerHeight)));
const solarDist = () => Math.min(60, 8.2 / Math.sin(Math.min(THREE.MathUtils.degToRad(22.5), Math.atan(Math.tan(THREE.MathUtils.degToRad(22.5)) * innerWidth / innerHeight))));
const minD = () => cam.rad > 0.01 ? cam.rad + 0.06 * Math.max(cam.rad, 0.3) : 0.3;
const maxD = () => flat || SP.to > 0 ? 64 : 8;
const zoomTo = f => { cam.tDist = Math.max(minD(), Math.min(maxD(), cam.rad + (cam.tDist - cam.rad) * f)); };
let tween = null, lastAct = performance.now();
const VO = { x: 0, y: 0 };
let W = 1, H = 1;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clampLat = l => Math.max(-1.42, Math.min(1.42, l));
function flyTo(lon, lat, dist, dur, T, rad) {
  if (T) cam.rad = rad ?? cam.rad; const toT = (T || cam.T).clone();
  const d = dirLL(lon, lat, new THREE.Vector3()), ang = Math.acos(Math.max(-1, Math.min(1, camDir(CD).dot(d))));
  tween = { t0: performance.now(), dur: RM ? 1 : (dur || 900 + ang * 700), f: { q: cam.q.clone(), dist: cam.dist, T: cam.T.clone() }, t: { q: qToward(d, new THREE.Quaternion()), dist, T: toT }, hop: flat || cam.rad !== 1 ? 0 : Math.min(1.4, ang * 0.55) * Math.max(0, 1 - (Math.min(dist, cam.dist) - 1) / 3) };
  cam.vYaw = cam.vPitch = 0;
}
const flyVerse = (i, dist, dur) => {
  if (!flat) return flyTo(LON[i], LAT[i], dist ?? Math.min(Math.max(cam.dist, 1.45), 1.75), dur, O3, 1);
  const o = i * 3, r = RAD[i], dx = P[o] - CEN[o], dy = P[o + 1] - CEN[o + 1], dz = P[o + 2] - CEN[o + 2], l = Math.hypot(dx, dy, dz) || 1;
  flyTo(Math.atan2(dz, dx), Math.asin(dy / l), r * Math.min(Math.max(dist ?? 1.7, 1.4), 3), dur, new THREE.Vector3(CEN[o], CEN[o + 1], CEN[o + 2]), r);
};
// look at a run or set of verses: on the sphere by direction, among the planets by their centre
function flyCentroid(list, sphereDist) {
  let x = 0, y = 0, z = 0, n = 0; for (const i of list) { x += P[i * 3]; y += P[i * 3 + 1]; z += P[i * 3 + 2]; n++; } if (!n) return;
  if (!flat) { const l = Math.hypot(x, y, z); if (l / n > 0.25) flyTo(Math.atan2(z, x), Math.asin(y / l), sphereDist, undefined, O3, 1); return; }
  const c = new THREE.Vector3(x / n, y / n, z / n); let r = 0; for (const i of list) r = Math.max(r, Math.hypot(P[i * 3] - c.x, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.z));
  flyTo(cam.lon, Math.max(0.35, Math.min(cam.lat, 0.9)), Math.max(0.5, r * 2.6), undefined, c, 0);
}
const range = (a, n) => ({ *[Symbol.iterator]() { for (let i = a; i < a + n; i++) yield i; } });
Object.assign(App, { flyTo, flyVerse, flyCentroid, cam });

function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setPixelRatio(DPR); renderer.setSize(W, H, false);
  if (composer) { composer.setPixelRatio(DPR); composer.setSize(W, H); }
  camera.aspect = W / H;
  RIB.uRes.value.set(W * DPR, H * DPR); RIB.uDPR.value = DPR;
  VU.uScale.value = H * DPR / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  drawRibbon();
}

// ---------- state: selection, focus, read ----------
let sel = -1, focus = null, journey = null;
const view = App.view = { arcs: true, thread: false, labels: true, bloom: true, fly: true };
const mask = new Array(10).fill(1);
let readAt = -1;
function applyHi() {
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
  const list = []; for (let o = off[sel]; o < off[sel + 1]; o++) list.push([sel, xt[o]]);
  for (const [ot] of quoteOf.get(sel) || []) list.push([sel, ot]);
  selMesh.geometry.dispose(); selMesh.geometry = arcGeo(list, 56);
  clearGroup(tubes);
  const seen = new Set();
  list.forEach(([a, b], k) => {
    if (seen.has(b) || seen.size >= 36) return; seen.add(b);
    A3.fromArray(P, a * 3); B3.fromArray(P, b * 3); if (A3.distanceToSquared(B3) < 1e-4) return;
    tubes.add(ribMesh(beamTube(a, b, 0, C3.set(bColor(vb[b])), (k * 0.137) % 1), tubeMat));
  });
  App.beamTargets = [...seen];
}
function buildLens() {
  buildStrand();
  lensMesh.geometry.dispose();
  if (!focus || (!focus.path && !focus.arcs)) { lensMesh.geometry = new THREE.BufferGeometry(); return; }
  const list = focus.arcs ? focus.arcs : focus.path.slice(0, 600).map((v, k, a) => k ? [a[k - 1], v] : null).filter(Boolean);
  lensMesh.geometry = arcGeo(list, focus.arcs ? 28 : 24, GOLD);
  lensMat.uniforms.uBase.value = focus.arcs ? 0.16 : 0.45; lensMat.uniforms.uPulse.value = focus.arcs ? 0.8 : 1.3;
}
function select(i, opt = {}) {
  if (i < 0 || i >= N || morph) return;
  const prev = sel, chChanged = sel < 0 || chOf[sel] !== chOf[i];
  sel = i; App.sel = i; readAt = -1;
  applyHi(); buildSel(); chLine.visible = layout !== 'theme'; selMat.uniforms.uOp.value = 1;
  if (opt.fly !== false) flyVerse(i, opt.dist, opt.dur);
  if (opt.open !== false) openReader(true);
  renderReader(chChanged, opt.quiet);
  try { history.replaceState(null, '', '#' + slug(i)); } catch (e) {}
  drawRibbon(); lastAct = performance.now();
  $('#live').textContent = `${ref(i)}. ${T[i]}`;
  if (sideName === 'books' && bookView >= 0 && bookView !== vb[i]) renderSide();
  App.emit('select', { i, prev, chChanged });
}
function clearSel() {
  sel = -1; App.sel = -1; applyHi(); chLine.visible = false; selMat.uniforms.uOp.value = 0; drawRibbon();
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
}
function setFocus(f) {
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
}
function clearFocus(key) { if (!key || (focus && focus.key === key)) { const k = focus?.key; setFocus(null); App.emit('focusCleared', k); } }
$('#focusX').onclick = () => { if (focus?.key === 'search') { qIn.value = ''; runSearch(); } else clearFocus(); };
App.setReadChapters = (set, heat) => { RD.fill(0); for (const ci of set) { const C = CH[ci]; if (C) RD.fill(heat ? Math.max(0.04, heat(ci)) : 1, C.s, C.s + C.n); } rdAttr.needsUpdate = true; drawRibbon(); };
App.setSaved = list => { SV.fill(0); for (const i of list) if (i >= 0 && i < N) SV[i] = 1; svAttr.needsUpdate = true; };
App.setHeat = on => { App.heat = on; };
// a caption over the sphere, for the verse of the day
App.showCaption = (r, t, col, ms = 9000) => { capR.textContent = r; capR.style.color = col || ''; capT.textContent = t; capBar.style.width = '0'; capEl.classList.add('on'); clearTimeout(App._capT); App._capT = setTimeout(() => { if (!journey && !path) capEl.classList.remove('on'); }, ms); };
App.on('userSelect', () => { if (!journey && !path) capEl.classList.remove('on'); });
App.setLight = on => { App.light = on; };
Object.assign(App, { select, clearSel, setFocus, clearFocus, applyHi, sel: -1 });

// ---------- layout morph ----------
let morph = null;
async function setLayout(name) {
  if (morph || name === layout) return;
  if (SP.v > 0.001 || SP.to > 0) { SP.pending = name; setSpread(0); return; }
  if (name === 'theme') { try { await loadThemes(); } catch (e) { toast('Could not load the themes'); return; } }
  TO.set(LAY[name]); toAttr.needsUpdate = true;
  morph = { t0: performance.now(), dur: RM ? 1 : 2600, name };
  document.querySelectorAll('[data-lay]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lay === name));
  stopJourney();
  const tags = { canon: 'Every verse from Genesis to Revelation, wound into one sphere.', chron: 'Every verse, re-wound in the order events happened (Ussher’s dating).', theme: 'Every verse, gathered by what it is about: 48 themes found from shared vocabulary.' };
  $('#tagline').textContent = tags[name];
  App.emit('layoutStart', name);
}
function endMorph() {
  layout = morph.name; App.layout = layout; morph = null;
  P.set(TO); posAttr.needsUpdate = true; VU.uMorph.value = 0;
  calcLL(); buildThread(); buildLattice(); buildSel(); buildLens();
  chLine.visible = sel >= 0 && layout !== 'theme'; applyHi();
  if (sel >= 0) flyVerse(sel, Math.max(1.7, Math.min(cam.dist, 2.4)));
  else flyTo(cam.lon, cam.lat, Math.max(cam.dist, homeDist()), undefined, O3, 1);
  App.emit('layout', layout);
}
document.querySelectorAll('[data-lay]').forEach(b => b.onclick = () => setLayout(b.dataset.lay));
App.setLayout = setLayout; App.layout = layout;

// ---------- spreading the sphere into a solar system ----------
const spreadIn = $('#spread'), spreadTicks = [...document.querySelectorAll('#cosmos .ticks span')];
function showSpread() {
  spreadIn.value = SP.to; const k = Math.round(SP.to);
  spreadTicks.forEach((t, j) => t.classList.toggle('on', j === k));
  spreadIn.setAttribute('aria-valuetext', ['One sphere', 'A planet per section', 'A planet per book'][k]);
  $('#gather').classList.toggle('hot', SP.to === 0);
}
function setSpread(to, fromSlider) {
  if (morph) return;
  to = Math.max(0, Math.min(2, to));
  const was = SP.to; SP.to = to; SP.moving = true; stopJourney();
  if (ride) ride.t0 = -1e9;
  if (!fromSlider) showSpread();
  if (to === 0 && was > 0) flyTo(cam.lon, Math.min(Math.max(cam.lat, 0.3), 0.7), homeDist(), 2200, O3, 1);
  else if (to > 0 && (was === 0 || !fromSlider)) flyTo(cam.lon, 0.62, solarDist() * (to < 1.5 ? 0.92 : 1), 2400, O3, 0);
}
function settleSpread() {
  SP.moving = false; flat = SP.v > 0.001;
  if (!flat) { P.set(LAY[layout]); CEN.fill(0); RAD.fill(1); posAttr.needsUpdate = cenAttr.needsUpdate = radAttr.needsUpdate = true; calcLL(); }
  buildThread(); buildLattice(); buildSel(); buildLens(); bandCache = null;
  if (SP.pending) { const n = SP.pending; SP.pending = null; setLayout(n); }
  App.emit('spread', SP.v);
}
spreadIn.addEventListener('input', () => setSpread(+spreadIn.value, true));
spreadIn.addEventListener('change', () => setSpread(Math.round(+spreadIn.value)));
$('#gather').onclick = () => setSpread(0);
Object.assign(App, { setSpread });
Object.defineProperty(App, 'spread', { get: () => SP.to });
showSpread();

// ---------- reader ----------
const rBody = $('#rBody');
rBody.innerHTML = `<div id="rTop"></div><div id="rChapHead" class="sec"></div><div class="chap" id="rChap"></div><p class="credit">Scripture: Berean Standard Bible, public domain. Cross-references: OpenBible.info (CC BY). Hebrew and Greek: STEPBible.org TAHOT/TAGNT (CC BY). People, places and dates: Theographic Bible Metadata (CC BY-SA). Quotations found by shared wording.</p>`;
let xAll = false, origOn = true, lexOpen = null, renderedCh = -1;
try { origOn = localStorage.getItem('bsb-orig') !== '0'; } catch (e) {}
function openReader(on) { document.body.classList.toggle('reading', on); if (!on) document.body.classList.remove('focusread'); }
App.openReader = openReader;
function renderReader(chChanged, quiet) {
  if (sel < 0) return;
  const i = sel, ci = chOf[i], C = CH[ci], gcol = bColor(vb[i]), gi = groupOf[vb[i]];
  $('#reader').style.setProperty('--c', gcol);
  $('#rGrp').innerHTML = `<i></i>${esc(GROUPS[gi].n)} · chapter ${C.c} of ${bookCh[C.b].length}${layout === 'chron' ? ` · c. ${fmtYear(CHRON.year[ci])}` : ''}${layout === 'theme' && THEMES ? ` · ${esc(THEMES.names[THEMES.label[i]])}` : ''}`;
  $('#rTitle').textContent = chRef(ci);
  if (!quiet) renderTop();
  else { const q = $('#rTop q'), m = $('#rTop .meta > span'); if (q) q.textContent = T[i]; if (m) m.textContent = `${ref(i)} · BSB`; }
  if (renderedCh !== ci) {
    renderedCh = ci;
    $('#rChapHead').innerHTML = `<span><b>${esc(chRef(ci))}</b> · ${C.n} verses</span>`;
    const chap = [];
    for (let k = C.s; k < C.s + C.n; k++) chap.push(`<p data-i="${k}"><sup>${vv[k]}</sup>${T[k] ? esc(T[k]) : '<span class="omit">Verse omitted in the BSB, following the earliest manuscripts.</span>'}${off[k + 1] > off[k] ? `<button class="xd" data-x="${k}" aria-label="${off[k + 1] - off[k]} cross-references for verse ${vv[k]}"><i></i>${off[k + 1] - off[k]}</button>` : ''}${App.noteHtml ? App.noteHtml(k) : ''}</p>`);
    $('#rChap').innerHTML = chap.join('');
    const prev = ci > 0 ? CH[ci - 1] : null, next = ci < CH.length - 1 ? CH[ci + 1] : null;
    $('#rPrev').disabled = !prev; $('#rNext').disabled = !next;
    $('#rPrevT').textContent = prev ? chRef(ci - 1) : 'Start';
    $('#rNextT').textContent = next ? chRef(ci + 1) : 'End';
  }
  $('#rChap').querySelectorAll('p.on').forEach(p => p.classList.remove('on'));
  const on = $('#rChap').querySelector(`p[data-i="${i}"]`);
  if (on) on.classList.add('on');
  if (chChanged && !quiet) rBody.scrollTop = 0;
  else if (on) { const r = on.getBoundingClientRect(), pr = rBody.getBoundingClientRect(); if (r.top < pr.top + 40 || r.bottom > pr.bottom - 20) on.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); }
}
function renderTop() {
  const i = sel, gcol = bColor(vb[i]);
  const nx = off[i + 1] - off[i];
  const xr = [];
  for (let o = off[i]; o < off[i + 1]; o++) xr.push(`<button class="xr" data-i="${xt[o]}"><span class="rf" style="color:${bColor(vb[xt[o]])}">${esc(refR(xt[o], xs[o]))}</span>${esc(clip(T[xt[o]] || '', 120))}</button>`);
  let qb = '';
  if (quoteOf.has(i)) qb += `<div class="qbox"><div class="k">Quotes the Old Testament</div>${quoteOf.get(i).map(([ot, sp]) => `<button data-i="${ot}"><b>${esc(refR(ot, sp))}</b>${esc(clip(T[ot], 170))}</button>`).join('')}</div>`;
  if (quotedBy.has(i)) qb += `<div class="qbox"><div class="k">Quoted in the New Testament</div>${quotedBy.get(i).map(nt => `<button data-i="${nt}"><b>${esc(ref(nt))}</b>${esc(clip(T[nt], 170))}</button>`).join('')}</div>`;
  const lang = vb[i] < 39 ? 'Hebrew' : 'Greek';
  $('#rTop').innerHTML = `<div class="card" style="--c:${gcol}"><q>${T[i] ? esc(T[i]) : '<span class="omit">This verse is not part of the BSB text; it is absent from the earliest manuscripts.</span>'}</q>
    <div class="meta"><span>${esc(ref(i))} · BSB</span><span class="acts">${App.cardActions ? App.cardActions(i) : ''}<button class="chip" data-act="copy">Copy</button></span></div>
    <div id="rCardX">${App.cardExtra ? App.cardExtra(i) : ''}</div></div>
    ${App.tagsHtml ? App.tagsHtml(i) : ''}
    ${qb}
    <div class="sec"><span><b>${lang}</b> · the words behind the English${lang === 'Hebrew' ? ', read right to left' : ''}</span><button class="xmore" data-act="orig">${origOn ? 'Hide' : 'Show'}</button></div>
    <div id="rOrig">${origOn ? '<div class="empty">Loading the ' + lang + '…</div>' : ''}</div><div id="rLex"></div>
    ${nx ? `<div class="sec"><span><b>Cross-references</b> · ${nx}</span><span>tap one to ride its beam</span></div>${xr.slice(0, xAll ? 99 : 5).join('')}${nx > 5 && !xAll ? `<button class="xmore" data-act="xall">Show all ${nx}</button>` : ''}` : `<div class="sec"><span><b>Cross-references</b> · none recorded</span></div>`}`;
  lexOpen = null;
  if (origOn) renderOrig(i);
}
// original languages
const origCache = new Map();
let LEX = null, CONC = null, lexLoading = null;
async function bookOrig(b) {
  if (!origCache.has(b)) origCache.set(b, load(`orig/b${String(b).padStart(2, '0')}.json`).catch(e => { origCache.delete(b); throw e; }));
  return origCache.get(b);
}
async function renderOrig(i) {
  const box = () => $('#rOrig');
  try {
    const arr = await bookOrig(vb[i]);
    if (sel !== i || !box()) return;
    const ws = arr[i - bookFirst[vb[i]]] || [];
    if (!ws.length) { box().innerHTML = '<div class="empty">No original-language words are recorded for this verse.</div>'; return; }
    box().innerHTML = `<div class="orig${vb[i] < 39 ? ' rtl' : ''}">${ws.map(([s, x, gl, li], k) => `<button class="ow" data-w="${k}" data-lx="${li}" title="Tap for meaning and every verse that uses it"><span class="s" lang="${vb[i] < 39 ? 'he' : 'grc'}">${esc(s)}</span><span class="x">${esc(x)}</span><span class="g">${esc(gl)}</span></button>`).join('')}</div>`;
  } catch (e) { if (box()) box().innerHTML = '<div class="empty">The original-language text could not be loaded.</div>'; }
}
async function loadLex() {
  if (LEX) return;
  if (!lexLoading) lexLoading = Promise.all([load('orig/lex.json'), load('orig/conc.json')]).then(([l, c]) => { LEX = l; CONC = c.map(d => { let p = 0; return d.map(x => (p += x)); }); });
  return lexLoading;
}
async function openLex(li, btn) {
  const lx = $('#rLex');
  document.querySelectorAll('.ow.on').forEach(b => b.classList.remove('on'));
  if (lexOpen === li) { lexOpen = null; lx.innerHTML = ''; return; }
  lexOpen = li; btn && btn.classList.add('on');
  if (!LEX) { lx.innerHTML = '<div class="lex"><p>Opening the lexicon…</p></div>'; try { await loadLex(); } catch (e) { lx.innerHTML = '<div class="lex"><p>The lexicon could not be loaded.</p></div>'; return; } }
  if (lexOpen !== li) return;
  const [id, lemma, tr, gl, pos, def, n] = LEX[li];
  const heb = id[0] === 'H';
  lx.innerHTML = `<div class="lex"><h4 lang="${heb ? 'he' : 'grc'}">${esc(lemma)}</h4><div class="lm">${esc(tr)} · ${esc(gl)} · ${esc(pos.replace(/^[GH]:/, ''))} · Strong’s ${esc(id)}</div>${def ? `<p>${esc(def.replace(/_{2,}/g, ' '))}</p>` : ''}<button class="chip gold" data-act="lexall" data-lx="${li}">Light up all ${CONC[li].length.toLocaleString()} verses</button></div>`;
}
function lexFocus(li) {
  const [id, lemma, tr, gl] = LEX[li];
  setFocus({ key: 'word', set: CONC[li], label: `<b>${esc(lemma)}</b> ${esc(tr)} “${esc(gl)}” · ${CONC[li].length.toLocaleString()} verses` });
  if (W <= 700) openReader(false);
}
rBody.addEventListener('click', async e => {
  const act = e.target.closest('[data-act]');
  if (act) {
    const a = act.dataset.act;
    if (a === 'xall') { xAll = true; renderTop(); return; }
    if (a === 'orig') { origOn = !origOn; try { localStorage.setItem('bsb-orig', origOn ? '1' : '0'); } catch (err) {} renderTop(); return; }
    if (a === 'lexall') { lexFocus(+act.dataset.lx); return; }
    if (a === 'copy') { try { await navigator.clipboard.writeText(`“${T[sel]}” — ${ref(sel)} (BSB)`); toast('Copied ' + ref(sel)); } catch (err) { toast('Copy is blocked here'); } return; }
    App.emit('action', { a, el: act, i: sel, e }); return;
  }
  const w = e.target.closest('.ow'); if (w) { const li = +w.dataset.lx; if (li >= 0) openLex(li, w); return; }
  const tg = e.target.closest('[data-person],[data-place]');
  if (tg) { App.emit(tg.dataset.person ? 'openPerson' : 'openPlace', +(tg.dataset.person ?? tg.dataset.place)); return; }
  if (e.target.closest('textarea,input,form')) return;
  const t = e.target.closest('[data-i]');
  if (t) { xAll = false; App.emit('userSelect'); const go = t.closest('#rChap') ? select : rideTo; go(+t.dataset.i, { dist: Math.min(cam.dist, 1.75) }); }
});
$('#rClose').onclick = () => openReader(false);
$('#rFocus').onclick = () => { const on = document.body.classList.toggle('focusread'); $('#rFocus').classList.toggle('hot', on); };
$('#rPrev').onclick = () => { const c = chOf[sel] - 1; if (c >= 0) select(CH[c].s); };
$('#rNext').onclick = () => { const c = chOf[sel] + 1; if (c < CH.length) select(CH[c].s); };
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
App.toast = toast;

// ---------- reading on the sphere ----------
// a quiet mark at the end of each verse that has cross-references: tap it to list them, tap one to glide there
const xCount = k => off[k + 1] - off[k];
function xInline(k) {
  const items = [];
  for (let o = off[k]; o < Math.min(off[k + 1], off[k] + 6); o++) items.push(`<button class="xr" data-i="${xt[o]}" data-from="${k}"><span class="rf" style="color:${bColor(vb[xt[o]])}">${esc(refR(xt[o], xs[o]))}</span>${esc(clip(T[xt[o]] || '', 110))}</button>`);
  const more = xCount(k) - items.length;
  return `<div class="xin">${items.join('')}${more > 0 ? `<button class="xmore" data-sel="${k}">All ${xCount(k)} cross-references</button>` : ''}</div>`;
}
$('#rChap').addEventListener('click', e => {
  const d = e.target.closest('.xd');
  if (d) {
    e.stopPropagation();
    const k = +d.dataset.x, p = d.closest('p'), open = p.querySelector('.xin');
    $('#rChap').querySelectorAll('.xin').forEach(x => x.remove()); $('#rChap').querySelectorAll('.xd.on').forEach(x => x.classList.remove('on'));
    if (!open) { p.insertAdjacentHTML('beforeend', xInline(k)); d.classList.add('on'); }
    return;
  }
  const x = e.target.closest('.xin [data-from]');
  if (x) {
    e.stopPropagation(); xAll = false; App.emit('userSelect');
    const from = +x.dataset.from, to = +x.dataset.i;
    if (sel !== from) select(from, { fly: false, quiet: true });
    rideTo(to, { dist: Math.min(cam.dist, 1.75) });
    return;
  }
  const all = e.target.closest('.xin [data-sel]');
  if (all) { e.stopPropagation(); xAll = true; select(+all.dataset.sel, { quiet: false }); rBody.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); }
}, true);

// follow along: as you scroll a chapter, the verse at your reading line lights up on the sphere and the view drifts to it
let userScroll = 0, followT = 0;
App.readAt = () => readAt;
for (const ev of ['touchstart', 'wheel', 'pointerdown', 'keydown']) rBody.addEventListener(ev, () => { userScroll = performance.now(); }, { passive: true });
rBody.addEventListener('scroll', () => {
  if (performance.now() - userScroll > 1200 || App.speaking || ride) return;
  const pr = rBody.getBoundingClientRect(), line = pr.top + pr.height * 0.33;
  let best = null;
  for (const p of $('#rChap').children) { const r = p.getBoundingClientRect(); if (r.bottom >= line) { if (r.top <= line + 40) best = p; break; } }
  const k = best ? +best.dataset.i : -1;
  if (k === readAt) return;
  $('#rChap').querySelectorAll('p.at').forEach(p => p.classList.remove('at'));
  readAt = k; if (k < 0) { applyHi(); return; }
  best.classList.add('at'); applyHi();
  clearTimeout(followT); followT = setTimeout(() => { if (readAt === k && !ride && !morph) flyVerse(k, Math.max(Math.min(cam.dist, 1.9), 1.5), 1100); }, 160);
}, { passive: true });

// swipe across the chapter to turn the page
{
  let sx = 0, sy = 0, st = 0, on = false;
  rBody.addEventListener('touchstart', e => { if (e.touches.length !== 1 || e.target.closest('.orig,textarea,input,.xin')) { on = false; return; } on = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = performance.now(); }, { passive: true });
  rBody.addEventListener('touchend', e => {
    if (!on) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (performance.now() - st > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
    const c = chOf[sel] + (dx < 0 ? 1 : -1); if (sel < 0 || c < 0 || c >= CH.length) return;
    const rd = $('#reader'); rd.classList.remove('turnL', 'turnR'); void rd.offsetWidth; rd.classList.add(dx < 0 ? 'turnL' : 'turnR');
    App.emit('userSelect'); select(CH[c].s);
  }, { passive: true });
}

// on a phone the reader is a sheet you can drag between three heights: a peek, half and full
{
  const rd = $('#reader'), grip = document.createElement('div');
  grip.className = 'grip'; grip.setAttribute('aria-hidden', 'true'); rd.prepend(grip);
  const stops = () => { const h = innerHeight; return [Math.min(190, h * 0.3), Math.min(h * 0.56, 620), h - 54]; };
  let stop = 1, drag = null;
  const setH = (px, anim) => { rd.style.transition = anim ? '' : 'none'; rd.style.height = px + 'px'; };
  const snap = k => { stop = k; rd.dataset.stop = k; setH(stops()[k], true); };
  App.sheet = k => { if (innerWidth <= 700) snap(k); };
  rd.addEventListener('pointerdown', e => {
    if (innerWidth > 700 || document.body.classList.contains('focusread')) return;
    if (!e.target.closest('.grip,.ph') || e.target.closest('button')) return;
    drag = { y: e.clientY, h: rd.getBoundingClientRect().height, t: performance.now(), id: e.pointerId }; rd.setPointerCapture(e.pointerId);
  });
  rd.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const s = stops(); setH(Math.max(s[0] - 120, Math.min(s[2], drag.h - (e.clientY - drag.y))), false); });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const h = rd.getBoundingClientRect().height, v = (drag.h - h) / Math.max(1, performance.now() - drag.t), s = stops(); drag = null;
    if (h < s[0] - 60) { rd.style.height = ''; rd.style.transition = ''; openReader(false); stop = 1; return; }
    let k = 0; for (let j = 1; j < 3; j++) if (Math.abs(s[j] - h) < Math.abs(s[k] - h)) k = j;
    if (v > 0.6) k = Math.min(2, k + (s[k] < h ? 1 : 0)); else if (v < -0.6) k = Math.max(0, k - (s[k] > h ? 1 : 0));
    snap(k);
  };
  rd.addEventListener('pointerup', end); rd.addEventListener('pointercancel', end);
  addEventListener('resize', () => { if (innerWidth <= 700 && rd.style.height) setH(stops()[stop], false); else if (innerWidth > 700) rd.style.height = ''; });
  App.on('select', () => { if (innerWidth <= 700 && !rd.style.height) snap(1); });
}

// ---------- side panel ----------
let sideName = null, bookView = -1, sideTab = {};
const sBody = $('#sBody'), sTabs = $('#sTabs');
const SIDES = App.SIDES = {};
function openSide(name, opts) {
  if (name === sideName && !opts) { closeSide(); return; }
  sideName = name; document.body.classList.add('side');
  document.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('hot', b.dataset.side === name));
  if (opts?.tab) sideTab[name] = opts.tab;
  renderSide(opts);
  if (W <= 700) openReader(false);
}
function closeSide() { sideName = null; document.body.classList.remove('side'); document.querySelectorAll('[data-side]').forEach(b => b.classList.remove('hot')); VU.uPrev.value = -1; App.emit('sideClosed'); }
function renderSide(opts) {
  const S = SIDES[sideName]; if (!S) return;
  const r = S.render(opts || {}, sideTab[sideName]);
  $('#sGrp').innerHTML = r.grp || ''; $('#sTitle').textContent = r.title || '';
  $('#sBack').style.display = r.back ? '' : 'none'; $('#sBack').onclick = r.back || null;
  sTabs.innerHTML = (r.tabs || []).map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${k === (sideTab[sideName] || r.tabs[0][0])}">${esc(l)}</button>`).join('');
  sTabs.style.display = r.tabs ? '' : 'none';
  sBody.innerHTML = r.html; sBody.scrollTop = opts?.keepScroll ? sBody.scrollTop : 0;
  r.after && r.after(sBody);
}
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
        `<p class="credit">In the Canon arrangement each book is a band of the sphere, read along one thread from Genesis at the north pole to Revelation at the south. Numbers show chapters; gold shows chapters you have read.</p>` };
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
legend.innerHTML = GROUPS.map((gr, k) => `<button class="lg" data-g="${k}" style="--c:${gr.c}" title="Show only ${esc(gr.n)}"><i></i>${esc(gr.n)}</button>`).join('');
legend.addEventListener('click', e => {
  const b = e.target.closest('[data-g]'); if (!b) return;
  const k = +b.dataset.g, solo = mask.every((m, j) => (j === k) === !!m);
  for (let j = 0; j < 10; j++) mask[j] = solo ? 1 : (j === k ? 1 : 0);
  legend.querySelectorAll('.lg').forEach((el, j) => el.classList.toggle('off', !mask[j]));
  drawRibbon();
  if (!solo) flyCentroid(range(gFirst[k], gN[k]), Math.max(2.2, cam.dist));
});

// ---------- ribbon ----------
const rib = $('#ribbon'), rctx = rib.getContext('2d'), ribtip = $('#ribtip');
function drawRibbon() {
  const w = rib.clientWidth, h = rib.clientHeight; if (!w) return;
  rib.width = w * DPR; rib.height = h * DPR; rctx.setTransform(DPR, 0, 0, DPR, 0, 0); rctx.clearRect(0, 0, w, h);
  const base = h - 9, X = i => i / N * w;
  let hist = null, mx = 0;
  if (focus) { hist = new Float32Array(66); for (const i of focus.set) hist[vb[i]]++; for (let b = 0; b < 66; b++) { hist[b] /= Math.sqrt(bookN[b]); mx = Math.max(mx, hist[b]); } }
  rctx.font = '500 11.5px Inter, system-ui, sans-serif'; rctx.fillStyle = 'rgba(164,161,180,.8)'; rctx.textAlign = 'left';
  if (!hist && w > 320) { rctx.fillText('Old Testament', 2, 12); rctx.fillText('New Testament', X(bookFirst[39]) + 6, 12); }
  for (let b = 0; b < 66; b++) {
    const x0 = X(bookFirst[b]), x1 = X(bookFirst[b] + bookN[b]), on = mask[groupOf[b]];
    rctx.globalAlpha = on ? (hist ? 0.35 : 0.85) : 0.15; rctx.fillStyle = bColor(b);
    rctx.fillRect(x0 + 0.5, base, Math.max(1, x1 - x0 - 1), 5);
    if (hist && hist[b] > 0) { const bh = Math.max(2, (hist[b] / mx) * (base - 6)); rctx.globalAlpha = 0.9; rctx.fillRect(x0 + 0.5, base - 3 - bh, Math.max(1.5, x1 - x0 - 1), bh); }
  }
  // chapters you have read
  if (App.readSet && App.readSet.size) { rctx.globalAlpha = 0.95; rctx.fillStyle = '#f2994a'; for (const ci of App.readSet) { const C = CH[ci]; rctx.fillRect(X(C.s), base + 6, Math.max(1, X(C.s + C.n) - X(C.s)), 2); } }
  rctx.globalAlpha = 1;
  rctx.fillStyle = 'rgba(255,255,255,.35)'; rctx.fillRect(X(bookFirst[39]) - 0.5, base - 4, 1, 13);
  if (hist) { rctx.fillStyle = '#efe8d8'; rctx.font = '600 12px Inter, system-ui, sans-serif'; rctx.fillText(`${focus.set.length.toLocaleString()} verses · where they fall`, 2, 12); }
  if (sel >= 0) { const x = X(sel); rctx.fillStyle = '#fff'; rctx.shadowColor = '#f2994a'; rctx.shadowBlur = 10; rctx.fillRect(x - 1, base - 18, 2, 25); rctx.beginPath(); rctx.moveTo(x - 5, base - 22); rctx.lineTo(x + 5, base - 22); rctx.lineTo(x, base - 16); rctx.fill(); rctx.shadowBlur = 0; }
}
App.drawRibbon = drawRibbon;
let ribDown = false;
const ribAt = e => { const r = rib.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, Math.floor((e.clientX - r.left) / r.width * N))); };
rib.addEventListener('pointermove', e => {
  const i = ribAt(e), r = rib.getBoundingClientRect();
  ribtip.textContent = `${BOOKS[vb[i]]} ${vc[i]}`; ribtip.style.left = Math.max(50, Math.min(r.width - 50, e.clientX - r.left)) + 'px'; ribtip.style.opacity = 1; ribtip.style.color = bColor(vb[i]);
  if (ribDown && !morph && flat) { const s = CH[chOf[i]].s; if (rib._s !== s) { rib._s = s; flyVerse(s, 2.2, 500); } VU.uPrev.value = vb[i]; lastAct = performance.now(); }
  else if (ribDown && !morph) { const s = CH[chOf[i]].s; tween = null; cam.q.slerp(qToward(dirLL(LON[s], LAT[s], CR), QB), 0.35); cam.tDist = Math.min(cam.tDist, 2.0); VU.uPrev.value = vb[i]; lastAct = performance.now(); }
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
function parseRef(q) {
  const m = q.trim().toLowerCase().match(/^((?:[1-3]|i{1,3}(?=\s))\s*)?([a-z][a-z .]*?)\.?\s*(\d+)?(?:\s*[:.]\s*(\d+))?(?:\s*[-–]\s*\d+)?$/);
  if (!m) return null;
  let pre = (m[1] || '').trim(); pre = { i: '1', ii: '2', iii: '3' }[pre] || pre;
  const b = findBook(norm(pre + m[2])); if (b < 0) return null;
  let c = m[3] ? +m[3] : 1, v = m[4] ? +m[4] : 1;
  if (bookCh[b].length === 1 && m[3] && !m[4]) { v = c; c = 1; }
  if (c < 1 || c > bookCh[b].length) return null;
  return { i: verseIdx(b, c, v), chapterOnly: !m[4] && !(bookCh[b].length === 1 && m[3]) };
}
let rIdx = -1, sT;
let lastRes = [], lastQ = '';
function runSearch() {
  const q = qIn.value.trim();
  $('#sclear').style.display = q ? 'block' : 'none';
  if (!q) { results.classList.remove('on'); results.innerHTML = ''; clearFocus('search'); return; }
  const pr = parseRef(q);
  let html = '';
  if (pr) html += `<button class="ri go" data-i="${pr.i}"><span>Go to</span>${esc(pr.chapterOnly ? `${BOOKS[vb[pr.i]]} ${vc[pr.i]}` : ref(pr.i))}</button>`;
  if (App.searchExtra) html += App.searchExtra(q);
  const phrase = /^".+"$/.test(q);
  const terms = phrase ? [q.slice(1, -1)] : q.split(/\s+/).filter(Boolean);
  const pats = terms.map(w => escRx(w).replace(/'/g, "['’]"));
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
  if (res.length) setFocus({ key: 'search', set: res, label: `“${esc(q.replace(/"/g, ''))}” · <b>${res.length.toLocaleString()}</b> verse${res.length > 1 ? 's' : ''}`, fly: false });
  else clearFocus('search');
  lastRes = res; lastQ = q.replace(/"/g, '');
  if (res.length >= 4) html += `<button class="ri path" data-path="1"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M3 17c3-8 6-8 9-3s6 5 9-3"/><circle cx="3" cy="17" r="1.6" fill="currentColor"/><circle cx="21" cy="11" r="1.6" fill="currentColor"/></svg>Ride the path of “${esc(lastQ)}” <small>· ${Math.min(12, res.length)} stops, Genesis to Revelation</small></button>`;
  if (res.length) {
    html += `<div class="rhead"><span><b>${res.length.toLocaleString()}</b> verse${res.length > 1 ? 's' : ''} ${mode === 'all' ? 'contain all of' : res.length > 1 ? 'contain' : 'contains'} “${esc(q.replace(/"/g, ''))}”</span><span>lit on the sphere</span></div>`;
    html += res.slice(0, 120).map(i => `<button class="ri" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${snip(T[i], hl)}</button>`).join('');
    if (res.length > 120) html += `<div class="rmore">Showing the first 120 in canonical order. The ribbon below shows where all ${res.length.toLocaleString()} fall.</div>`;
  } else if (!pr && !html) html += `<div class="rhead"><span>No verses match “${esc(q)}”. Try a word, a phrase in quotes, a person or a reference like Psalm 23.</span></div>`;
  results.innerHTML = html; results.classList.toggle('on', !!html); rIdx = -1;
}
function snip(s, hl) {
  hl.lastIndex = 0; const m = hl.exec(s); let a = 0, b = s.length;
  if (s.length > 170 && m) { a = Math.max(0, m.index - 60); b = Math.min(s.length, a + 170); if (a > 0) a = s.indexOf(' ', a) + 1; }
  const part = s.slice(a, b); let out = '', last = 0, mm; hl.lastIndex = 0;
  while ((mm = hl.exec(part))) { out += esc(part.slice(last, mm.index)) + '<mark>' + esc(mm[0]) + '</mark>'; last = mm.index + mm[0].length; if (!mm[0].length) hl.lastIndex++; }
  return (a > 0 ? '…' : '') + out + esc(part.slice(last)) + (b < s.length ? '…' : '');
}
qIn.addEventListener('input', () => { clearTimeout(sT); sT = setTimeout(runSearch, 160); });
qIn.addEventListener('focus', () => { if (results.innerHTML) results.classList.add('on'); });
qIn.addEventListener('keydown', e => {
  const items = [...results.querySelectorAll('.ri')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); rIdx = Math.max(0, Math.min(items.length - 1, rIdx + (e.key === 'ArrowDown' ? 1 : -1))); items.forEach((el, k) => el.classList.toggle('on', k === rIdx)); items[rIdx]?.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter') { clearTimeout(sT); runSearch(); const it = [...results.querySelectorAll('.ri')][Math.max(0, rIdx)]; if (it) pick(it); }
  if (e.key === 'Escape') { if (qIn.value) { qIn.value = ''; runSearch(); } else qIn.blur(); }
});
function pick(it) {
  stopJourney(); results.classList.remove('on'); if (W <= 700) qIn.blur();
  if (it.dataset.path) { startPath(lastRes, lastQ); return; }
  if (it.dataset.thread) { App.emit('openThread', it.dataset.thread); return; }
  if (it.dataset.person) { App.emit('openPerson', +it.dataset.person); return; }
  if (it.dataset.place) { App.emit('openPlace', +it.dataset.place); return; }
  App.emit('userSelect'); select(+it.dataset.i);
}
results.addEventListener('click', e => { const it = e.target.closest('.ri'); if (it) pick(it); });
$('#sclear').onclick = () => { qIn.value = ''; runSearch(); qIn.focus(); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('.sbox')) results.classList.remove('on'); });

// ---------- journeys ----------
const capEl = $('#caption'), capR = capEl.querySelector('.cr'), capT = capEl.querySelector('.ct'), capBar = capEl.querySelector('.cbar i');
const JI = JOURNEY.map(([b, c, v]) => verseIdx(BOOKS.indexOf(b), c, v));
function startJourney(list = JI, title) {
  if (!list.length) return;
  openReader(false); closeSide();
  journey = { list, k: -1, t: 0, title }; $('#bJourney').classList.add('hot'); $('#hint').classList.remove('on');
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
function stopJourney() { if (path && !ride) stopPath(); if (!journey) return; journey = null; capEl.classList.remove('on'); $('#bJourney').classList.remove('hot'); App.emit('journey', false); }
$('#bJourney').onclick = () => journey ? stopJourney() : startJourney();
Object.assign(App, { startJourney, stopJourney });

// ---------- theme paths: a word lit across the whole Bible, ridden stop by stop ----------
let path = null;
function startPath(res, word) {
  if (!res.length) return;
  stopJourney(); stopPath(); openReader(false); closeSide();
  const n = Math.min(12, res.length), stops = n === 1 ? [res[0]] : Array.from({ length: n }, (_, k) => res[Math.round(k * (res.length - 1) / (n - 1))]);
  setFocus({ key: 'path', set: res, path: stops, label: `Path of “${esc(word)}” · <b>${n}</b> stops`, fly: false });
  path = { stops, k: -1, word, tok: 0 }; App.emit('journey', true);
  pathNext();
}
function pathNext() {
  if (!path) return;
  const p = path, tok = ++p.tok; p.k++;
  if (p.k >= p.stops.length) { stopPath(); if (p.done) p.done(); else toast(`End of the path of “${p.word}”`); return; }
  const i = p.stops[p.k], name = p.title || `Path of “${p.word}”`; capEl.classList.remove('on');
  if (sel < 0 || p.k === 0) select(i, { open: false, dist: 1.62, dur: RM ? 1 : 2600 }); else rideTo(i, { open: false });
  const travel = ride ? ride.dur : RM ? 0 : 2600;
  setTimeout(() => { if (!path || path.tok !== tok) return; capR.textContent = `${name} · ${p.k + 1} of ${p.stops.length} · ${ref(i)}`; capR.style.color = bColor(vb[i]); capT.textContent = T[i]; capBar.style.width = '0'; capEl.classList.add('on'); p.t = performance.now(); }, travel);
  setTimeout(() => { if (path && path.tok === tok) pathNext(); }, travel + 8000);
}
function stopPath() { if (!path) return; path = null; capEl.classList.remove('on'); if (focus && focus.key === 'path') clearFocus('path'); App.emit('journey', false); }
App.on('focusCleared', k => { if (k === 'path' || k === 'thread') stopPath(); });
// a thread: light the whole chain at once, or ride it end to end
function showStrand(v, label, names) {
  stopJourney(); stopPath(); clearSel(); openReader(false); strandMat.uniforms.uGrow.value = 0;
  setFocus({ key: 'thread', set: v, strand: v, label, names, fly: false });
  if (flat) flyCentroid(v, Math.max(cam.dist, 2.4)); else flyCentroid(v, homeDist());
}
function rideStrand(stops, title, done) {
  stopJourney(); stopPath(); openReader(false);
  path = { stops, k: -1, title, done, tok: 0 }; App.emit('journey', true); pathNext();
}
Object.assign(App, { startPath, stopPath, showStrand, rideStrand });
const randomVerse = () => { stopJourney(); let i; do i = Math.floor(Math.random() * N); while (!T[i]); App.emit('userSelect'); select(i, { dist: 1.65 }); };
$('#bRandom').onclick = randomVerse;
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
  const c = App.centerVerse(); if (c < 0) return;
  if (tickBook >= 0 && vb[c] !== tickBook) App.emit('crossBook', vb[c]);
  tickBook = vb[c];
}
const tip = $('#tip');
const ME = new THREE.Matrix4();
function pickAt(x, y, radius) {
  if (morph) return -1;
  ME.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const e = ME.elements;
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  let best = -1, bd = radius * radius;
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
  return best;
}
App.centerVerse = () => pickAt(W / 2 + VO.x * -1, H / 2 - VO.y, Math.max(W, H));
const pickR = () => Math.max(9, Math.min(26, 0.012 * VU.uScale.value / DPR / Math.max(0.05, cam.dist - 1) * 0.55));
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  lastAct = performance.now(); $('#hint').classList.remove('on'); results.classList.remove('on');
  App.emit('gesture');
  if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, lastMove: 0 };
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); pinchM = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; outPush = 0; if (drag) drag.moved = 99; }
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
      cam.vYaw = Math.max(-cap, Math.min(cap, cam.vYaw * 0.5 + dx * k * tk * 0.5)); cam.vPitch = Math.max(-cap, Math.min(cap, cam.vPitch * 0.5 + dy * k * tk * 0.5)); drag.lastMove = performance.now(); cv.classList.add('drag');
    }
    drag.x = e.clientX; drag.y = e.clientY; lastAct = performance.now();
  } else if (e.pointerType === 'mouse') hoverEvt = e;
});
const endPtr = e => {
  ptrs.delete(e.pointerId); if (ptrs.size < 2) { pinch0 = 0; pinchM = null; }
  if (drag && ptrs.size === 0) {
    cv.classList.remove('drag');
    const tapNow = performance.now();
    // double-tap (or double-click): zoom in toward that spot
    if (e.pointerType !== 'mouse' && drag.moved < 6 && tapNow - drag.t < 600 && lastTap && tapNow - lastTap.t < 330 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40 && !ride) {
      lastTap = null; tween = null; zoomAt(e.clientX, e.clientY, 0.5); App._dblT = tapNow; drag = null; return;
    }
    if (drag.moved < 6 && tapNow - drag.t < 600) lastTap = { x: e.clientX, y: e.clientY, t: tapNow };
    if (drag.moved < 6 && performance.now() - drag.t < 600) {
      const i = pickAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? pickR() : Math.max(pickR(), 18));
      if (i >= 0) { stopJourney(); xAll = false; App.emit('userSelect'); (sel >= 0 && HI[i] >= 1.2 && chOf[i] !== chOf[sel] ? rideTo : select)(i, { dist: Math.min(cam.dist, 1.75) }); }
    }
    if (performance.now() - drag.lastMove > 80) { cam.vYaw = cam.vPitch = 0; }
    drag = null;
  }
};
cv.addEventListener('dblclick', e => { if (ride || performance.now() - (App._dblT || 0) < 500) return; e.preventDefault(); tween = null; setTimeout(() => { tween = null; zoomAt(e.clientX, e.clientY, 0.5); }, 30); });
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('pointerleave', () => { hoverEvt = null; hover = -1; tip.style.opacity = 0; cv.classList.remove('pt'); });
cv.addEventListener('wheel', e => {
  e.preventDefault(); tween = null; lastAct = performance.now();
  const d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
  zoomAt(e.clientX, e.clientY, Math.exp(d * 0.0016));
}, { passive: false });
function updateHover() {
  const e = hoverEvt;
  const i = pickAt(e.clientX, e.clientY, pickR());
  cv.classList.toggle('pt', i >= 0);
  if (i !== hover) {
    hover = i;
    if (i >= 0) { tip.innerHTML = `<b style="color:${bColor(vb[i])}">${esc(ref(i))}${layout === 'theme' && THEMES ? ` · <span style="font:inherit;color:#bba891">${esc(THEMES.names[THEMES.label[i]])}</span>` : ''}</b><span>${T[i] ? esc(clip(T[i], 220)) : 'Verse omitted in the BSB.'}</span>`; App.emit('hover', i); }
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
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (k === 'Escape' && App.onEscape && App.onEscape()) return;
  if (k === '/') { e.preventDefault(); qIn.focus(); qIn.select(); }
  else if (k === 'Backspace' && trail.length) { e.preventDefault(); App.back(); }
  else if (k === 'Escape' && path) stopPath();
  else if (k === 'Escape') { if (App.speaking) App.emit('stopListen'); else if (journey) stopJourney(); else if (focus) clearFocus(); else if (document.body.classList.contains('reading')) openReader(false); else if (sideName) closeSide(); else if (sel >= 0) clearSel(); }
  else if ((k === 'ArrowRight' || k === 'ArrowDown') && sel >= 0 && !e.target.closest('button')) { e.preventDefault(); select(Math.min(N - 1, sel + 1), { open: document.body.classList.contains('reading') }); }
  else if ((k === 'ArrowLeft' || k === 'ArrowUp') && sel >= 0 && !e.target.closest('button')) { e.preventDefault(); select(Math.max(0, sel - 1), { open: document.body.classList.contains('reading') }); }
  else if (k === ']' && sel >= 0) $('#rNext').click();
  else if (k === '[' && sel >= 0) $('#rPrev').click();
  else if (k === 'r') randomVerse();
  else if (k === 'j') $('#bJourney').click();
  else if (k === 'b') openSide('books');
  else if (k === 'e') openSide('explore');
  else if (k === 'm') openSide('mine');
  else if (k === 't') openSide('thread');
  else if (k === 'w') openSide('wonders');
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
const xPool = Array.from({ length: 16 }, () => { const d = document.createElement('button'); d.type = 'button'; d.className = 'lb x'; d.style.pointerEvents = 'none'; labelsEl.appendChild(d); d._t = ''; d._i = -1; return d; });
labelsEl.addEventListener('click', e => { const b = e.target.closest('.lb.x'); if (b && b._i >= 0) { App.emit('userSelect'); rideTo(b._i, { dist: 1.7 }); } });
const lkPool = pool(66, 'lk'), bPool = pool(66, 'b'), thPool = pool(48, 'th'), cPool = pool(48, 'c'), vPool = pool(90, 'v'), tPool = pool(7, 't');
const bookOrder = BOOKS.map((_, b) => b).sort((a, b) => bookN[b] - bookN[a]);
const V3 = new THREE.Vector3();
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
  if (bandCache && bandCache.layout === layout) return bandCache.list;
  let list = [];
  if (layout === 'canon') list = bookOrder.map(b => ({ t: BOOKS[b], lat: LAT[bookFirst[b] + (bookN[b] >> 1)], col: bColor(b), b, w: bookN[b] }));
  else if (layout === 'chron') list = ERAS.map(([t, bk, c], k) => { const ci = bookCh[BOOKS.indexOf(bk)][c - 1], C = CH[ci]; return { t, sub: 'c. ' + fmtYear(CHRON.year[ci]), lat: LAT[C.s + (C.n >> 1)], col: bColor(C.b), b: -1, w: 1000 - k }; });
  bandCache = { layout, list }; return list;
}
let vLabT = 0, vLabCache = [];
function updateLabels(now) {
  const boxes = [], cp = camera.position, cd = flat || SP.moving ? (cam.rad > 0.01 ? cam.dist / cam.rad : 99) : cam.dist;
  const bodyC = document.body.classList;
  for (const el of [$('#top .brand'), $('.sbox'), $('#focus.on'), $('#dock'), bodyC.contains('reading') ? $('#reader') : null, bodyC.contains('side') ? $('#side') : null, results.classList.contains('on') ? results : null, capEl.classList.contains('on') ? capT : null, $('#player.on')]) {
    if (!el) continue; const r = el.getBoundingClientRect(); if (r.width) boxes.push([r.left - 6, r.top - 6, r.width + 12, r.height + 12]);
  }
  const free = (x, y, w, h) => { for (const b of boxes) if (x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) return false; boxes.push([x, y, w, h]); return true; };
  const proj = (x, y, z) => { V3.set(x, y, z).project(camera); return [(V3.x + 1) / 2 * W, (1 - V3.y) / 2 * H, V3.z]; };
  if (sel >= 0 && !morph) {
    const px = P[sel * 3], py = P[sel * 3 + 1], pz = P[sel * 3 + 2];
    const vis = faces(sel, 0.01);
    const [x, y] = proj(px, py, pz);
    reticle.style.transform = `translate(${x}px,${y}px)`; reticle.style.opacity = vis && VU.uReveal.value > 1 ? 1 : 0; reticle.style.color = bColor(vb[sel]);
    const t = ref(sel); if (reticle._t !== t) { reticle.querySelector('b').textContent = t; reticle._t = t; }
    boxes.push([x - 18, y - 18, 36 + t.length * 8, 36]);
  } else reticle.style.opacity = 0;
  // landing points: where each beam from the selected verse comes down, ready to ride
  let nx = 0;
  const stops = sel >= 0 ? view.arcs && App.beamTargets : focus && focus.strand;
  if (stops && !morph && !ride) {
    for (const i of stops) {
      if (nx >= xPool.length) break;
      const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
      if ((sel >= 0 && chOf[i] === chOf[sel]) || !faces(i, 0.03)) continue;
      const [x, y] = proj(px, py, pz), t = (focus && focus.names && focus.names.get(i)) || ref(i), w = t.length * 7.3 + 34;
      if (x < 6 || x + w > W - 6 || y < 60 || y > H - 40 || !free(x - 6, y - 13, w, 26)) continue;
      const el = xPool[nx++]; el._i = i;
      if (el._t !== t) { el._t = t; el.innerHTML = `<i></i><span>${esc(t)}</span>`; el.style.setProperty('--c', bColor(vb[i])); el.setAttribute('aria-label', 'Travel to ' + t); }
      el.style.transform = `translate(${(x - 7).toFixed(1)}px,${(y - 13).toFixed(1)}px)`; el.style.opacity = '1'; el.style.pointerEvents = 'auto';
    }
  }
  for (let k = nx; k < xPool.length; k++) { const el = xPool[k]; el._i = -1; if (el.style.opacity !== '0') { el.style.opacity = '0'; el.style.pointerEvents = 'none'; } }
  if (!view.labels || VU.uReveal.value < 1 || morph || ride) { hideRest(bPool, 0); hideRest(thPool, 0); hideRest(cPool, 0); hideRest(vPool, 0); hideRest(tPool, 0); return; }
  // bands: book names (canon) or eras (time) along a meridian beside the centre of view
  const bOp = sstep(1.22, 1.6, cd);
  let nb = 0, nl = 0;
  if (flat || SP.moving) {
    // planet names: sections near the middle stop, books further out
    const books = SP.v > 1.5, op = sstep(0.4, 0.9, SP.v) * (books ? sstep(1.5, 1.85, SP.v) : 1 - sstep(1.2, 1.5, SP.v));
    for (let k = 0; k < (books ? 66 : 10) && op > 0.02; k++) {
      const c = books ? BKC[k] : SECC[k], r = books ? BKR[k] : SECR[k], g = books ? groupOf[k] : k;
      if (!mask[g]) continue;
      V3.set(c[0], c[1] + r * 1.18, c[2]); const dd = V3.distanceTo(cp); V3.project(camera); if (V3.z > 1) continue;
      const x = (V3.x + 1) / 2 * W, y = (1 - V3.y) / 2 * H, txt = books ? BOOKS[k] : GROUPS[k].n, w = txt.length * 7.2 + 18;
      if (x - w / 2 < 6 || x + w / 2 > W - 6 || y < 20 || y > H - 20 || !free(x - w / 2, y - 9, w, 18)) continue;
      const el = bPool[nb++]; el.classList.remove('l');
      setLabel(el, txt, x - w / 2, y - 6.5, op * Math.min(1, 6 / Math.max(dd, 0.5)) * (sel >= 0 && (books ? vb[sel] === k : groupOf[vb[sel]] === k) ? 1 : 0.9), GROUPS[g].c);
    }
  } else if (bOp > 0 && layout !== 'theme') {
    const side = bodyC.contains('reading') && W > 700 ? -1 : 1;
    const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const offA = Math.min(Math.acos(1 / cd) * 0.86, (cd - 1) * Math.tan(half) * 0.8);
    const lonL = cam.lon - side * offA;
    let list = bands();
    if (sel >= 0 && layout === 'canon') list = [list.find(o => o.b === vb[sel]), ...list.filter(o => o.b !== vb[sel])];
    for (const o of list) {
      if (o.b >= 0 && !mask[groupOf[o.b]]) continue;
      const la = o.lat, x0 = Math.cos(la) * Math.cos(lonL), y0 = Math.sin(la), z0 = Math.cos(la) * Math.sin(lonL);
      const f = x0 * cp.x + y0 * cp.y + z0 * cp.z; if (f < 1.06) continue;
      const [x, y] = proj(x0 * 1.01, y0 * 1.01, z0 * 1.01);
      const txt = o.sub ? `${o.t} ${o.sub}` : o.t;
      const w = txt.length * 7.2 + 18;
      const bx = side > 0 ? x - 4 : x - w + 4;
      if (bx < 6 || bx + w > W - 6 || y < 20 || y > H - 20) continue;
      // a crowded name slides up or down beside its band, with a thin line pointing home, so all 66 books keep a name
      let dy = null; for (const t of [0, -15, 15, -30, 30, -45, 45]) { if (y + t < 20 || y + t > H - 20) continue; if (free(bx + (t ? 10 * side : 0), y + t - 8, w, 16)) { dy = t; break; } }
      if (dy === null) continue;
      const el = bPool[nb++]; el.classList.toggle('l', side < 0);
      const sx = dy ? 10 * side : 0, lo = bOp * Math.min(1, (f - 1.06) * 6);
      if (dy) { const lk = lkPool[nl++], x1 = side > 0 ? bx + 1 + sx + 2.5 : bx + 1 + sx + w - 2.5, y1 = y + dy, dxl = x - x1, dyl = y - y1; lk.style.width = Math.hypot(dxl, dyl).toFixed(1) + 'px'; lk.style.transform = `translate(${x1.toFixed(1)}px,${y1.toFixed(1)}px) rotate(${Math.atan2(dyl, dxl)}rad)`; lk.style.opacity = (lo * 0.55).toFixed(2); lk.style.color = o.col; }
      setLabel(el, txt, bx + 1 + sx, y - 6.5 + dy, bOp * Math.min(1, (f - 1.06) * 6) * (sel >= 0 && o.b === vb[sel] ? 1 : 0.88), o.col, o.sub ? `${esc(o.t)} <small>${esc(o.sub)}</small>` : null);
    }
  }
  hideRest(bPool, nb); hideRest(lkPool, nl);
  // theme names at their centres
  let nth = 0;
  if (layout === 'theme' && THEMES && !flat && !SP.moving) {
    const tOp = sstep(1.3, 1.75, cd);
    const order = THEMES._ord || (THEMES._ord = THEMES.names.map((_, k) => k).sort((a, b) => THEMES.count[b] - THEMES.count[a]));
    for (const k of order) {
      if (tOp <= 0) break;
      const [lo, la] = THEMES.center[k], x0 = Math.cos(la) * Math.cos(lo), y0 = Math.sin(la), z0 = Math.cos(la) * Math.sin(lo);
      const f = x0 * cp.x + y0 * cp.y + z0 * cp.z; if (f < 1.08) continue;
      const [x, y] = proj(x0 * 1.02, y0 * 1.02, z0 * 1.02);
      if (x < 70 || x > W - 70 || y < 20 || y > H - 30) continue;
      if (!free(x - 75, y - 12, 150, 40)) continue;
      setLabel(thPool[nth++], 'k' + k, x, y - 12, tOp * Math.min(1, (f - 1.08) * 5), null, `${esc(THEMES.names[k])}<small>${THEMES.count[k].toLocaleString()} verses</small>`);
    }
  }
  hideRest(thPool, nth);
  // chapters
  let nc = 0; const cOp = sstep(2.05, 1.7, cd);
  if (cOp > 0 && layout !== 'theme') {
    const cand = [];
    for (let ci = 0; ci < CH.length; ci++) {
      const s = CH[ci].s, px = P[s * 3], py = P[s * 3 + 1], pz = P[s * 3 + 2];
      if (!mask[groupOf[CH[ci].b]] || !faces(s, 0.03)) continue;
      const [x, y] = proj(px, py, pz); if (x < 0 || x > W || y < 40 || y > H - 30) continue;
      cand.push([(x - W / 2) ** 2 + (y - H / 2) ** 2, ci, x, y]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, ci, x, y] of cand) {
      if (nc >= cPool.length) break;
      const t = chRef(ci), w = t.length * 7.6 + 6;
      if (x + 9 + w > W - 4 || !free(x + 8, y - 8, w, 18)) continue;
      setLabel(cPool[nc++], t, x + 9, y - 7, cOp, null);
    }
  }
  hideRest(cPool, nc);
  // verses when close; in themes, full references sooner
  const vStart = layout === 'theme' ? 1.75 : 1.34;
  const vOp = sstep(vStart, vStart - 0.14, cd), tOp = sstep(1.17, 1.1, cd);
  let nv = 0, nt = 0;
  if (vOp > 0) {
    if (now - vLabT > 90) {
      vLabT = now; vLabCache = [];
      ME.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const e = ME.elements;
      for (let i = 0; i < N; i++) {
        const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
        if (!faces(i, 0.02) || (vv[i] === 1 && layout !== 'theme') || !mask[groupOf[vb[i]]]) continue;
        const w = e[3] * px + e[7] * py + e[11] * pz + e[15];
        const sx = ((e[0] * px + e[4] * py + e[8] * pz + e[12]) / w + 1) * 0.5 * W, sy = (1 - (e[1] * px + e[5] * py + e[9] * pz + e[13]) / w) * 0.5 * H;
        if (sx < 0 || sx > W || sy < 40 || sy > H - 30) continue;
        vLabCache.push([(sx - W / 2) ** 2 + (sy - H / 2) ** 2 - (HI[i] > 0.5 ? 1e5 : 0), i]);
      }
      vLabCache.sort((a, b) => a[0] - b[0]); vLabCache.length = Math.min(vLabCache.length, 260);
    }
    if (tOp > 0) for (const [, i] of vLabCache) {
      if (nt >= tPool.length) break; if (!T[i]) continue;
      const [x, y] = proj(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      const tx = x + 14, ty = y - 14; if (tx + 236 > W - 4) continue;
      if (!free(tx, ty, 236, 74)) continue;
      const el = tPool[nt++], key = 'i' + i;
      if (el._t !== key) { el._t = key; el.style.setProperty('--c', bColor(vb[i])); el.innerHTML = `<em>${esc(ref(i))}</em>${esc(clip(T[i], 92))}`; }
      el.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px)`; el.style.opacity = (tOp * (HI[i] > 0.5 || !focus ? 1 : 0.35)).toFixed(2);
    }
    for (const [, i] of vLabCache) {
      if (nv >= vPool.length) break;
      const [x, y] = proj(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); const t = layout === 'theme' ? ref(i) : `${vc[i]}:${vv[i]}`;
      if (x + 7 + t.length * 7 > W - 4 || !free(x + 7, y - 7, t.length * 7 + 4, 14)) continue;
      setLabel(vPool[nv++], t, x + 7, y - 6, vOp * (HI[i] > 0.5 || !focus ? 1 : 0.4), layout === 'theme' ? bColor(vb[i]) : null);
    }
  }
  hideRest(vPool, nv); hideRest(tPool, nt);
}

// ---------- frame loop ----------
let last = performance.now(), revealStart = 0, frameN = 0, perf = { t: 0, n: 0, slow: 0 };
App.quality = 'auto';
App.setQuality = q => { App.quality = q; DPR = q === 'low' ? 1 : Math.min(devicePixelRatio || 1, 2); view.bloom = q !== 'low'; resize(); buildLattice(); };
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; U.uTime.value += dt;
  // adaptive quality: if frames run slow for a few seconds, ease off
  if (App.quality === 'auto' && VU.uReveal.value >= 2 && !document.hidden) {
    perf.t += dt; perf.n++;
    if (perf.t > 3) { if (perf.t / perf.n > 1 / 28) { perf.slow++; if (perf.slow >= 2 && DPR > 1) { DPR = 1; resize(); toast('Smoothing things out on this device'); } else if (perf.slow >= 3 && view.bloom) { view.bloom = false; } } else perf.slow = 0; perf.t = 0; perf.n = 0; }
  }
  if (VU.uReveal.value < 2) { if (!revealStart) revealStart = now; VU.uReveal.value = Math.min(2, (now - revealStart) / 4200 * 1.02); }
  const rev = Math.min(1, VU.uReveal.value);
  threadGeo.setDrawRange(0, Math.floor(rev * N));
  if (morph) { const k = Math.min(1, (now - morph.t0) / morph.dur); VU.uMorph.value = k; if (k >= 1) endMorph(); }
  if (SP.moving) {
    const d = SP.to - SP.v, step = dt * Math.max(0.3, Math.abs(d) * 1.5);
    SP.v = Math.abs(d) <= step ? SP.to : SP.v + Math.sign(d) * step;
    flat = SP.v > 0.001; applySpread(SP.v); posAttr.needsUpdate = cenAttr.needsUpdate = radAttr.needsUpdate = true; placeBodies(SP.v);
    if (SP.v === SP.to) settleSpread();
  }
  { const w = sstep(0.15, 0.9, SP.v), gw = 1 - sstep(0, 0.5, SP.v);
    sun.visible = w > 0.01; sun.scale.setScalar(1.2 * w + 0.001); for (const o of orbits) { o.visible = w > 0.01; o.material.opacity = 0.2 * w; }
    globe.visible = atmo.visible = gw > 0.01; globe.scale.setScalar(Math.max(gw, 0.001)); atmo.scale.setScalar(Math.max(gw, 0.001));
    VU.uFlat.value = Math.min(1, SP.v); }
  if (tween) {
    const k = Math.min(1, (now - tween.t0) / tween.dur), e = ease(k);
    cam.q.slerpQuaternions(tween.f.q, tween.t.q, e);
    cam.dist = tween.f.dist + (tween.t.dist - tween.f.dist) * e + tween.hop * Math.sin(Math.PI * e);
    if (tween.t.T) cam.T.lerpVectors(tween.f.T, tween.t.T, e);
    cam.tDist = cam.dist; if (k >= 1) tween = null;
  } else {
    if (!drag) { const f60 = Math.min(3, dt * 60); turn(cam.vYaw * f60, cam.vPitch * f60); const dk = Math.pow(0.88, f60); cam.vYaw *= dk; cam.vPitch *= dk; if (Math.abs(cam.vYaw) + Math.abs(cam.vPitch) < 0.002) rightUp(dt * 1.4); }
    const idle = now - lastAct > 5000 && !journey && !drag && !App.speaking && !document.body.classList.contains('reading');
    if (idle || rev < 1 || morph) { QA.setFromAxisAngle(YB, -dt * (rev < 1 ? 0.22 * (1 - rev) + 0.02 : morph ? 0.08 : 0.018) * (RM ? 0 : 1)); cam.q.premultiply(QA); }
    cam.dist += (cam.tDist - cam.dist) * Math.min(1, dt * (rev < 1 ? 0.75 : 7));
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
  tubeMat.uniforms.uOp.value += ((sel >= 0 && view.arcs && !morph && !SP.moving ? (ride ? 0.12 : 1) : 0) - tubeMat.uniforms.uOp.value) * Math.min(1, dt * 4);
  tubes.visible = tubeMat.uniforms.uOp.value > 0.01;
  const mob = W <= 700, riding = mob && document.body.classList.contains('riding'), reading = document.body.classList.contains('reading') && !riding, side = document.body.classList.contains('side') && !riding;
  const tx = mob ? 0 : (reading ? ($('#reader').offsetWidth + 16) / 2 : 0) - (side ? ($('#side').offsetWidth + 16) / 2 : 0);
  const ty = mob ? ((reading ? $('#reader').offsetHeight : side ? $('#side').offsetHeight : 0) / 2) : ($('#dock').offsetHeight + 16) * 0.32;
  VO.x += (tx - VO.x) * Math.min(1, dt * 5); VO.y += (ty - VO.y) * Math.min(1, dt * 5);
  if (Math.abs(VO.x) > 0.5 || Math.abs(VO.y) > 0.5) camera.setViewOffset(W, H, VO.x, VO.y, W, H); else camera.clearViewOffset();
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  VU.uCam.value.copy(camera.position);
  for (let k = 0; k < 10; k++) VU.uMask.value[k] += (mask[k] - VU.uMask.value[k]) * Math.min(1, dt * 6);
  VU.uLight.value += ((App.light ? 1 : 0) - VU.uLight.value) * Math.min(1, dt * 3);
  VU.uFx.value += ((App.fx.on ? 1 : 0) - VU.uFx.value) * Math.min(1, dt * 3);
  VU.uGrav.value += ((App.gravity ? 1 : 0) - VU.uGrav.value) * Math.min(1, dt * 2.2);
  VU.uHeat.value += ((App.heat ? 1 : 0) - VU.uHeat.value) * Math.min(1, dt * 3);
  const hideArcs = morph || SP.moving ? 0 : 1;
  const zoomDim = flat ? 0.7 : 0.25 + 0.75 * sstep(1.25, 2.6, cam.dist);
  latMat.uniforms.uOp.value += ((view.arcs && rev >= 1 && !SP.moving ? (focus ? 0.25 : 1) * zoomDim * (ride ? 0.15 : sel >= 0 ? 0.45 : 1) * hideArcs * (App.light ? 0.3 : 1) * (layout === 'theme' ? 0.45 : 1) * (1 - 0.85 * VU.uFx.value) * (1 - 0.6 * VU.uGrav.value) : 0) - latMat.uniforms.uOp.value) * Math.min(1, dt * (morph || SP.moving ? 8 : 2.5));
  latMesh.visible = latMat.uniforms.uOp.value > 0.01;
  selMesh.visible = false;
  lensMat.uniforms.uOp.value += ((focus && (focus.path || focus.arcs) && !morph && !SP.moving ? 1 : 0) - lensMat.uniforms.uOp.value) * Math.min(1, dt * 3);
  lensMesh.visible = lensMat.uniforms.uOp.value > 0.01;
  { const u = strandMat.uniforms, on = focus && focus.strand && !morph && !SP.moving;
    u.uOp.value += ((on ? (ride ? 0.4 : 1) : 0) - u.uOp.value) * Math.min(1, dt * 4); strand.visible = u.uOp.value > 0.01;
    if (on) u.uGrow.value = RM ? u.uLen.value : Math.min(u.uLen.value, u.uGrow.value + dt * Math.max(1.6, u.uLen.value / 4)); }
  chLine.visible = sel >= 0 && layout !== 'theme' && !morph && !SP.moving;
  threadMat.opacity += ((SEQ[layout] && !morph && !SP.moving && (view.thread || rev < 1) ? (rev < 1 ? 0.35 : 0.55) : 0) - threadMat.opacity) * Math.min(1, dt * 3);
  thread.visible = threadMat.opacity > 0.01;
  sky.rotation.y += dt * 0.004;
  atmo.material.uniforms.uK.value = flat ? 1 : 0.25 + 0.75 * sstep(1.12, 1.3, camera.position.length());
  if (bloom) bloom.strength = flat ? 0.55 : 0.42 + 0.22 * Math.min(1, Math.max(0, (cam.dist - 1.3) / 2));
  if (!bodyCL.contains('focusread') || ride) { if (composer && view.bloom) composer.render(); else renderer.render(scene, camera); }
  if (hoverEvt && !drag && (frameN++ & 1) === 0) updateHover();
  updateLabels(now);
  App.emit('frame', dt);
}

// a still of the sphere at any size, for posters: the whole globe fitted to the frame, or the view as you have it
App.snapshot = (w, h, { fit = true, lift = 0.12 } = {}) => {
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const pos = camera.position.clone(), quat = camera.quaternion.clone(), pd = DPR;
  try {
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); if (composer) { composer.setPixelRatio(1); composer.setSize(w, h); }
    camera.aspect = w / h; camera.setViewOffset(w, h, 0, h * lift, w, h);
    if (fit && !flat) camera.position.copy(cam.T).addScaledVector(CD, Math.max(3.1, 1.16 / Math.sin(Math.atan(Math.tan(THREE.MathUtils.degToRad(22.5)) * w / h))));
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); VU.uCam.value.copy(camera.position);
    VU.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))); RIB.uRes.value.set(w, h); RIB.uDPR.value = Math.max(1, Math.min(w, h) / 620);
    if (composer) composer.render(); else renderer.render(scene, camera);
    out.getContext('2d').drawImage(renderer.domElement, 0, 0);
  } finally { DPR = pd; camera.position.copy(pos); camera.quaternion.copy(quat); camera.clearViewOffset(); resize(); }
  return out;
};
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
setTimeout(() => $('#loader').classList.add('done'), 60);
setTimeout(() => { if (sel < 0 && !journey) $('#hint').classList.add('on'); }, 4600);
setTimeout(() => $('#hint').classList.remove('on'), 13000);
if (matchMedia('(pointer: coarse)').matches) $('#hint').textContent = 'Drag to turn · Pinch to zoom · Tap a star to read';

function fromHash() {
  const h = decodeURIComponent(location.hash.slice(1)); if (!h) return false;
  if (/^([ct]-|daily$)/.test(h)) { App.emit('hash', h); return true; }
  const m = h.toLowerCase().match(/^(.+?)-(\d+)(?:-(\d+))?$/); if (!m) return false;
  const b = BOOKS.findIndex(n => n.toLowerCase().replace(/ /g, '-') === m[1]); if (b < 0) return false;
  if (+m[2] < 1 || +m[2] > bookCh[b].length) return false;
  select(verseIdx(b, +m[2], m[3] ? +m[3] : 1), { dur: 2600 });
  return true;
}
cam.tDist = homeDist(); if (RM) cam.dist = cam.tDist;
addEventListener('hashchange', () => { if (sel < 0 || location.hash.slice(1) !== slug(sel)) fromHash(); });
App.ready = true;
// features: listening, sound, people and places, plans and constellations, settings
try { const X = await import('./extra.js'); await X.init(App); (await import('./thread.js')).init(App); (await import('./wonders.js')).init(App); } catch (e) { console.error('extras failed', e); toast('Some extras could not load'); }
if (location.hash) setTimeout(fromHash, RM ? 0 : 4300);
}
