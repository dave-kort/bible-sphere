// Two screens at once: you read in this window while the sphere, in a window of its own on another monitor, turns to the verse
// you're on. The two windows talk inside this browser only; nothing leaves the computer.
// This one file runs on both sides. The sphere's window is the same site opened with ?sphere: it shows the sphere alone, keeps
// nothing of its own, and rests like the sphere always does until the reading moves.
export const SOLO = /[?&]sphere(?:[=&]|$)/.test(location.search);
const FAR = 2.4;                    // how far back it stands at first: the whole globe, just past the edges of the screen
const SETTLE = 260;                 // while the page is scrolling, wait for a verse to stay this long, in milliseconds
const MINE = 4000;                  // after you turn the sphere by hand it is yours for this long

if (SOLO) {
  document.body.classList.add('solo');
  // your notes, check marks and place belong to the reading window; a second copy must never write over them
  try { Storage.prototype.setItem = Storage.prototype.removeItem = Storage.prototype.clear = () => {}; } catch (e) {}
  const st = document.createElement('style'); st.textContent = `
body.solo :is(#reader,#side,#hint,#toast,#caption,#player,#bBack,#focus,.brand,.sbox,.tools){display:none!important}
body.solo #top{justify-content:flex-end}
body.solo #dock{max-width:900px}
body.solo #reticle b{font-size:16px}
#soloBar{position:fixed;left:max(20px,env(safe-area-inset-left));top:calc(16px + var(--sat));z-index:6}
#soloBar button{display:flex;align-items:center;gap:9px;height:44px;padding:0 16px 0 13px;border-radius:14px;font-size:14.5px;color:var(--ink)}
@media (hover:hover) and (pointer:fine){#soloBar button:hover{background:var(--pop,rgba(44,30,16,.92))}}
#soloBar svg{width:18px;height:18px;color:var(--gold)}
#soloMsg{position:fixed;left:50%;bottom:calc(150px + var(--sab));transform:translateX(-50%);z-index:5;width:max-content;max-width:min(560px,calc(100vw - 32px));padding:12px 20px;border-radius:16px;text-align:center;text-wrap:balance;font-size:15px;color:var(--ink);background:var(--pop,rgba(26,19,13,.88));border:1px solid var(--line);pointer-events:none;opacity:0;transition:opacity .6s}
#soloMsg.on{opacity:1}
body.solo :is(#dock,#top,#soloBar){transition:opacity .6s}
body.solo.still :is(#dock,#top,#soloBar):not(:focus-within){opacity:0;pointer-events:none}
body.solo.still #top:not(:focus-within)>*{pointer-events:none}
body.solo.still #stage canvas{cursor:none}
@media (prefers-reduced-motion:reduce){#soloMsg,body.solo :is(#dock,#top,#soloBar){transition:none}}`;
  document.head.append(st);
}

const $ = s => document.querySelector(s);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function initBeside(App) {
  if (!('BroadcastChannel' in window)) return;
  const ch = new BroadcastChannel('bible-sphere ' + new URL('./', location.href).pathname);
  const id = Math.random().toString(36).slice(2), say = o => { try { ch.postMessage({ id, ...o }); } catch (e) {} };
  // the arrangement (Canon, Time or Themes) that this window shows or is on its way to
  let lay = App.layout, going = false; const settled = [];
  App.on('layoutStart', n => { lay = n; going = true; });
  App.on('layout', () => { going = false; for (const f of settled.splice(0)) f(); });
  const arrange = n => { if (n === lay) return; if (going) settled.push(() => arrange(n)); else App.setLayout(n); };
  (SOLO ? sphereSide : pageSide)({ App, ch, id, say, arrange, lay: () => lay, going: () => going, later: f => settled.push(f) });
}

// ---------- the reading window ----------
function pageSide({ App, ch, id, say, arrange, lay, going, later }) {
  const btn = $('#rBeside'), body = document.body.classList, touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  let at = -1, t = 0, chosen = -1e9, open = false, filled = false;
  if (App.no3d || touch) return;                                   // phones and tablets have one screen
  body.add('canbeside');

  const tell = () => say({ m: 'at', i: at, t, lay: lay(), how: tell.how });
  const move = (i, how) => { if (i < 0) return; tell.how = how; if (i === at) return; at = i; t = Date.now(); if (open) tell(); };
  App.on('select', ({ i }) => { chosen = performance.now(); move(i, App.speaking ? 'listen' : 'open'); });
  App.on('readAt', i => { if (performance.now() - chosen > 600) move(i, 'scroll'); });      // scrolling past a verse
  App.on('speak', i => move(i, 'listen'));                                                  // the verse being read aloud, wherever its moment is known
  App.on('hearing', ci => { if (at < 0 || App.chOf[at] !== ci) move(App.CH[ci].s, 'listen'); });   // a recording has reached this chapter
  App.on('layoutStart', () => { if (open) tell(); });

  // With the sphere on its own screen, the page takes the whole of this one, and gives it back afterwards.
  const press = () => { $('#rFocus').setAttribute('aria-pressed', body.contains('focusread')); };
  function fill() { if (!open || body.contains('focusread')) return; body.add('focusread'); filled = true; press(); }
  $('#rFocus').addEventListener('click', () => { filled = false; });
  function set(on) {
    if (on === open) return; open = on; btn.setAttribute('aria-pressed', on);
    if (on) { if (body.contains('reading')) { fill(); App.page.cover(); } }
    else if (filled) { filled = false; body.remove('focusread'); press(); App.page.cover(); }
    if (App.sideName === 'settings') App.renderSide({ keepScroll: true });
  }
  // On a tall screen most of a chapter's end would never reach the usual reading line. So the line starts high on the
  // page beside the first verse and moves down to the last verse as the chapter runs out.
  function line(el) {
    if (!open) return 0.3; const p = el.getBoundingClientRect(), vs = el.querySelectorAll('.v'), z = vs[vs.length - 1]?.getBoundingClientRect().bottom ?? p.bottom, h = p.height || 1;
    const f = Math.max(0.3 * clamp(el.scrollTop / (0.3 * h), 0.1, 1), 0.3 + 0.6 * clamp(1 - (z - p.bottom) / (0.6 * h), 0, 1) - (z > p.bottom + 0.6 * h ? 1 : 0));
    return Math.min(f, (z - 4 - p.top) / h);
  }

  function start() {
    if (open) { say({ m: 'close' }); return; }
    const w = Math.round(Math.min(1200, screen.availWidth * 0.7)), h = Math.round(Math.min(860, screen.availHeight * 0.8));
    const win = window.open(location.pathname + '?sphere', 'bible-sphere-beside', `popup,width=${w},height=${h}`);
    if (!win) { App.toast('Your browser stopped the new window. Allow pop-ups for this site, then press it again.', 6000); return; }
    if (!body.contains('reading')) { if (App.sideName) App.closeSide(); App.readNow(); }
  }
  btn.onclick = start;
  App.beside = { start, fill, line, get open() { return open; } };

  ch.onmessage = ({ data: d }) => {
    if (d.m === 'hello') { set(true); tell(); }
    else if (d.m === 'left') set(false);
    else if (d.to !== id) return;
    else if (d.m === 'lay') arrange(d.lay);
    else if (d.m === 'go' && d.i >= 0 && d.i < App.N) { const go = () => { if (d.i === App.sel) return; App.emit('userSelect'); App.select(d.i, { pick: true }); }; going() ? later(go) : go(); }
  };
  say({ m: 'ask' });                                              // after a reload: is a sphere window already open?
  addEventListener('pagehide', () => say({ m: 'gone' }));
  addEventListener('pageshow', e => { if (e.persisted) { set(false); say({ m: 'ask' }); } });
}

// ---------- the sphere's window ----------
function sphereSide({ App, ch, say, arrange, lay, going, later }) {
  const body = document.body.classList, cv = $('#stage canvas');
  let from = null, seen = 0, now = -1, timer = 0, back = 0, far = FAR, touched = -1e9, held = false, riding = false, mine = false, own = false, asked = null, askedAt = -1e9, met = false;

  document.body.insertAdjacentHTML('beforeend', `<div id="soloBar"><button class="glass" title="Full screen (F)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>Full screen</span></button></div><div id="soloMsg" role="status"></div>`);
  document.title = 'Sphere · Bible Sphere';
  const msg = $('#soloMsg'); let msgT = 0;
  function note(s, ms) { clearTimeout(msgT); if (s) msg.textContent = s; msg.classList.toggle('on', !!s); if (s && ms) msgT = setTimeout(() => note(''), ms); }
  const full = $('#soloBar button'), isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement), root = document.documentElement;
  const toggle = () => { try { const p = isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (root.requestFullscreen || root.webkitRequestFullscreen).call(root); p?.catch?.(() => {}); } catch (e) {} };
  full.onclick = () => { toggle(); full.blur(); };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { full.querySelector('span').textContent = isFull() ? 'Leave full screen' : 'Full screen'; });

  // the controls are there while the mouse moves, then only the sphere is
  let calm = 0; const stir = (ms = 3500) => { body.remove('still'); clearTimeout(calm); calm = setTimeout(() => body.add('still'), ms); };
  addEventListener('pointermove', () => stir(), { passive: true }); addEventListener('pointerdown', () => stir(), true); addEventListener('focusin', () => stir());
  stir(14000);

  // ----- turning to the verse
  function follow(i, how) {
    if (i < 0) return; now = i; clearTimeout(timer);
    if (i === App.sel) return;
    if (how === 'scroll') timer = setTimeout(turn, SETTLE); else turn();
  }
  function turn() {
    clearTimeout(timer); clearTimeout(back); const i = now; if (i < 0 || riding) return;
    if (going()) { later(turn); return; }
    const wait = held ? MINE : MINE - (performance.now() - touched), near = App.sel >= 0 && App.chOf[App.sel] === App.chOf[i];
    if (wait > 0) back = setTimeout(turn, wait + 50);              // your hand is on it: mark the verse now, turn to it afterwards
    own = true; App.select(i, { open: false, quiet: true, soft: i !== App.sel, fly: wait <= 0, dist: far, dur: near ? 1700 : 2800 }); own = false;
    document.title = App.ref(i) + ' · Bible Sphere';
  }
  App.on('userSelect', () => { mine = true; });
  App.on('ride', () => { riding = true; });
  App.on('select', ({ i }) => {                                    // a star or a beam pressed here opens its verse on the reading page
    if (own) return; riding = false; if (mine) { now = i; if (from) say({ m: 'go', i, to: from }); } mine = false; document.title = App.ref(i) + ' · Bible Sphere';
    if (now !== i) turn();
  });
  App.on('layoutStart', n => { if (n === asked) return; asked = n; askedAt = performance.now(); if (from) say({ m: 'lay', lay: n, to: from }); });
  // how close you like to stand is kept from verse to verse
  const touch = () => { touched = performance.now(); }, stand = () => { if (!App.spread) far = clamp(App.cam.tDist, 1.12, 6); };
  cv.addEventListener('pointerdown', () => { held = true; touch(); });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { if (held) { held = false; touch(); stand(); } });
  document.addEventListener('wheel', e => { if (e.target === cv) { touch(); stand(); } }, { passive: true });
  cv.addEventListener('dblclick', () => setTimeout(() => { touch(); stand(); }, 60));
  $('#spread').addEventListener('input', touch); $('#gather').addEventListener('click', touch);

  // of the site's keys, only the ones for looking work here
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input') || e.key === 'Tab') return;
    const k = e.key.toLowerCase(), button = e.target.closest?.('button') && (k === 'enter' || k === ' ');
    if (button || /^[123g]$/.test(k)) { if (k === 'g') touch(); return; }
    if (k === '+' || k === '=' || k === '-') { touch(); setTimeout(stand, 0); return; }
    if (k === '0') { touch(); far = FAR; return; }
    e.stopImmediatePropagation(); if (k === 'f' && !e.repeat) toggle();
  }, true);

  // ----- what you've read and how you like the sphere to look come from the reading window as you change them there
  function mirror(json) {
    try { const j = JSON.parse(json); if (!j) return; const { S } = App.extra; Object.assign(S, j); S.prefs = { ...j.prefs, sound: false, chimes: false, haptics: false, taps: false }; App.readSet.clear(); for (const c of j.read || []) App.readSet.add(c); App.extra.refresh(); } catch (e) { console.warn('could not mirror', e); }
  }
  const KEY = 'bsb-sphere-v2'; try { mirror(localStorage.getItem(KEY)); } catch (e) {}
  addEventListener('storage', e => { if (e.key === KEY && e.newValue) mirror(e.newValue); });

  const LOST = 'Open Bible Sphere in another window. This sphere turns to whatever you read there.';
  ch.onmessage = ({ data: d }) => {
    if (d.m === 'ask') say({ m: 'hello' });
    else if (d.m === 'close') window.close();
    else if (d.m === 'gone' && d.id === from) { from = null; setTimeout(() => { if (!from) note(LOST); }, 2500); }      // a reload is back sooner than that
    else if (d.m === 'at') {
      if (from && d.id !== from && d.t < seen) return;             // two reading windows: the one that moved last leads
      from = d.id; seen = Math.max(seen, d.t); note(''); if (!met) { met = true; note('Drag this window to your other screen, then press Full screen. The sphere follows your reading.', 12000); }
      if (d.lay === asked || performance.now() - askedAt > 8000) { asked = d.lay; askedAt = -1e9; if (d.lay !== lay()) arrange(d.lay); }
      follow(d.i, d.how);
    }
  };
  if (App.no3d) { note('The sphere needs 3D, and this browser has it turned off.'); return; }
  say({ m: 'hello' }); setTimeout(() => { if (!from) note(LOST); }, 2000);
  addEventListener('pagehide', () => say({ m: 'left' }));
  addEventListener('pageshow', e => { if (e.persisted) say({ m: 'hello' }); });
}
