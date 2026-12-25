// The three human readers of the Berean Standard Bible: Bob Souer, Barry Hays and Jordan Gilbert. Their recordings are given to
// the public domain by the Berean Bible, one file for each chapter, and play from the publisher's own site.
// A recording starts on a verse only where that verse's moment has been measured and checked (voices/<reader>/bNN.json).
// Until then it opens the chapter from verse 1 and says so. No verse is ever lit by a guess.

const AT = 'https://openbible.com/audio/';
const AB = 'Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti 2Ti Tts Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev'.split(' ');
export const READERS = { souer: { n: 'Bob Souer', end: '' }, hays: { n: 'Barry Hays', end: '_H' }, gilbert: { n: 'Jordan Gilbert', end: '_G' } };
const TIMED = [];                                   // the readers whose verse times are ready
const PLACE = 'bsb-listen';
const SLEEP = [['', 'Off'], ['15', '15 minutes'], ['30', '30 minutes'], ['45', '45 minutes'], ['60', '1 hour'], ['120', '2 hours'], ['chapter', 'End of this chapter'], ['book', 'End of this book']];

// aud: one audio element, kept for good, because an iPhone lets a page go on playing only through the element that was tapped
export function initVoices(App, { S, aud, on, load = App.load, timed = TIMED }) {
  const { CH, BOOKS, chOf, chRef, toast } = App;
  let P = null, tries = 0, sleep = null, told = false; const times = new Map();
  const file = (ci, k) => `${AT}${k}/BSB_${String(CH[ci].b + 1).padStart(2, '0')}_${AB[CH[ci].b]}_${String(CH[ci].c).padStart(3, '0')}${READERS[k].end}.mp3`;
  const reader = () => READERS[S.prefs.reader] ? S.prefs.reader : S.prefs.reader === 'device' ? '' : 'souer';

  // where each verse of a chapter begins, in seconds: [null, 4.2, 9.8, …] by verse number, or null when they aren't ready
  async function startsOf(ci, k) {
    if (!timed.includes(k)) return null; const b = CH[ci].b, key = k + b;
    if (!times.has(key)) times.set(key, load(`voices/${k}/b${String(b).padStart(2, '0')}.json`).catch(() => { times.delete(key); return null; }));
    const t = (await times.get(key))?.[CH[ci].c]; return Array.isArray(t) && t.length === CH[ci].n + 1 ? t : null;
  }
  const lineAt = (st, t) => { let v = 0; for (let k = 1; k < st.length; k++) if (st[k] != null && st[k] <= t + 0.05) v = k; return v; };

  const place = () => { try { const p = JSON.parse(localStorage.getItem(PLACE) || 'null'); return p && Number.isInteger(p.ci) && CH[p.ci] && p.t >= 0 && READERS[p.k] ? p : null; } catch (e) { return null; } };
  let kept = 0; const keep = (now, t = aud.currentTime) => { if (!P || (!now && Date.now() - kept < 5000)) return; kept = Date.now(); try { localStorage.setItem(PLACE, JSON.stringify({ k: P.k, ci: P.ci, t: Math.round(t * 10) / 10, at: kept })); } catch (e) {} };

  function card() {
    const m = navigator.mediaSession; if (!m || !P) return;
    try {
      m.metadata = new MediaMetadata({ title: chRef(P.ci), artist: READERS[P.k].n, album: 'Berean Standard Bible', artwork: [{ src: new URL('icons/icon-512.png', location.href.split(/[?#]/)[0]).href, sizes: '512x512', type: 'image/png' }] });
      const act = (n, f) => { try { m.setActionHandler(n, f); } catch (e) {} };
      act('play', () => resume()); act('pause', () => pause()); act('previoustrack', () => step(-1)); act('nexttrack', () => step(1)); act('seekto', d => { if (d.seekTime != null) seek(d.seekTime); }); act('stop', () => on.stop());
    } catch (e) {}
  }
  const clock = () => { try { if (isFinite(aud.duration)) navigator.mediaSession?.setPositionState?.({ duration: aud.duration, position: Math.min(aud.currentTime, aud.duration), playbackRate: aud.playbackRate }); } catch (e) {} };

  // the file is set and started at once, inside the tap or as the last chapter ends; everything else can wait
  function begin(ci, t, verse) {
    const was = P?.ci; P = { ...P, ci, t: t || 0, verse: verse || 0, st: null, last: -1, going: was != null }; aud.src = file(ci, P.k); aud.playbackRate = P.rate; const mine = P;
    const p = aud.play(); if (p) p.catch(e => { if (P === mine && e?.name === 'NotAllowedError') on.fail('tap'); });
    on.chapter(ci, was); card(); keep(true, mine.t);
    startsOf(ci, P.k).then(st => { if (P !== mine) return; P.st = st; if (st && P.verse) go(P.verse); });
  }
  const ready = f => { if (aud.readyState >= 1) f(); else aud.addEventListener('loadedmetadata', f, { once: true }); };
  function go(v) { const st = P?.st; let k = v; while (k > 1 && st?.[k] == null) k--; const t = k > 1 ? st[k] : 0, mine = P; if (t) ready(() => { if (P === mine) aud.currentTime = t; }); }
  function seek(t) { if (P) { aud.currentTime = Math.max(0, Math.min(t, (aud.duration || 1e9) - 0.2)); clock(); keep(true); } }
  const pause = () => { aud.pause(); keep(true); on.pause(true); }, resume = () => { aud.play()?.catch?.(() => {}); on.pause(false); };
  function step(d) { if (!P) return; if (d < 0 && aud.currentTime > 6) { seek(0); return; } const n = App.nextCh(P.ci, d); if (n >= 0) begin(n); }
  const close = done => { if (done !== true) keep(true); P = null; try { aud.pause(); aud.removeAttribute('src'); aud.load(); } catch (e) {} try { if (navigator.mediaSession) navigator.mediaSession.metadata = null; } catch (e) {} };

  // checked as the sound plays, because an iPhone with its screen off stops ordinary timers
  function dozing() {
    if (!sleep?.until) return false; const left = (sleep.until - Date.now()) / 1000;
    if (left <= 0) { rest(); return true; } try { aud.volume = left < 20 ? Math.max(0.05, left / 20) : 1; } catch (e) {} return false;
  }
  function rest() { sleep = null; pause(); try { aud.volume = 1; } catch (e) {} on.slept(); }

  aud.addEventListener('loadedmetadata', () => { if (P?.t) aud.currentTime = Math.min(P.t, Math.max(0, aud.duration - 1)); clock(); });
  aud.addEventListener('playing', () => { if (P) { P.going = true; tries = 0; clock(); } });
  aud.addEventListener('timeupdate', () => { if (!P || dozing()) return; keep(); if (P.st) { const v = lineAt(P.st, aud.currentTime); if (v && v !== P.last) { P.last = v; on.verse(CH[P.ci].s + v - 1); } } });
  aud.addEventListener('ended', () => {
    if (!P) return; const was = P.ci, n = App.nextCh(was, 1), more = n >= 0 && S.prefs.cont !== false;
    const nap = sleep && (sleep.at === 'chapter' || (sleep.at === 'book' && (n < 0 || CH[n].b !== CH[was].b)));
    if (more && !nap) begin(n); on.done(was);
    if (!nap && more) return; if (n >= 0) P.ci = n; keep(true, 0); close(true); if (nap) { sleep = null; on.slept(); } on.stop();   // carry on from the next chapter
  });
  // a dropped signal: the same spot is tried again a few times before giving up
  aud.addEventListener('error', () => {
    if (!P || !aud.getAttribute('src')) return; const at = Math.max(aud.currentTime || 0, P.t), mine = P;
    if (P.going && tries < 8) { tries++; setTimeout(() => { if (P === mine) { P.t = at; aud.src = file(P.ci, P.k); aud.playbackRate = P.rate; aud.play()?.catch?.(() => {}); } }, Math.min(1500 * tries, 10000)); }
    else on.fail(P.going ? 'lost' : 'none');
  });
  addEventListener('pagehide', () => keep(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(true); });

  return {
    READERS, SLEEP, reader, place, step, seek, pause, resume, close, file, startsOf,
    get on() { return !!P; }, get now() { return P; }, get sleep() { return sleep?.at || ''; }, timed: k => timed.includes(k),
    start(i, { rate = 1, t = 0, k = reader() } = {}) {
      const ci = chOf[i], v = i - CH[ci].s + 1; P = { k, rate }; tries = 0; if (sleep?.until) sleep.until = Date.now() + sleep.at * 60000; try { aud.volume = 1; } catch (e) {}
      if (v > 1 && !t && !timed.includes(k) && !told) { told = true; toast(`${READERS[k].n} starts ${chRef(ci)} from verse 1 for now. Starting on a verse comes next.`, 5000); }
      begin(ci, t, v > 1 ? v : 0);
    },
    // a verse tapped while its chapter is playing: jumps there when its moment is known
    to(i) { if (!P?.st || chOf[i] !== P.ci) return false; const v = i - CH[P.ci].s + 1; if (P.st[v] == null) return false; seek(v === 1 ? 0 : P.st[v]); return true; },
    rate(r) { if (P) P.rate = r; aud.playbackRate = r; clock(); },
    nap(at) { try { aud.volume = 1; } catch (e) {} sleep = !at ? null : /^\d+$/.test(at) ? { at, until: Date.now() + at * 60000 } : { at }; }
  };
}
