// The three human readers of the Berean Standard Bible: Bob Souer, Barry Hays and Jordan Gilbert. Their recordings are given to
// the public domain by the Berean Bible, one file for each chapter, and play from the publisher's own site.
// A recording starts on a verse only where that verse's moment has been measured and checked (voices/<reader>/bNN.json).
// Until then it opens the chapter from verse 1 and says so. No verse is ever lit by a guess.

const AT = 'https://openbible.com/audio/';
const AB = 'Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti 2Ti Tts Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev'.split(' ');
export const READERS = { souer: { n: 'Bob Souer', end: '' }, hays: { n: 'Barry Hays', end: '_H' }, gilbert: { n: 'Jordan Gilbert', end: '_G' } };
const TIMED = ['souer', 'hays', 'gilbert'];             // the readers whose verse times are ready
const PLACE = 'bsb-listen';
// iPhones, iPads and Safari. There a player that starts muted can stay silent for good, so here it never is.
const APPLE = (() => { const u = globalThis.navigator?.userAgent || ''; return /iP(hone|ad|od)/.test(u) || (/Macintosh/.test(u) && /Safari\//.test(u) && !/Chrom|Firefox|Edg/.test(u)); })();
// Chrome and its relatives (Edge, Brave, Opera, Android's own) jump inside a recording by a rough guess, up to 4 seconds off with
// Barry Hays and 1 with Jordan Gilbert. voices/<reader>/land.json says how much later each verse has to be asked for there, so that
// the sound stands right on it. An iPhone lands right by itself, and there, as in every browser not measured, nothing is changed.
const ROUGH = /Chrom(e|ium)\//.test(globalThis.navigator?.userAgent || ''), LAND = ['hays', 'gilbert'];
const SLEEP = [['', 'Off'], ['15', '15 minutes'], ['30', '30 minutes'], ['45', '45 minutes'], ['60', '1 hour'], ['120', '2 hours'], ['chapter', 'End of this chapter'], ['book', 'End of this book']];

// It is meant to run all night with the screen off, until someone stops it. A phone lets a page go on in the dark only while
// it is making sound, so there is never a gap: the next chapter is loaded early in a second player and takes over at once,
// a finished chapter starts over until the next one speaks, and while a lost signal is being tried again a
// hum too faint to hear keeps the page awake. All three players are opened by the first tap, because an iPhone asks for that.
// line: a way to reach another copy of the site open on this device, so that only one of them reads aloud.
export function initVoices(App, { S, aud, on, load = App.load, timed = TIMED, make = () => new Audio(), line = null, apple = APPLE, rough = ROUGH }) {
  const { CH, BOOKS, chOf, chRef, toast } = App;
  let P = null, tries = 0, sleep = null, told = false, want = false, held = 0, retry = 0, quiet = 0, look = 0, open = false; const times = new Map();
  let cur = aud, nxt = make(), next = '', nextBad = 0; const hum = make();
  const file = (ci, k) => { const n = `BSB_${String(CH[ci].b + 1).padStart(2, '0')}_${AB[CH[ci].b]}_${String(CH[ci].c).padStart(3, '0')}${READERS[k].end}.mp3`; return (globalThis.BS_FILE || globalThis.BS_KEPT)?.sound(k, n) || `${AT}${k}/${n}`; };      // a recording kept on this device, or beside the copy for a computer, comes first
  const away = (ci, k) => globalThis.navigator?.onLine === false && /^https?:/.test(file(ci, k));      // no signal, and this chapter isn't kept here: it can’t be heard now
  const reader = () => READERS[S.prefs.reader] ? S.prefs.reader : 'souer';       // anyone who had the device's voice hears Bob Souer
  // after the last chapter comes the first one again
  const following = ci => { let n = App.nextCh(ci, 1); if (n >= 0) return n; for (n = ci; App.nextCh(n, -1) >= 0;) n = App.nextCh(n, -1); return n; };
  const halts = () => S.prefs.cont === false || sleep?.at === 'chapter' || (sleep?.at === 'book' && CH[following(P.ci)].b !== CH[P.ci].b);

  // where each verse of a chapter begins, in seconds: [null, 4.2, 9.8, …] by verse number, or null when they aren't ready
  async function startsOf(ci, k) {
    if (!timed.includes(k)) return null; const b = CH[ci].b, key = k + b;
    if (!times.has(key)) times.set(key, load(`voices/${k}/b${String(b).padStart(2, '0')}.json`).then(j => { here.set(key, j); return j; }).catch(() => { times.delete(key); return null; }));
    const j = await times.get(key); if (rough && LAND.includes(k) && !lands.get(k)?.[0]) await Promise.race([landOf(k), new Promise(r => setTimeout(r, 1500))]);
    return fits(j, ci);
  }
  const lands = new Map(), landOf = k => { let a = lands.get(k); if (!a) { a = load(`voices/${k}/land.json`).then(j => { if (j?.length === CH.length) lands.set(k, j); else lands.delete(k); }, () => { lands.delete(k); }); lands.set(k, a); } return a; };
  // lead: how much later than t to ask for, in seconds. clk: where the sound really is, whatever the player says after such a jump
  const lead = t => { const v = t && P?.st ? lineAt(P.st, t) : 0; return v ? (lands.get(P.k)?.[P.ci]?.[v - 1] || 0) / 100 : 0; }, clk = () => cur.currentTime - (P?.skew || 0);
  const here = new Map(), fits = (j, ci) => { const t = j?.[CH[ci].c]; return Array.isArray(t) && t.length === CH[ci].n + 1 ? t : null; };
  const sure = (st, v) => { let k = v; while (k > 1 && st?.[k] == null) k--; return k; };               // the verse itself, or the nearest earlier one whose time is sure
  const lineAt = (st, t) => { let v = 0; for (let k = 1; k < st.length; k++) if (st[k] != null && st[k] <= t + 0.05) v = k; return v; };

  const place = () => { try { const p = JSON.parse(localStorage.getItem(PLACE) || 'null'); return p && Number.isInteger(p.ci) && CH[p.ci] && p.t >= 0 && READERS[p.k] ? p : null; } catch (e) { return null; } };
  let kept = 0; const keep = (now, t = P?.aim ? P.aim.t : clk()) => { if (!P || (!now && Date.now() - kept < 5000)) return; kept = Date.now(); try { localStorage.setItem(PLACE, JSON.stringify({ k: P.k, ci: P.ci, t: Math.round(t * 10) / 10, at: kept })); } catch (e) {} };

  function card() {
    const m = navigator.mediaSession; if (!m || !P) return;
    try {
      m.metadata = new MediaMetadata({ title: chRef(P.ci), artist: READERS[P.k].n, album: 'Berean Standard Bible', artwork: [{ src: new URL('icons/icon-512.png', location.href.split(/[?#]/)[0]).href, sizes: '512x512', type: 'image/png' }] });
      const act = (n, f) => { try { m.setActionHandler(n, f && (d => { on.touch?.(); f(d || {}); })); } catch (e) {} };      // a button on the lock screen or the headphones is a touch too
      act('play', () => { if (!on.play?.()) resume(); }); act('pause', () => pause()); act('previoustrack', () => step(-1)); act('nexttrack', () => step(1)); act('seekto', d => { if (d.seekTime != null) seek(d.seekTime); }); act('stop', () => on.stop()); act('seekbackward', null); act('seekforward', null); m.playbackState = want ? 'playing' : 'paused';
    } catch (e) {}
  }
  const clock = () => { try { if (isFinite(cur.duration)) navigator.mediaSession?.setPositionState?.({ duration: cur.duration, position: Math.max(0, Math.min(clk(), cur.duration)), playbackRate: cur.playbackRate }); } catch (e) {} };

  // ---------- the hum: a few seconds of the faintest noise, made here, that repeats ----------
  function hush() {
    const n = 32000, v = new DataView(new ArrayBuffer(44 + n * 2)), w = (o, t) => [...t].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (let k = 0; k < n; k++) v.setInt16(44 + k * 2, k * 7919 % 3 - 1, true); return URL.createObjectURL(new Blob([v], { type: 'audio/wav' }));
  }
  const fill = yes => { if (!open) return; if (yes) { if (hum.paused) hum.play()?.catch?.(() => {}); } else if (!hum.paused) hum.pause(); };
  // Inside the first tap, so the phone will let these two play later on. After the real one, and muted, so neither can take the sound from it.
  function unlock() {
    if (open) return; open = true; try { const u = hush(); hum.loop = true; for (const el of [hum, nxt]) { el.preload = 'auto'; el.src = u; el.muted = true; el.play()?.catch?.(() => {}); el.pause(); el.muted = false; } } catch (e) {}
  }

  // tells an iPhone that this is listening, not a sound effect: it is heard with the ringer off too
  const claim = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {} };
  // where the starting second is known, it goes in the address, so a file opens there by itself. This matters most
  // where the player is never muted: on an Apple device, or anywhere once a silent start has been tried again.
  const loud = () => apple || !!P?.loud, src = () => file(P.ci, P.k) + (loud() && P.t ? '#t=' + (P.t + lead(P.t)) : '');
  const run = (el, src) => { el.src = src; el.defaultPlaybackRate = el.playbackRate = P.rate; el.loop = !halts(); };
  const calm = () => { clearTimeout(retry); retry = 0; held = Date.now(); };
  // silent until the sound stands at the verse asked for, so nobody hears the chapter's opening first
  const hush1 = (on, most = 15000) => { on = on && !loud(); cur.muted = on; clearTimeout(quiet); if (on) quiet = setTimeout(() => { if (P && (P.aim || P.verse || !cur.readyState)) hush1(true); else cur.muted = false; }, most); };
  // Whether anything has been heard since the last tap. When it hasn't after a few seconds, the page says so and offers one tap to
  // try again. A chapter that follows by itself in the night asks for nothing.
  const ear = tap => ({ since: tap ? Date.now() : 0, heard: !tap, ran: 0, mark: null, taken: false });
  function hear(c) {
    if (cur.muted || cur.paused || P.heard) return; const d = P.mark == null ? 0 : c - P.mark; P.mark = c; if (d > 0 && d < 2) P.ran += d;
    if (P.ran > 0.3) { P.heard = true; on.quiet?.(''); }
  }
  const why = () => { let s = ''; try { s = navigator.audioSession?.state; } catch (e) {} return s === 'interrupted' || P.taken ? 'taken' : cur.readyState ? 'still' : 'shut'; };
  setInterval(() => {
    if (!P || P.heard || !P.since || !(want || P.taken)) return; const s = Date.now() - P.since;
    if (P.verse && cur.muted && !cur.paused && cur.readyState > 2 && s > 4000) { cur.muted = false; clearTimeout(quiet); }          // the verse times are stuck on the way: sound comes first
    if (s > 6000 || P.taken) on.quiet?.(why());
  }, 1000);
  // one tap on Try again: a new player, opened inside that tap, at the same place, and never muted
  function afresh() {
    if (!P) return; const old = cur, t = P.aim ? P.aim.t : Math.max(P.prev || 0, P.t || 0); cur = make(); wire(cur); cur.preload = 'auto'; try { old.pause(); old.muted = false; old.removeAttribute('src'); old.load(); } catch (e) {}
    P = { ...P, t, prev: 0, skew: 0, own: false, aim: null, going: false, loud: true, off: 0, cut: 0, ...ear(true) }; tries = 0; want = true; calm(); clearTimeout(look); hush1(false); claim('playback'); take(); run(cur, src()); const mine = P;
    cur.play()?.catch?.(e => { if (P === mine && e?.name === 'NotAllowedError') on.fail('tap'); }); state(); on.quiet?.(''); on.pause(false);
    if (P.verse) startsOf(P.ci, P.k).then(st => { if (P !== mine || !P.verse) return; P.st = st; if (st) go(P.verse); else P.verse = 0; });
  }
  // ---------- one voice at a time, always ----------
  // The next chapter waits in a player of its own, and a phone's play button, on the lock screen or the headphones, can start that
  // one by mistake, over the voice being heard. A player that isn't the current one is stopped the moment it starts and put back to
  // its beginning. If the reading stood paused, the press was meant for the reading, so the reading goes on.
  // leave: the last chapter's player, already muted, is let go once the next one is heard.
  let leave = null;
  const press = () => { if (!on.play?.()) resume(); };
  function stray(el) { if (el === cur || el === leave?.el || el.paused) return; el.pause(); try { if (el.currentTime) el.currentTime = 0; } catch (e) {} if (P && !want) press(); }
  hum.addEventListener('play', () => { if (P && !want && !hum.paused) { hum.pause(); press(); } });
  // The site open twice, in two tabs or windows: the one started last goes on, and the other one pauses, with its place kept.
  const me = Math.random().toString(36).slice(2); let since = 0;
  const tell = () => { try { line?.postMessage({ me, since }); } catch (e) {} }, take = () => { since = Date.now(); tell(); };
  if (line) line.onmessage = ({ data: d }) => { if (!P || !want || !d?.since || d.me === me) return; if (d.since > since || (d.since === since && d.me > me)) { pause(); on.other?.(); } else tell(); };
  // the file is set and started at once, inside the tap or as the last chapter ends; everything else can wait
  function begin(ci, t, verse) {
    const was = P?.ci; P = { ...P, ci, t: t || 0, verse: verse || 0, st: null, last: -1, prev: 0, own: false, going: was != null, asked: 0, near: 0, from: 0, floor: 0, end: 0, skew: 0, aim: null, ...ear(true) }; want = true; calm(); if (was != null) fill(true);
    if (P.verse) { const st = timed.includes(P.k) && fits(here.get(P.k + CH[ci].b), ci); if (st) { const k = sure(st, P.verse); P.t = P.from = k > 1 ? st[k] : 0; P.st = st; P.asked = P.verse; P.verse = 0; note(k); } }
    hush1(!!(P.verse || P.t) && timed.includes(P.k)); run(cur, src()); const mine = P;
    const p = cur.play(); if (p) p.catch(e => { if (P === mine && e?.name === 'NotAllowedError') { if (P.going) again(); else on.fail('tap'); } });
    opened(was);
  }
  function opened(was) {
    const mine = P; on.chapter(P.ci, was); card(); keep(true, P.t);
    startsOf(P.ci, P.k).then(st => { if (P !== mine) return; P.st = st; if (st && P.t && !P.verse) P.skew = lead(P.t); if (st && P.verse) go(P.verse); else if (P.verse) { hush1(false); if (!away(P.ci, P.k)) toast(`The verse places couldn’t be fetched, so ${chRef(P.ci)} plays from its start.`, 5000); P.verse = 0; } });
  }
  // the next chapter is fetched while this one plays: once this one is all here, or a while in
  function prepare() {
    if (!open || halts()) return; const n = following(P.ci), key = P.k + n; if (next === key || Date.now() < nextBad) return;
    let had = 0; try { had = cur.buffered.length ? cur.buffered.end(cur.buffered.length - 1) : 0; } catch (e) {}
    const left = cur.duration - cur.currentTime; if (cur.currentTime < 4 || !(had >= cur.duration - 1 || cur.currentTime > 30 || left < 60)) return;
    next = key; nxt.pause(); nxt.preload = 'auto'; run(nxt, file(n, P.k)); nxt.load();
  }
  // this chapter is over, and the next one takes over
  function turn(unheard) {
    const was = P.ci, n = following(was);
    if (next === P.k + n && !nxt.error) {      // still on its way is good enough: what has come of it is kept
      if (nxt.readyState < 3) fill(true);
      const old = cur; cur = nxt; nxt = old; next = ''; calm(); try { cur.volume = 1; } catch (e) {} cur.playbackRate = P.rate; cur.loop = true; old.muted = true; if (cur.currentTime) try { cur.currentTime = 0; } catch (e) {}
      P = { ...P, ci: n, t: 0, verse: 0, st: null, last: -1, prev: 0, own: false, going: true, asked: 0, near: 0, from: 0, floor: 0, end: 0, skew: 0, aim: null, ...ear(false) }; const mine = P, off = () => { if (leave?.off === off) leave = null; if (cur !== old) { old.pause(); old.loop = false; } old.muted = false; }; leave = { el: old, off };
      const p = cur.play(); if (p?.then) p.then(off, () => { off(); if (P === mine && want) again(); }); else off(); setTimeout(off, 1500); opened(was);
    } else { begin(n); Object.assign(P, ear(false)); }
    if (unheard !== true) on.done(was);
  }
  const ready = f => { if (cur.readyState >= 1) f(); else cur.addEventListener('loadedmetadata', f, { once: true }); };
  // near: the verse it really starts on, where the one asked for has no sure moment of its own in this recording
  const note = k => { P.near = k < P.asked && P.st ? k : 0; if (P.near) toast(`Verse ${P.asked} isn’t marked yet in ${READERS[P.k].n}’s recording, so it plays from verse ${k}.`, 6000); on.near?.(); };
  // A jump is asked for until the sound really stands there. Some browsers, iPhones above all, can lose one that comes while
  // a recording is still opening, and would then play the chapter from its top. Until it lands: no sound, no verse lit, no place kept.
  const jump = t => { P.t = P.prev = P.floor = t; P.last = -1; P.own = true; P.skew = lead(t); P.aim = { t, first: Date.now(), at: Date.now(), seen: Date.now() }; cur.currentTime = t + P.skew; clearTimeout(look); look = setTimeout(landed, 400); };
  function landed() {
    clearTimeout(look); const a = P?.aim; if (!a) return true; const now = Date.now(), c = clk();
    if (cur.readyState && !cur.seeking && c > a.t - 1.5 && c < a.t + 3 + (now - a.at) / 1000 * (cur.playbackRate || 1)) { P.aim = null; P.own = false; P.prev = c; hush1(false); if (!cur.paused) fill(false); return true; }
    const idle = !want || !cur.readyState || cur.seeking; look = setTimeout(landed, want ? 400 : 2000);
    if (idle) a.first += now - a.seen; a.seen = now;                // paused, or still opening: only time spent playing in the wrong place counts
    if (!cur.readyState || cur.seeking || now - a.at < 350) return false;
    if (now - a.first > 7000) { P.aim = null; P.own = false; P.prev = c; clearTimeout(look); hush1(false); toast(P.asked > 1 ? `The recording wouldn’t move to verse ${P.asked}. Tap the verse again to retry.` : 'The recording wouldn’t move there. Tap again to retry.', 6000); return true; }
    if (!a.whole && now - a.first > 4000) { a.whole = true; a.at = now; run(cur, file(P.ci, P.k) + '#t=' + (a.t + P.skew)); if (want) cur.play()?.catch?.(() => {}); return false; }     // opened afresh, with the place in its address
    a.at = now; cur.currentTime = a.t + P.skew; return false;
  }
  function go(v) { const k = sure(P?.st, v), t = k > 1 ? P.st[k] : 0, mine = P; P.verse = 0; P.asked = v; P.from = t; note(k); if (t) { P.t = t; ready(() => { if (P === mine) jump(t); }); } else hush1(false); }
  function seek(t) { if (P) { jump(Math.max(0, Math.min(t, (cur.duration || 1e9) - 0.2))); clock(); keep(true); } }
  const state = () => { try { if (navigator.mediaSession) navigator.mediaSession.playbackState = want ? 'playing' : 'paused'; } catch (e) {} };
  const pause = () => { want = false; calm(); fill(false); cur.pause(); if (P) P.off = Date.now(); keep(true); state(); on.pause(true); };
  // after a longer pause the file is opened afresh, because a page reopened from the Home Screen can play without a sound
  function resume() { if (!P) return; spent(); if (cur.error || (!P.going && (P.taken || !P.since))) { afresh(); return; } want = true; calm(); claim('playback'); Object.assign(P, ear(true)); on.quiet?.(''); if (Date.now() - (P.off || P.cut || Infinity) > 60000) reload(); else cur.play()?.catch?.(() => {}); P.off = P.cut = 0; take(); state(); on.pause(false); }
  // Back: first to the verse that was chosen, then to the start of the chapter, then to the chapter before
  function step(d) { if (!P) return; const c = P.aim ? P.aim.t : clk(); if (d < 0 && P.from && c > P.from + 6) { hush1(true); seek(P.from); return; } if (d < 0 && c > 6) { seek(0); return; } const n = d > 0 ? following(P.ci) : App.nextCh(P.ci, d); if (n >= 0) begin(n); }
  const close = done => { if (done !== true) keep(true); want = false; calm(); clearTimeout(look); P = null; next = ''; fill(false); hush1(false); claim('auto'); on.quiet?.(''); for (const el of [cur, nxt]) try { el.pause(); el.loop = false; el.removeAttribute('src'); el.load(); } catch (e) {} try { if (navigator.mediaSession) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } } catch (e) {} };

  // checked as the sound plays, because an iPhone with its screen off stops ordinary timers
  function dozing() {
    if (!sleep?.until) return false; const left = (sleep.until - Date.now()) / 1000;
    if (left <= 0) { rest(); return true; } try { cur.volume = left < 20 ? Math.max(0.05, left / 20) : 1; } catch (e) {} return false;
  }
  const spent = () => { if (sleep?.until && sleep.until <= Date.now()) sleep = null; };      // it ran out while the reading stood still: whoever presses play wants to hear it
  function rest() { sleep = null; pause(); try { cur.volume = 1; } catch (e) {} on.slept(); }

  // ---------- a dropped or stuck signal: the same spot is tried again, until it works ----------
  function reload() { P.t = P.aim ? P.aim.t : Math.max(P.prev || 0, P.t || 0); P.prev = 0; P.skew = 0; P.own = false; P.aim = null; held = Date.now(); if (P.t && !document.hidden) hush1(true); run(cur, src()); cur.play()?.catch?.(() => {}); }
  function again(soon) {
    if (!P || !want || retry) return; tries++; fill(true); keep(true, Math.max(P.prev || 0, P.t || 0)); if (tries === 3) on.fail('wait'); const mine = P;
    retry = setTimeout(() => {
      retry = 0; if (P !== mine || !want) return;
      if (tries > 7 && navigator.onLine !== false && !halts()) {     // this one file won't open: the next one is fetched, and once it is here it takes over
        const n = following(P.ci), key = P.k + n; if (next === key && nxt.readyState >= 3) { turn(true); return; }
        if (open && next !== key && Date.now() >= nextBad) { next = key; nxt.pause(); nxt.preload = 'auto'; run(nxt, file(n, P.k)); nxt.load(); }
      }
      reload();
    }, soon ? 0 : Math.min(1500 * tries, tries > 40 ? 60000 : 15000));
  }
  // nothing has moved for a while, though it should be playing
  setInterval(() => { if (P && want && !retry && P.going && Date.now() - held > 12000 + Math.min(tries, 8) * 6000) { held = Date.now(); again(true); } }, 4000);
  // A phone can take a file for longer than it is, and then stands still where the sound is over. So when the last seconds are here
  // and nothing moves, they are opened again once, to lose no word, and if it stands still at the same spot, the chapter is over.
  let spot = -1, stood = 0;
  setInterval(() => {
    if (P && !cur.paused && cur.readyState > 2 && over()) { turn(); return; }          // looked at here too, for when the phone is slow to tell
    const c = cur.currentTime; if (!P || !want || retry || !P.going || P.aim || halts() || cur.paused || cur.readyState < 3 || c < 3 || !(cur.duration - c < 8)) { spot = -1; return; }
    if (Math.abs(c - spot) > 0.05) { spot = c; stood = Date.now(); return; } if (Date.now() - stood < 4000) return;
    spot = -1; if (P.end && Math.abs(P.end - c) < 1.5) turn(); else { P.end = c; again(true); }
  }, 1000);
  // A chapter that repeats has jumped back by itself: that is its end, however late a phone with its screen off tells of it.
  const over = () => P && want && P.going && cur.loop && P.prev > 3 && !P.own && (cur.currentTime < 1.5 || clk() < P.prev - 3);

  function wire(el) {
    for (const n of ['play', 'playing']) el.addEventListener(n, () => stray(el));
    const at = (n, f) => el.addEventListener(n, () => { if (el === cur && P) f(); });
    at('loadedmetadata', () => { if (P.aim) { P.aim.at = Date.now(); el.currentTime = P.aim.t + P.skew; landed(); } else if (P.t) jump(Math.min(P.t, Math.max(0, (el.duration || 1e9) - 1))); clock(); });
    at('playing', () => { if (want) tell(); P.going = true; tries = 0; calm(); if (landed()) fill(false); card(); clock(); });
    for (const n of ['canplay', 'loadeddata']) at(n, landed);
    at('play', () => { if (!want && !el.paused) { spent(); want = true; P.taken = false; P.off = P.cut = 0; take(); state(); on.pause(false); } });                                        // the phone goes on by itself, after a call or by a button of its own
    at('pause', () => { if (want && !el.ended && !el.error && !retry) { want = false; P.cut = Date.now(); keep(true); state(); on.pause(true); if (P.since && !P.heard) { P.taken = true; on.quiet?.('taken'); } } });       // a call, an alarm, or headphones pulled out
    at('seeked', () => { if (P.aim) landed(); else { P.own = false; if (!P.verse) hush1(false); } });
    at('waiting', () => { if (want) fill(true); });
    at('seeking', () => { if (over()) turn(); });
    at('timeupdate', () => {
      // floor: a jump may land a hair before its verse, which must not light the one before it
      if (!el.readyState) return;                                  // a file that broke or is being opened again says 0:00
      if (leave && el.currentTime > 0.3) leave.off(); stray(nxt); hear(el.currentTime); if (!landed()) { held = Date.now(); return; }
      if (over()) { turn(); return; } const c = clk(); if (c !== P.prev) held = Date.now(); P.prev = c; if (dozing()) return;
      el.loop = !halts(); keep(); prepare(); if (P.st) { const v = lineAt(P.st, c < P.floor && c > P.floor - 1.5 ? P.floor : c); if (v && v !== P.last) { P.last = v; on.verse(CH[P.ci].s + v - 1); } }
    });
    at('ended', () => {
      if (!halts()) { turn(); return; }
      const was = P.ci, nap = sleep; P.ci = following(was); on.done(was); keep(true, 0); close(true); if (nap?.at === 'chapter' || nap?.at === 'book') { sleep = null; on.slept(); } on.stop();   // carry on from the next chapter
    });
    at('error', () => { if (!el.getAttribute('src')) return; if (P.going) again(); else { want = false; P.since = 0; state(); on.pause(true); on.quiet?.('none'); } });
    el.addEventListener('error', () => { if (el === nxt && next) { next = ''; nextBad = Date.now() + 15000; } });
  }
  wire(cur); wire(nxt);
  addEventListener('pagehide', () => keep(true)); addEventListener('online', () => { if (P && want && retry) { calm(); reload(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(true); else if (P && want && P.going && (cur.paused || retry)) { calm(); reload(); } });

  return {
    READERS, SLEEP, reader, place, step, seek, pause, resume, afresh, close, file, away, startsOf,
    get on() { return !!P; }, get now() { return P; }, get el() { return cur; }, get sleep() { return sleep?.at || ''; }, timed: k => timed.includes(k),
    start(i, { rate = 1, t = 0, k = reader() } = {}) {
      const ci = chOf[i], v = i - CH[ci].s + 1; P = { k, rate }; tries = 0; claim('playback'); take(); if (sleep?.until) sleep.until = Date.now() + sleep.at * 60000; try { cur.volume = 1; } catch (e) {}
      if (v > 1 && !t && !timed.includes(k) && !told) { told = true; toast(`${READERS[k].n} starts ${chRef(ci)} from verse 1 for now. Starting on a verse comes next.`, 5000); }
      begin(ci, t, v > 1 ? v : 0); unlock();
    },
    // a verse tapped while its chapter is playing: jumps there when its moment is known
    to(i) {
      if (!P || chOf[i] !== P.ci) return false; const v = i - CH[P.ci].s + 1; if (!P.st) { P.verse = P.asked = v; return true; }        // its times have yet to load, and it goes there once they have
      const k = sure(P.st, v); P.asked = v; if (!P.st.some(t => t != null)) { note(1); return false; } P.from = k === 1 ? 0 : P.st[k]; note(k); if (cur.readyState) { hush1(true); seek(k === 1 ? 0 : P.st[k]); } else { P.t = k === 1 ? 0 : P.st[k]; P.prev = 0; keep(true, P.t); } return true;
    },
    // the times of a book are fetched when one of its verses is chosen, so Listen can start on the verse at once
    near(i) { const k = reader(); if (timed.includes(k)) startsOf(chOf[i], k); },
    rate(r) { if (P) P.rate = r; cur.playbackRate = nxt.playbackRate = r; clock(); },
    nap(at) { try { cur.volume = 1; } catch (e) {} sleep = !at ? null : /^\d+$/.test(at) ? { at, until: Date.now() + at * 60000 } : { at }; }
  };
}
