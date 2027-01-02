// The sounds of the sphere: soft presses that go with what the screen shows. This file listens to the sphere, says what happened
// and where it is as you see it, and taps.js plays it. The ten sounds are listed in tones.js, their files are in sound/, and the
// choice is in Settings. Nothing here makes a sound while a recording is read aloud, on a tour, or when the site moves by itself.
import { TONES } from './tones.js';
import { makeTaps } from './taps.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x, r3 = x => Math.round(x * 1000) / 1000, OPENING = 5.4;
export { TONES };
// pref(): { on, id, vol }, read afresh each time
export function initSound(App, pref) {
  const AC = window.AudioContext || window.webkitAudioContext, none = { TONES, can: false, set() {}, demo() {}, held: async () => false, again() {} }; if (!AC || App.solo) return none;
  let ctx = null, master = null, back = null, cur = null, want = null, heard = performance.now(), watch = 0, hushed = false, acted = -1e9, tour = false, asleep = 0;
  const known = id => TONES.some(t => t.id === id) ? id : TONES[0].id, level = () => { const p = pref(); return p.on ? p.vol * p.vol * 2 : 0; };      // 0.7 is the level they were made at
  const reading = () => !!App.speaking, out = () => !pref().on || reading() || document.hidden;

  // ---------- the engine ----------
  // An iPhone treats this as it treats the clicks of its keyboard: with the ringer off it stays silent. That is left as it is, and
  // voices.js alone may ask for more, because a wrong word here could mute a reader.
  function engine() {
    if (ctx) return ctx; ctx = new AC({ latencyHint: 'interactive' }); master = ctx.createGain(); back = ctx.createGain(); master.gain.value = level();
    const guard = ctx.createDynamicsCompressor(); guard.threshold.value = -9; guard.knee.value = 6; guard.ratio.value = 8; guard.attack.value = 0.002; guard.release.value = 0.12;      // many at once never crackle
    back.connect(master); master.connect(guard); guard.connect(ctx.destination); return ctx;
  }
  const files = new Map(), bytes = f => { if (!files.has(f)) files.set(f, fetch(`sound/${f}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(e => { files.delete(f); throw e; })); return files.get(f); };
  const decode = b => new Promise((ok, no) => { const p = engine().decodeAudioData(b.slice(0), ok, no); p?.catch?.(no); });
  let air = null; const wind = () => air ||= bytes('wind').then(decode).catch(() => { air = null; return null; });      // without its wind a sound still plays
  const made = new Map();
  function make(id) {
    let p = made.get(id); if (p) { made.delete(id); made.set(id, p); return p; }
    p = Promise.all([bytes(id).then(decode), wind()]).then(([buf, a]) => { const t = TONES.find(x => x.id === id), bus = ctx.createGain(); bus.gain.value = Math.pow(10, (t.trim || 0) / 20); bus.connect(back); return { id, bus, v: makeTaps(ctx, bus, t, buf, a) }; });
    made.set(id, p); p.catch(() => made.delete(id));
    for (const k of [...made.keys()]) if (made.size > 4 && k !== id && k !== cur?.id) { const q = made.get(k); made.delete(k); q.then(o => { o.v.stop(); setTimeout(() => o.bus.disconnect(), 400); }).catch(() => {}); }
    return p;
  }
  async function use(id = pref().id) { id = want = known(id); const t = await make(id); if (want !== id) return null; if (cur !== t) { cur?.v.stop(); cur = t; spin = zoom = null; } return t; }

  // A browser lets a page make no sound before the first touch. Until then the engine waits, and nothing is stored up to come out late.
  // After a call or another app an iPhone can leave it "interrupted", or "running" with its clock stopped: off and on again wakes it.
  function wake() {
    if (out()) return Promise.resolve(); engine(); clearTimeout(watch); const c0 = ctx.currentTime;
    watch = setTimeout(() => { if (ctx.state === 'running' && ctx.currentTime === c0 && !out()) ctx.suspend().then(() => ctx.resume()).catch(() => {}); }, 260);
    return ctx.state === 'running' ? Promise.resolve() : ctx.resume().catch(() => {});
  }
  const rest = soon => { clearTimeout(asleep); asleep = setTimeout(() => { if (ctx?.state === 'running' && (out() || performance.now() - heard > 5000)) ctx.suspend().catch(() => {}); }, soon ? 300 : 0); };
  const hush = () => { cur?.v.stop(); spin = zoom = null; };
  const LISTEN = '#bListen,#rListen,#player,#plNote,[data-do=listen],[data-act=listen],[data-v]';      // these start a reader: the first sound of that tap is the reader's
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(ev, e => { if (e.target.closest?.(LISTEN) || ev === 'keydown' && /^l$/i.test(e.key)) return; acted = heard = performance.now(); if (out()) return; if (ctx?.state === 'running') join(); else wake().then(join); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hush(); rest(true); } else heard = performance.now(); });
  function quieter() { const r = reading(); if (r === hushed) return; hushed = r; if (!ctx) return; back.gain.cancelScheduledValues(ctx.currentTime); back.gain.setTargetAtTime(r ? 0 : 1, ctx.currentTime, r ? 0.06 : 0.2); if (r) { hush(); rest(true); } }
  setInterval(() => { quieter(); if (ctx?.state === 'running' && performance.now() - heard > 14000 && !spin && !zoom) rest(); }, 1000);
  function say(m, e) {
    if (!cur || out() || ctx.state !== 'running') return; quieter(); heard = performance.now();
    try { cur.v[m]?.(e); } catch (x) { console.error('sound', cur.id, m, x); }
  }

  // ---------- where things are, as you see them ----------
  const { cam } = App, V = cam.T.clone(), Q = cam.q.clone();
  const seen = (x, y, z, end) => { const a = end && App.motion().aim, T = a ? a.T || cam.T : cam.T; V.set(x, y, z).sub(T).divideScalar(Math.max(cam.rad, 0.05)).applyQuaternion(Q.copy(a ? a.q : cam.q).invert()); return { x: r3(clamp(V.x, -1.25, 1.25)), y: r3(clamp(V.y, -1.25, 1.25)), z: r3(clamp(V.z, -1, 1)) }; };
  const facts = i => ({ along: r3(i / App.N), book: App.vb[i], pos: seen(...App.posOf(i)) });

  // ---------- the opening ----------
  // Once there may be sound, it joins in at the moment the picture has reached: a browser that trusts the site plays all of it, others from the first touch on
  let joined = false;
  function join() {
    const t0 = App.openedAt, past = t0 ? (performance.now() - t0) / 1000 : -1; if (joined || past < 0 || past > OPENING - 0.1 || !cur || out() || ctx.state !== 'running' || App.sel >= 0) return; joined = true;
    const N = App.N, h = cam.q.clone().invert(), books = App.BOOKS.map((_, b) => {
      const i = App.bookFirst[b], n = App.bookN[b], [x, y, z] = App.posOf(i + (n >> 1)); V.set(x, y, z).applyQuaternion(h); return { t: (i / N + 0.2) * 4.118, group: App.groupOf[b], pos: { x: r3(V.x), z: r3(V.z) } }; });
    say('open', { dur: OPENING, past, books });
  }
  App.on('opening', () => { joined = false; if (!out()) use().then(wake).then(join).catch(() => {}); });

  // ---------- a finger comes down, on the glass or on a button ----------
  const glass = document.querySelector('#stage canvas'); let down = null;      // down: where and when, while it may still be a tap
  glass?.addEventListener('pointerdown', e => {
    down = e.isPrimary === false ? null : { x: e.clientX, y: e.clientY, t: performance.now() };
    if (e.isPrimary === false || App.motion().reveal < 1.2) return; const p = !App.motion().flat && App.hitGlobe(e.clientX, e.clientY); if (p) say('touch', { pos: seen(p.x, p.y, p.z) }); }, { capture: true });
  glass?.addEventListener('pointermove', e => { if (down && e.isPrimary !== false && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down = null; }, { capture: true, passive: true });
  glass?.addEventListener('pointerup', e => {
    const d = down; down = null; if (!d || performance.now() - d.t > 600 || App.motion().reveal < 1.2 || App.motion().flat) return;
    const p = App.hitGlobe(e.clientX, e.clientY); if (p) say('lift', { pos: seen(p.x, p.y, p.z) });
  }, { capture: true });
  addEventListener('pointerdown', e => { const b = e.isPrimary !== false && e.target.closest?.('button,[role=button]'); if (b && !b.disabled && !b.closest(LISTEN + ',.tones')) say('press', { x: r3(clamp((e.clientX / innerWidth - 0.5) * 1.4, -1, 1)) }); }, { capture: true });

  // ---------- a verse, the next one, and its links ----------
  let lines = -1, done = { i: -1, t: 0 }, trip = false;
  const byHand = () => !tour && performance.now() - acted < 900;
  App.on('journey', v => { tour = v; });
  App.on('picked', ({ i, prev, opt }) => {
    lines = -1; if (opt.quiet || i === prev || !byHand()) return; const now = performance.now(); if (done.i === i && now - done.t < 1500) return;      // a ride has already landed here
    done = { i, t: now }; const page = document.body.classList.contains('reading'), ch = App.chOf, d = opt.step || (page && prev >= 0 && Math.abs(ch[i] - ch[prev]) === 1 && App.CH[ch[i]].s === i ? Math.sign(i - prev) : 0);
    if (d) say('step', { ...facts(i), dir: d, bookChange: prev < 0 || App.vb[i] !== App.vb[prev] }); else say('verse', facts(i));
    if (!page && App.view.arcs) lines = i;             // heard as they shoot out
  });
  App.on('linksOut', i => { if (i === lines) grow(i); lines = -1; });
  function grow(i) {
    const to = App.beamTargets || []; if (App.sel !== i || !to.length || App.layout === 'theme' || document.body.classList.contains('reading') || App.motion().flat) return;
    const at = App.beamLands(); say('links', { to: to.slice(0, 24).map((j, k) => ({ pos: seen(...App.posOf(j), true), at: at[k] })) });
  }
  App.on('ride', ({ from, to }) => { lines = -1; trip = byHand(); if (trip) say('ride', { dur: (App.motion().ride?.dur || 2000) / 1000, from: seen(...App.posOf(from)), to: seen(...App.posOf(to)) }); });
  App.on('land', i => { const mine = trip; trip = false; const now = performance.now(); if (!mine || tour || done.i === i && now - done.t < 1500) return; done = { i, t: now }; say('verse', facts(i)); });
  App.on('spreadStop', to => { if (byHand()) say('split', { to, dur: to ? 2 : 2.2 }); });
  let page = false; new MutationObserver(() => { const r = document.body.classList.contains('reading'); if (r !== page) { page = r; if (byHand()) say('panel', { open: r }); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // ---------- turning and zooming: told 30 times a second, and told when it is over ----------
  let flown = 0, flew = false, spin = null, zoom = null, q0 = cam.q.clone(), d0 = 0, tick = 0, sp = 0, zs = 0, book = -1; const ahead = V.clone(), facing = () => App.verseOn(ahead.set(0, 0, 1).applyQuaternion(cam.q));
  const deep = (d, m) => clamp(Math.log(Math.max(0.001, m.home - 1) / Math.max(0.02, d - 1)) / Math.log((m.home - 1) / 0.065), 0, 1);
  App.on('frame', dt => {
    if (!ctx || ctx.state !== 'running' || out()) { q0.copy(cam.q); sp = zs = 0; return; }
    tick += dt; if (tick < 0.03) return; const t = tick; tick = 0; const m = App.motion(), now = performance.now(), ang = 2 * Math.acos(Math.min(1, Math.abs(q0.dot(cam.q)))) / t;
    const flying = !!(m.aim || m.ride), hand = !tour && !flying && !flew && now - flown > 160 && m.reveal > 1.3 && !m.flat, yaw = Math.sign(cam.q.y * q0.w - cam.q.w * q0.y + cam.q.x * q0.z - cam.q.z * q0.x) || 1; q0.copy(cam.q); flew = flying; if (flying) flown = now;
    const v = hand && ang > 0.1 ? clamp(ang / 3.2, 0, 1) : 0; sp += (v - sp) * 0.45;                    // its own slow drift makes no sound
    if (sp > 0.03 && (spin || m.drag || m.pinch || sp > 0.06)) {
      const b = App.layout === 'canon' ? App.vb[facing()] : book; spin = { speed: r3(sp), dir: yaw }; say('spin', spin);
      if (b !== book) { if (book >= 0) say('pass', { dir: Math.sign(b - book), speed: spin.speed, pos: { x: 0, z: 1 } }); book = b; }
    } else { if (spin) { say('spin', { ...spin, speed: 0 }); spin = null; } if (hand && App.layout === 'canon') book = App.vb[facing()]; }
    const dep = deep(cam.dist, m), dz = (dep - d0) / t; d0 = dep; const free = !tour && !m.ride && m.reveal > 1.3 && !m.flat && !m.aim; zs += ((free ? clamp(dz * 1.1, -1, 1) : 0) - zs) * 0.4;
    if (Math.abs(zs) > 0.04) { zoom = { depth: r3(dep), speed: r3(zs) }; say('zoom', zoom); } else if (zoom) { say('zoom', { ...zoom, speed: 0 }); zoom = null; }
  });

  // ---------- for Settings ----------
  const DEMO = { along: 0.86, pos: { x: 0, y: 0, z: 1 } }; let demos = [];
  if (!out()) use().then(wake).then(join).catch(() => {});
  return {
    TONES, can: true, use, say, get state() { return ctx?.state || 'none'; }, get cur() { return cur?.id; }, get engine() { return { ctx, out: master }; },
    // something changed in Settings
    set() { if (!ctx && !pref().on) return; engine(); master.gain.setTargetAtTime(level(), ctx.currentTime, 0.04); if (pref().on) { heard = performance.now(); wake(); use().catch(() => {}); } else { hush(); setTimeout(() => rest(), 400); heard = -1e9; } },
    // what the chosen one is like: a verse, then the next two
    async demo() {
      demos.forEach(clearTimeout); demos = []; if (out()) return true; const go = wake(); let t = null; try { t = await use(); } catch (e) { return false; } await go; if (!t) return true; t.v.stop(); say('touch', DEMO);
      demos = [[95, 'verse', DEMO], [900, 'step', { ...DEMO, dir: 1 }], [1350, 'step', { ...DEMO, dir: 1 }]].map(([ms, m, e]) => setTimeout(say, ms, m, e)); return true;
    },
    // Is sound held back? A call or another app can keep it: the engine is then not running, or says so while its clock stands still
    async held() { if (out()) return false; await wake(); const c0 = ctx.currentTime; await new Promise(r => setTimeout(r, 450)); return !out() && (ctx.state !== 'running' || ctx.currentTime === c0); }
  };
}
