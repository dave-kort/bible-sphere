// BSB Sphere: threads. Any two verses, joined by the fewest cross-references between them.
const $ = s => document.querySelector(s);
export function init(App) {
const { N, T, vb, ref, esc, clip, bColor, toast, off, xt, xv } = App;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// =============== the web: every cross-reference, walkable in both directions ===============
// built the first time a thread is asked for
let G = null;
function web() {
  if (G) return G;
  const at = new Uint32Array(N + 1), M = xt.length;
  for (let i = 0; i < N; i++) for (let o = off[i]; o < off[i + 1]; o++) { at[i + 1]++; at[xt[o] + 1]++; }
  for (let i = 0; i < N; i++) at[i + 1] += at[i];
  const to = new Uint16Array(M * 2), w = new Float32Array(M * 2), p = at.slice(0, N);
  for (let i = 0; i < N; i++) for (let o = off[i]; o < off[i + 1]; o++) { const j = xt[o], s = Math.log1p(xv[o]); to[p[i]] = j; w[p[i]++] = s; to[p[j]] = i; w[p[j]++] = s; }
  G = { at, to, w }; G.main = reach(verse('Genesis 1:1'));
  return G;
}
function reach(s) {
  const { at, to } = G, seen = new Uint8Array(N), q = [s]; seen[s] = 1;
  for (let h = 0; h < q.length; h++) for (let k = at[q[h]]; k < at[q[h] + 1]; k++) if (!seen[to[k]]) { seen[to[k]] = 1; q.push(to[k]); }
  return seen;
}
// breadth first, so the thread is always as short as it can be; among equals, the best-attested links win
function findPath(a, b, skip = new Set()) {
  const { at, to, w } = web(), d = new Int16Array(N).fill(-1), sc = new Float32Array(N), from = new Int32Array(N).fill(-1), q = [a];
  const direct = skip.has('direct'); d[a] = 0;
  for (let h = 0; h < q.length; h++) {
    const u = q[h]; if (d[b] >= 0 && d[u] >= d[b]) break;
    for (let k = at[u]; k < at[u + 1]; k++) {
      const v = to[k]; if (skip.has(v) || (direct && u === a && v === b)) continue;
      if (d[v] < 0) { d[v] = d[u] + 1; q.push(v); } else if (d[v] !== d[u] + 1) continue;
      const s = sc[u] + w[k]; if (from[v] < 0 || s > sc[v]) { sc[v] = s; from[v] = u; }
    }
  }
  if (d[b] < 0) return null;
  const out = [b]; while (out[0] !== a) out.unshift(from[out[0]]);
  return out;
}
const linked = (a, b) => { const { at, to } = web(); for (let k = at[a]; k < at[a + 1]; k++) if (to[k] === b) return true; return false; };
const verse = s => { const r = App.parseRef(s); return r ? r.i : -1; };
// a few verses have no cross-references: start from the closest one that does
function nearest(i) { const m = web().main; for (let k = 0; k < N; k++) { if (i - k >= 0 && m[i - k]) return i - k; if (i + k < N && m[i + k]) return i + k; } return i; }

// for the daily puzzle: a verse's neighbours, and every verse's distance from one
App.web = {
  findPath, main: i => !!web().main[i],
  near(i) { const { at, to } = web(); return [...new Set(to.subarray(at[i], at[i + 1]))].filter(j => j !== i).sort((a, b) => a - b); },
  dist(s) { const { at, to } = web(), d = new Int16Array(N).fill(-1), q = [s]; d[s] = 0; for (let h = 0; h < q.length; h++) for (let k = at[q[h]]; k < at[q[h] + 1]; k++) if (d[to[k]] < 0) { d[to[k]] = d[q[h]] + 1; q.push(to[k]); } return d; }
};
// =============== state ===============
let from = '', to = '', chain = null, skip = new Set(), note = '', err = '';
const TRY = [['Genesis 1:1', 'Revelation 22:21', 'The first verse to the last'], ['Judges 16:17', 'Philippians 4:13', 'Samson’s strength to Paul’s'], ['Ecclesiastes 3:1', 'John 11:35', 'A time for everything to “Jesus wept”'], ['Numbers 22:28', 'John 3:16', 'Balaam’s donkey to the love of God'], ['Genesis 6:14', 'John 21:11', 'Noah’s ark to 153 fish'], ['1 Chronicles 4:30', 'Ezra 2:10', 'The longest thread in the Bible']];
const steps = n => `${n} step${n === 1 ? '' : 's'}`;
const code = v => 't-' + v.map(i => i.toString(36)).join('-');

function show() {
  const a = chain[0], b = chain[chain.length - 1];
  App.showStrand(chain, `<b>${esc(ref(a))}</b> to <b>${esc(ref(b))}</b> · ${steps(chain.length - 1)}`);
  try { history.replaceState(null, '', '#' + code(chain)); } catch (e) {}
  $('#live').textContent = `${ref(a)} to ${ref(b)} in ${steps(chain.length - 1)}`;
}
function connect(a, b) {
  err = note = ''; skip = new Set(); chain = null;
  const A = nearest(a), B = nearest(b);
  note = [[a, A], [b, B]].filter(([x, y]) => x !== y).map(([x, y]) => `${ref(x)} isn’t joined to the web of cross-references, so this uses ${ref(y)} nearby.`).join(' ');
  from = ref(A); to = ref(B);
  if (A === B) err = 'Choose two different verses.'; else chain = findPath(A, B);
  open(); if (chain) show(); else App.clearFocus('thread');
}
function open() { App.openSide('thread', {}); }
function submit() {
  from = $('#thA').value.trim(); to = $('#thB').value.trim();
  const a = verse(from), b = verse(to), bad = [[from, a], [to, b]].find(x => x[1] < 0);
  if (bad) { err = bad[0] ? `“${bad[0]}” isn’t a verse I can find. Try something like Psalm 23:1.` : 'Enter a verse in both boxes.'; note = ''; chain = null; App.clearFocus('thread'); App.renderSide(); return; }
  connect(a, b);
}
function surprise() { const m = web().main, r = () => { let i; do i = Math.floor(Math.random() * N); while (!m[i] || !T[i]); return i; }; const a = r(); let b; do b = r(); while (vb[a] === vb[b]); connect(Math.min(a, b), Math.max(a, b)); }
function another() {
  const a = chain[0], b = chain[chain.length - 1];
  if (chain.length === 2) skip.add('direct'); else for (const i of chain.slice(1, -1)) skip.add(i);
  let p = findPath(a, b, skip);
  if (!p) { skip = new Set(); p = findPath(a, b); toast('That was every separate way; back to the first'); }
  chain = p; App.renderSide({}); show();
}
function ride() {
  const c = chain;
  App.closeSide(); App.rideStrand(c, `${ref(c[0])} to ${ref(c[c.length - 1])}`, () => { if (chain === c) { open(); show(); } });
}

// =============== panel ===============
App.SIDES.thread = {
  render() {
    const box = (id, l, v) => `<label class="thf"><span>${l}</span><input class="fin" id="${id}" value="${esc(v)}" placeholder="${id === 'thA' ? 'Genesis 1:1' : 'Revelation 22:21'}" autocomplete="off" spellcheck="false"></label>`;
    let h = `<p class="empty" style="margin:6px 0 4px">Choose any two verses and find the fewest cross-references that join them.</p>
      <form>${box('thA', 'From', from)}${box('thB', 'To', to)}<div class="thb"><button class="chip gold">Find the thread</button><button type="button" class="chip" data-act="surprise">Surprise me</button></div></form>`;
    if (err) h += `<p class="therr" role="alert">${esc(err)}</p>`;
    if (chain) h += `<div class="thn"><span class="big">${chain.length - 1}</span><span>${chain.length === 2 ? 'step: these two verses reference each other directly' : 'steps from end to end'}</span></div>
      ${note ? `<p class="credit" style="margin:4px 0 0">${esc(note)}</p>` : ''}
      <div class="thb"><button class="chip gold" data-act="ride">Ride this thread</button><button class="chip" data-act="another">Another way</button><button class="chip" data-act="share">Copy link</button></div>
      <ol class="thc">${chain.map(i => `<li style="--c:${bColor(vb[i])}"><button data-i="${i}"><b>${esc(ref(i))}</b><span>${T[i] ? esc(clip(T[i], 190)) : 'Verse omitted in the BSB.'}</span></button></li>`).join('')}</ol>`;
    h += `<div class="sec"><span><b>Threads to try</b></span></div>${TRY.map(([a, b, t], k) => `<button class="li" data-try="${k}"><span>${esc(t)}<span class="sub">${esc(a)} → ${esc(b)}</span></span></button>`).join('')}
      <p class="credit">28,489 of the Bible’s 31,102 verses belong to one connected web. Any two of them are 5 steps apart on average, and 92% of pairs are within six. A thread shows how readers have linked these passages; it is a place to start reading, not a claim about what they mean.</p>`;
    return { grp: 'Six degrees of Scripture', title: 'Threads', html: h };
  },
  submit,
  click(e) {
    const t = e.target, tr = t.closest('[data-try]'), vi = t.closest('[data-i]'), a = t.closest('[data-act]')?.dataset.act;
    if (tr) { const [x, y] = TRY[+tr.dataset.try]; connect(verse(x), verse(y)); return; }
    if (vi) { App.emit('userSelect'); App.select(+vi.dataset.i); return; }
    if (a === 'surprise') surprise();
    if (a === 'another') another();
    if (a === 'ride') ride();
    if (a === 'share') navigator.clipboard.writeText(location.href.split('#')[0] + '#' + code(chain)).then(() => toast('Link copied'), () => toast('Copy is blocked here'));
  }
};

// =============== ways in: the verse card, the search box, a shared link ===============
const acts = App.cardActions;
App.cardActions = i => (acts ? acts(i) : '') + '<button class="chip" data-act="thread" title="Find how this verse connects to another">Thread</button>';
App.on('action', ({ a, i }) => { if (a !== 'thread') return; from = ref(i); to = ''; chain = null; err = note = ''; App.clearFocus('thread'); open(); setTimeout(() => $('#thB')?.focus(), 30); });
const extra = App.searchExtra;
App.searchExtra = q => {
  const m = q.match(/^(.+?)\s*(?:\bto\b|→|->)\s*(.+)$/i), a = m ? verse(m[1]) : -1, b = m ? verse(m[2]) : -1;
  return (a >= 0 && b >= 0 && a !== b ? `<button class="ri go" data-thread="${a},${b}"><span>Find the thread</span>${esc(ref(a))} → ${esc(ref(b))}</button>` : '') + (extra ? extra(q) : '');
};
App.on('openThread', s => { const [a, b] = s.split(',').map(Number); connect(a, b); });
App.on('hash', h => {
  const m = h.match(/^t-([a-z0-9]+(?:-[a-z0-9]+)+)$/i); if (!m) return;
  const v = m[1].split('-').map(x => parseInt(x, 36)); if (v.length > 40 || v.some(i => !(i >= 0 && i < N))) return;
  connect(v[0], v[v.length - 1]);
  // keep the exact route that was shared, as long as every link in it is real
  if (chain && v.every((x, k) => !k || linked(v[k - 1], x))) { chain = v; App.renderSide({}); show(); }
});
}
