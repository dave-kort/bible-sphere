// The Bible as music: every verse is one note. Section sets the harmony, length sets the pitch, links set the loudness.
export function init(App, hub) {
const { N, T, vb, vc, chOf, CH, BOOKS, GROUPS, groupOf, bookFirst, bookN, ref, esc, bColor, CHRON, toast, CHORDS } = App;
const SR = 22050, CHUNK = 3, $ = s => document.querySelector(s);
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const mxD = App.degree.reduce((a, b) => Math.max(a, b), 1);
const bells = new Set(Array.from({ length: N }, (_, i) => i).sort((a, b) => App.degree[b] - App.degree[a]).slice(0, 160));
let scope = 'all', order = 'canon', P = null;

// a piece: the verses in playing order, spread evenly over its length
function piece() {
  let seq;
  if (scope === 'all') { seq = new Int32Array(N); let k = 0; if (order === 'chron') { for (const ci of CHRON.order) for (let j = 0; j < CH[ci].n; j++) seq[k++] = CH[ci].s + j; } else for (; k < N; k++) seq[k] = k; }
  else { const b = +scope; seq = Int32Array.from({ length: bookN[b] }, (_, k) => bookFirst[b] + k); }
  const n = seq.length, dur = scope === 'all' ? 240 : Math.max(14, Math.min(200, n / 7)), rate = n / dur, segs = [];
  for (let k = 0; k < n; k++) { const g = groupOf[vb[seq[k]]]; if (!segs.length || segs[segs.length - 1].g !== g) segs.push({ g, a: k / rate, b: 0 }); segs[segs.length - 1].b = (k + 1) / rate; }
  return { seq, n, dur, rate, segs, len: Math.max(0.35, Math.min(1.6, 9 / rate)) };
}
// the sound of a stretch of time, computed from scratch: any chunk can be made on its own and joins its neighbours exactly
function synth(p, t0, secs) {
  const S = Math.round(secs * SR), L = new Float32Array(S), R = new Float32Array(S), LONG = 4;
  const loud = 0.34 / Math.sqrt(p.rate * p.len + 2);
  const note = (at, f, dur, amp, pan) => {
    const s0 = Math.max(0, Math.ceil((at - t0) * SR)), s1 = Math.min(S, Math.floor((at + dur - t0) * SR)); if (s1 <= s0) return;
    const w = 2 * Math.PI * f / SR, tau = Math.exp(-5 / (dur * SR)), q0 = (t0 + s0 / SR - at) * SR, k = 2 * Math.cos(w);
    let e = Math.exp(-5 * q0 / (dur * SR)), y1 = Math.sin(w * (q0 - 1)), y2 = Math.sin(w * (q0 - 2)); const l = amp * (1 - pan), r = amp * pan, at2 = 0.008 * SR, rel = dur * SR;
    for (let s = s0; s < s1; s++) { const y = k * y1 - y2; y2 = y1; y1 = y; const q = q0 + s - s0, v = y * e * (q < at2 ? q / at2 : 1) * Math.min(1, (rel - q) / 200); L[s] += v * l; R[s] += v * r; e *= tau; }
  };
  const k0 = Math.max(0, Math.floor((t0 - LONG) * p.rate)), k1 = Math.min(p.n, Math.ceil((t0 + secs) * p.rate));
  for (let k = k0; k < k1; k++) {
    const i = p.seq[k]; if (!T[i]) continue;
    const at = k / p.rate, ch = CHORDS[groupOf[vb[i]]], step = Math.min(11, Math.floor(T[i].length / 24)), m = ch[step % 4] + 12 * (1 + Math.floor(step / 4) % 3);
    const d = App.degree[i] / mxD, pan = 0.5 + 0.38 * Math.sin(k * 0.37);
    note(at, hz(m), p.len, loud * (0.45 + 1.6 * Math.sqrt(d)), pan);
    if (bells.has(i)) { const a = p.rate > 30 ? 0.035 : 0.09; note(at, hz(m + 12), LONG, a, pan); note(at, hz(m + 12) * 2.01, LONG * 0.6, a * 0.35, pan); note(at, hz(ch[0]), LONG, a, 0.5); }
  }
  for (const g of p.segs) {
    if (g.b + 1.5 < t0 || g.a - 0.2 > t0 + secs) continue;
    CHORDS[g.g].forEach((m, j) => { const w = 2 * Math.PI * hz(m - 12), dt = 0.0012 * (j + 1);
      for (let s = 0; s < S; s++) { const t = t0 + s / SR, env = Math.min(1, Math.max(0, (t - g.a) / 1.2)) * Math.min(1, Math.max(0, (g.b + 1.2 - t) / 1.2)); if (env <= 0) continue; const a = 0.03 * env * (0.75 + 0.25 * Math.sin(t * 0.7 + j)); L[s] += a * Math.sin(w * t); R[s] += a * Math.sin(w * (1 + dt) * t); } });
  }
  return [L, R];
}
// sound graph: straight through, plus a long hall
function graph(ac) {
  const out = ac.createDynamicsCompressor(); out.connect(ac.destination); const bus = ac.createGain(); bus.gain.value = 0.9; bus.connect(out);
  const v = ac.createConvolver(), len = Math.round(ac.sampleRate * 3.2), b = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  v.buffer = b; const vg = ac.createGain(); vg.gain.value = 0.35; bus.connect(v); v.connect(vg); vg.connect(out); return bus;
}
const buffer = (ac, [L, R]) => { const b = ac.createBuffer(2, L.length, SR); b.copyToChannel(L, 0); b.copyToChannel(R, 1); return b; };

const mode = { view: 'music', label: 'The Bible as music', stop() { if (!P) return; const a = P.ac; P = null; App.fx.on = false; setTimeout(() => a.close().catch(() => {}), 100); } };
async function play() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { toast('This browser cannot play sound'); return; }
  if (P) { if (P.ac.state === 'running') await P.ac.suspend(); else await P.ac.resume(); hub.render(); return; }
  App.stopJourney(); App.emit('stopListen'); App.clearFocus(); App.clearSel();
  const ac = new AC(), p = piece(); await ac.resume();
  hub.start(mode); P = { ...p, ac, bus: graph(ac), t0: ac.currentTime + 0.25, next: 0, last: -1, cap: 0, cam: -99 };
  App.fx.a.fill(0.16); App.fx.touch(); App.fx.on = true; hub.render();
}
App.on('frame', () => {
  if (!P) return; const t = P.ac.currentTime - P.t0;
  if (P.next < t) P.next = t + 0.05; // fell behind: pick up from now, never pile up
  while (P.next < P.dur && P.next < t + 5) { const secs = Math.min(CHUNK, P.dur + 4 - P.next), s = P.ac.createBufferSource(); s.buffer = buffer(P.ac, synth(P, P.next, secs)); s.connect(P.bus); s.start(P.t0 + P.next); P.next += secs; if (P.next < t + 2.5) continue; break; }
  if (t > P.dur + 3) { hub.stop(); hub.render(); return; }
  if (t < 0 || P.ac.state !== 'running') return;
  const k = Math.min(P.n - 1, Math.floor(t * P.rate)), a = App.fx.a, tail = Math.max(1, P.rate * 1.1);
  for (let j = Math.max(0, Math.floor(P.last - tail * 5)); j <= k; j++) { const i = P.seq[j]; a[i] = 0.5 + (bells.has(i) ? 3.5 : 2.2) * Math.exp(-(k - j) / tail); }
  P.last = k; App.fx.touch();
  const i = P.seq[k], now = performance.now();
  if (now - P.cam > 5000 && !App.isDragging?.()) { P.cam = now; const la = P.seq[Math.min(P.n - 1, Math.floor(k + P.rate * 2.5))]; App.flyVerse(la, P.n > 5000 ? 2.7 : 2, 5200); }
  const m = Math.min(1, t / P.dur), bar = $('#mbar'); if (bar) bar.style.width = m * 100 + '%';
  if (P.rate < 30 ? now - P.cap > 5200 : now - P.cap > 4200) {
    // name a landmark as it sounds
    let best = -1; for (let j = Math.max(0, k - Math.ceil(P.rate)); j <= k; j++) if (T[P.seq[j]] && (best < 0 || App.degree[P.seq[j]] > App.degree[best])) best = P.seq[j];
    if (best >= 0) { P.cap = now; App.showCaption(ref(best), App.esc ? App.clip(T[best], 150) : T[best], bColor(vb[best]), 4600); hub.label(`♪ ${BOOKS[vb[i]]}`); }
  }
});
// frames stop in a hidden tab, so the music waits there too
let hid = false;
document.addEventListener('visibilitychange', () => { if (!P) return; if (document.hidden) { if (P.ac.state === 'running') { hid = true; P.ac.suspend(); } } else if (hid) { hid = false; P.ac.resume(); } });
async function save() {
  toast('Recording…'); await new Promise(r => setTimeout(r, 60));
  const p = piece(), OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, total = p.dur + 4, oc = new OC(2, Math.ceil(total * SR), SR), bus = graph(oc);
  for (let t = 0; t < total; t += CHUNK) { const s = oc.createBufferSource(); s.buffer = buffer(oc, synth(p, t, Math.min(CHUNK, total - t))); s.connect(bus); s.start(t); if (Math.round(t / CHUNK) % 6 === 5) await new Promise(r => setTimeout(r)); }
  const b = await oc.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), n = L.length, v = new DataView(new ArrayBuffer(44 + n * 4)), str = (o, s) => [...s].forEach((c, j) => v.setUint8(o + j, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 4, true);
  const q = x => Math.max(-1, Math.min(1, x)) * 32767; for (let j = 0; j < n; j++) { v.setInt16(44 + j * 4, q(L[j]), true); v.setInt16(46 + j * 4, q(R[j]), true); }
  const u = URL.createObjectURL(new Blob([v], { type: 'audio/wav' })), a = document.createElement('a'); a.href = u; a.download = `bible-as-music-${scope === 'all' ? order : BOOKS[+scope].toLowerCase().replace(/ /g, '-')}.wav`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
const mins = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
hub.views.music = {
  title: 'The Bible as music', synth, piece,
  render() {
    const p = P || piece();
    return `<p class="empty" style="margin:6px 0">Every verse sounds one note. Its place in the canon sets the harmony, its length sets the pitch, and the more it is linked to, the louder it rings.</p>
      <div class="opt"><span>Play</span><select id="mScope" aria-label="What to play"><option value="all">The whole Bible</option>${BOOKS.map((b, k) => `<option value="${k}"${String(k) === scope ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></div>
      ${scope === 'all' ? `<div class="opt"><span>Order</span><select id="mOrder" aria-label="Order"><option value="canon">Genesis to Revelation</option><option value="chron"${order === 'chron' ? ' selected' : ''}>As events happened</option></select></div>` : ''}
      <div class="wrow"><button class="chip gold" data-act="play">${!P ? '▶ Play' : P.ac.state === 'running' ? 'Pause' : 'Resume'}</button>${P ? '<button class="chip" data-act="stop">Stop</button>' : ''}<button class="chip" data-act="save">Save as audio</button></div>
      <div class="bar"><i id="mbar" style="width:0"></i></div>
      <p class="credit">${p.n.toLocaleString()} verses in ${mins(p.dur)}. ${p.rate > 30 ? 'At this speed the notes blur into weather; choose a single book to hear each one.' : 'About seven verses a second.'}</p>`;
  },
  click(e, a) { if (a === 'play') play(); if (a === 'stop') { hub.stop(); hub.render(); } if (a === 'save') save(); },
  change(e) { if (e.target.id === 'mScope') scope = e.target.value; else if (e.target.id === 'mOrder') order = e.target.value; else return; if (hub.mode === mode) hub.stop(); hub.render(); }
};
}
