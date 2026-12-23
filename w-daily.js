// Daily Thread: the same two verses for everyone each day. Walk from one to the other by cross-references, in as few moves as you can.
export function init(App, hub) {
const { N, T, vb, ref, esc, clip, bColor, toast, BOOKS } = App, $ = s => document.querySelector(s), KEY = 'bsb-daily';
const dayNum = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) - 20809; }; // 23 December 2026 is no. 1
let store = {}; try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let G = null, filter = '';
function puzzle(seed) {
  const r = rng(seed * 7919 + 13), F = App.famous.filter(App.web.main); let best = null;
  for (let k = 0; k < 60; k++) {
    const b = F[Math.floor(r() * F.length)], D = App.web.dist(b), far = F.filter(a => D[a] === 3 || D[a] === 4); if (!far.length) continue;
    best = { a: far[Math.floor(r() * far.length)], b, D }; best.best = D[best.a]; return best;
  }
  const D = App.web.dist(0), a = F.find(i => D[i] >= 2); return { a, b: 0, D, best: D[a] };
}
function load(n, practice) {
  const P = puzzle(practice ? n + 1e6 : n), s = !practice && store.g && store.g.n === n ? store.g : { n, trail: [P.a], moves: '', hints: 0, done: false };
  G = { ...P, ...s, practice }; filter = '';
}
const E = { g: '🟩', y: '🟨', r: '🟥', h: '💡' }, W = { g: 'closer', y: 'no closer', r: 'farther away' };
const count = () => G.moves.replace(/h/g, '').length;
const streak = () => { const d = store.last || 0, n = dayNum(); return d >= n - 1 ? store.streak || 0 : 0; };
function saveGame() { if (G.practice) return; store.g = { n: G.n, trail: G.trail, moves: G.moves, hints: G.hints, done: G.done }; keep(); }
function show() { const t = G.trail; App.showStrand(t.length > 1 ? t : [t[0], t[0]], G.done ? `<b>${esc(ref(G.a))}</b> to <b>${esc(ref(G.b))}</b>` : `Daily Thread · looking for <b>${esc(ref(G.b))}</b>`); if (!G.practice) try { history.replaceState(null, '', '#daily'); } catch (e) {} }
function pick(j) {
  const cur = G.trail[G.trail.length - 1], d = G.D[j] - G.D[cur]; G.trail.push(j); G.moves += d < 0 ? 'g' : d === 0 ? 'y' : 'r'; filter = '';
  if (j === G.b) {
    G.done = true;
    if (!G.practice && store.last !== G.n) { store.streak = store.last === G.n - 1 ? (store.streak || 0) + 1 : 1; store.last = G.n; store.played = (store.played || 0) + 1; store.top = Math.max(store.top || 0, store.streak); }
  }
  saveGame(); hub.render({}); show();
}
const share = () => `Bible Sphere Daily Thread #${G.n}\n${ref(G.a)} → ${ref(G.b)}\n${count()} moves (best possible ${G.best})\n${[...G.moves].map(c => E[c]).join('')}\nhttps://bible-sphere.davekort.com/#daily`;
const verse = (i, l) => `<div style="margin:10px 0"><small style="color:var(--mute)">${l}</small><div style="color:${bColor(vb[i])};font-weight:600;font-size:15px">${esc(ref(i))}</div><div class="wcap" style="margin:2px 0">${esc(clip(T[i], 200))}</div></div>`;
hub.views.daily = {
  title: 'Daily Thread', puzzle,
  teaser: () => { const n = dayNum(); return store.g?.n === n && store.g.done ? `Solved today. ${streak()}-day streak` : 'One puzzle a day: walk from verse to verse'; },
  enter() { if (!G || (!G.practice && G.n !== dayNum())) load(dayNum()); show(); },
  render() {
    if (!G) load(dayNum());
    const cur = G.trail[G.trail.length - 1], last = G.moves.replace(/h/g, '').slice(-1), pr = G.practice;
    let h = `<div class="sec" style="margin-top:12px"><span><b>${pr ? 'Practice' : `Puzzle no. ${G.n}`}</b></span><span>${streak() ? `${streak()}-day streak` : ''}</span></div>`;
    if (G.done) {
      return h + `<div class="thn" style="margin-top:4px"><span class="big">${count()}</span><span>moves · best possible is ${G.best}${count() === G.best && !G.hints ? '. Perfect!' : ''}</span></div>
        <p style="font-size:22px;letter-spacing:2px;margin:8px 0" aria-label="${[...G.moves].map(c => W[c] || 'hint').join(', ')}">${[...G.moves].map(c => E[c]).join('')}</p>
        <div class="wrow">${pr ? '' : '<button class="chip gold" data-act="share">Share result</button>'}<button class="chip${pr ? ' gold' : ''}" data-act="practice">${pr ? 'Another practice puzzle' : 'Play a practice puzzle'}</button><button class="chip" data-act="best">Show a shortest way</button></div>
        <ol class="thc">${G.trail.map(i => `<li style="--c:${bColor(vb[i])}"><button data-i="${i}"><b>${esc(ref(i))}</b><span>${esc(clip(T[i], 150))}</span></button></li>`).join('')}</ol>${pr ? '' : '<p class="credit">A new puzzle arrives at midnight.</p>'}`;
    }
    const all = App.web.near(cur), f = filter.toLowerCase(), list = f ? all.filter(i => ref(i).toLowerCase().includes(f) || T[i].toLowerCase().includes(f)) : all;
    h += `<p class="empty" style="margin:0">Each verse links to others. Follow the links from one to the next until you reach the target.</p>
      ${verse(G.b, 'Reach')}${verse(cur, G.trail.length === 1 ? 'Starting from' : 'You are at')}
      <p style="margin:6px 0;font-size:14px" role="status">${G.moves ? `<span style="font-size:18px;letter-spacing:1px" aria-hidden="true">${[...G.moves].map(c => E[c]).join('')}</span> ${last ? W[last][0].toUpperCase() + W[last].slice(1) : ''}` : `It can be done in ${G.best} moves.`}</p>
      <div class="wrow">${G.trail.length > 1 ? '<button class="chip" data-act="undo">Step back</button>' : ''}<button class="chip" data-act="hint">Hint</button>${pr ? '<button class="chip" data-act="today">Today’s puzzle</button>' : ''}</div>
      ${G.hint && G.hint[0] === cur ? `<p class="wcap" style="color:var(--gold)">Look in ${esc(BOOKS[G.hint[1]])}.</p>` : ''}
      <div class="sec"><span><b>Linked verses</b> · ${all.length}</span></div>
      ${all.length > 12 ? `<input class="fin" id="dtF" placeholder="Filter by book or word" value="${esc(filter)}" aria-label="Filter linked verses">` : ''}
      ${list.map(i => `<button class="xr" data-step="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${esc(clip(T[i] || 'Verse omitted in the BSB.', 120))}</button>`).join('') || '<div class="empty">None match.</div>'}
      <p class="credit">🟩 closer · 🟨 no closer · 🟥 farther away. Stepping back is free, but moves you made still count.</p>`;
    return h;
  },
  after(b) { if (this.typing) { this.typing = false; const i = b.querySelector('#dtF'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } },
  input(e) { if (e.target.id === 'dtF') { filter = e.target.value.trim(); this.typing = true; hub.render(); } },
  click(e, a) {
    const s = e.target.closest('[data-step]'); if (s) { pick(+s.dataset.step); return true; }
    if (a === 'undo') { G.trail.pop(); saveGame(); hub.render({}); show(); }
    if (a === 'hint') { const cur = G.trail[G.trail.length - 1], nx = App.web.near(cur).filter(i => G.D[i] < G.D[cur]); if (!(G.hint && G.hint[0] === cur)) { G.hints++; G.moves += 'h'; } G.hint = [cur, vb[nx.sort((x, y) => App.degree[y] - App.degree[x])[0]]]; saveGame(); hub.render(); }
    if (a === 'practice') { load(Math.floor(Math.random() * 1e6), true); hub.render({}); show(); }
    if (a === 'today') { load(dayNum()); hub.render({}); show(); }
    if (a === 'best') { const p = App.web.findPath(G.a, G.b); App.showStrand(p, `A shortest way · ${p.map(i => esc(ref(i))).join(' → ')}`); toast(p.map(ref).join(' → ')); }
    if (a === 'share') { const t = share(); if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: t }).catch(() => {}); else navigator.clipboard.writeText(t).then(() => toast('Result copied'), () => toast('Copy is blocked here')); }
  }
};
}
