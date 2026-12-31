// How one of the ten sounds plays: a small file of short presses, and a little wind. A press answers the finger going down, and
// its other half answers the finger letting go. No press is played twice in a row, and each differs a little in height, loudness
// and brightness, so hours of use never turn into a machine. What is said here comes from sound.js.
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, dB = x => Math.pow(10, x / 20);
// A sound marked `plain` is calmer still: one tap for each thing done, and nothing after it but the light taps on the cross references.
// a decoder may put a moment of silence before what's in the file: a short mark, a twentieth of a second in, shows how much
function lead(buf) {
  const d = buf.getChannelData(0), n = Math.min(d.length, Math.floor(buf.sampleRate * 0.19)); let at = 0, top = 0;
  for (let i = 0; i < n; i++) { const a = Math.abs(d[i]); if (a > top) { top = a; at = i; } }
  return top < 0.2 ? 0 : at / buf.sampleRate - 0.05;
}
const LOOP = [0.45, 11];                                      // the wind repeats: where it starts in its file, and for how long
// t: one of tones.js. calm: only the press itself, a breath of air, and very little else. notes: a piano, one note at a time
export function makeTaps(ctx, out, t, buf, air, { rand = Math.random } = {}) {
  const C = t.clips, zero = lead(buf), gust = air ? lead(air) : 0, calm = !!t.calm, plain = !!t.plain, notes = !!t.notes, last = {}, live = new Set(), lanes = [];
  let runs = 0, ranAt = -99, used = 0, usedAt = 0, downAt = -9, walk = 0, passed = 0, ringing = [], tapped = -9;
  const role = r => C[r] ? r : { mod: 'press', nup: 'up', bup: 'up', eup: 'up', enter: 'next', back: 'next', up: 'tap', land: 'enter' }[r];
  const r = (a, b) => a + (b - a) * rand();
  for (let i = 0; i < 7; i++) { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = (i - 3) / 3 * 0.55; p.connect(out); lanes.push(p); }      // seven places from left to right
  const lane = x => lanes[clamp(Math.round((x || 0) * 3) + 3, 0, 6)];
  // the longer someone goes on without a rest, the more the small extras step back (6 dB at most, over some ten minutes)
  function wear(n = 1) { const now = ctx.currentTime; used = Math.max(0, used * Math.exp(-(now - usedAt) / 240) + n); usedAt = now; return -6 * Math.min(1, used / 160); }
  function pick(k, i) { const n = C[k].length; if (i === undefined) { i = n > 1 ? Math.floor(rand() * (n - 1)) : 0; if (n > 1 && i >= (last[k] ?? n)) i++; } last[k] = i; return C[k][i]; }
  function hit(name, { at = 0, g = 0, x = 0, back = 0, i, dull = 0 } = {}) {
    let k = name; while (k && !C[k]) k = role(k) === k ? null : role(k); if (!k) return null;
    const [a, d] = pick(k, i), now = ctx.currentTime + Math.max(0, at), s = ctx.createBufferSource(), v = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = buf; s.playbackRate.value = notes ? 1 : Math.pow(2, r(-0.3, 0.3) / 12); v.gain.value = dB(g + r(-1.1, 0.7) - 3.5 * back);
    f.type = 'lowpass'; f.Q.value = 0.2; f.frequency.value = clamp(13000 * Math.pow(0.3, back + dull) * r(0.85, 1.15), 500, 16000);
    s.connect(f); f.connect(v); v.connect(lane(x)); s.start(now, Math.max(0, zero + a), d); const me = { s, v, now }; live.add(me);
    s.onended = () => { live.delete(me); try { s.disconnect(); f.disconnect(); v.disconnect(); } catch (e) {} }; return me;
  }
  // ---------- the wind: a real gust, evened out, so that the hand makes the gusts ----------
  function breeze() {
    const v = ctx.createGain(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, src = [];
    hp.type = 'highpass'; hp.frequency.value = 260; hp.Q.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 0.5; v.gain.value = 0;
    const m = ctx.createChannelMerger(2); for (let c = 0; c < 2; c++) { const s = ctx.createBufferSource(); s.buffer = air; s.loop = true; s.loopStart = gust + LOOP[0]; s.loopEnd = s.loopStart + LOOP[1]; s.connect(m, 0, c); s.start(ctx.currentTime, s.loopStart + r(0, LOOP[1] - 0.1)); src.push(s); }
    m.connect(hp); hp.connect(lp); lp.connect(v); if (p) { v.connect(p); p.connect(out); } else v.connect(out);
    return { v, lp, p, end(when) { for (const s of src) try { s.stop(when); } catch (e) {} src[0].onended = () => { for (const n of [m, hp, lp, v, p]) try { n?.disconnect(); } catch (e) {} }; } };
  }
  const held = {};
  function blow(name, speed, level, cut, pan) {
    let h = held[name]; const now = ctx.currentTime;
    if (!(speed > 0)) { if (h) { held[name] = null; h.v.gain.cancelScheduledValues(now); h.v.gain.setTargetAtTime(0, now, 0.32); h.lp.frequency.setTargetAtTime(350, now, 0.4); h.end(now + 2.2); } return; }
    if (!air) return; if (!h) h = held[name] = breeze();
    h.v.gain.setTargetAtTime(dB(level - (plain ? 8 : calm ? 4 : 0)), now, 0.14); h.lp.frequency.setTargetAtTime(plain ? cut * 0.75 : cut, now, 0.16); h.p?.pan.setTargetAtTime(clamp(pan, -0.5, 0.5), now, 0.25);
  }
  // one swish: rises, brightens, passes and falls away. from0: how far into it to begin, for an opening that is joined late
  function swish({ at = 0, dur = 1, peak = 0.35, level = -10, from = 400, to = 1800, x0 = 0, x1 = 0 } = {}) {
    if (!air) return; const h = breeze(), t0 = ctx.currentTime + at, g = h.v.gain, f = h.lp.frequency, L = dB(level - (plain ? 8 : calm ? 4 : 0)), up = dur * peak;
    g.setValueAtTime(0.0001, t0); g.linearRampToValueAtTime(L * 0.35, t0 + up * 0.5); g.linearRampToValueAtTime(L, t0 + up); g.setTargetAtTime(0, t0 + up, (dur - up) / 3.2);
    f.setValueAtTime(from, t0); f.exponentialRampToValueAtTime(to, t0 + up); f.setTargetAtTime(from * 0.8, t0 + up, (dur - up) / 2.5);
    if (h.p) { h.p.pan.setValueAtTime(clamp(x0, -0.6, 0.6), t0); h.p.pan.linearRampToValueAtTime(clamp(x1, -0.6, 0.6), t0 + dur); } h.end(t0 + dur * 1.7); const me = { s: { stop: w => h.end(w) }, v: h.v, now: t0 }; live.add(me); setTimeout(() => live.delete(me), (at + dur * 1.8) * 1000);
  }
  const later = all => { for (const h of [...live]) if (h.now > ctx.currentTime + 0.01 && (all || !h.opening)) { try { h.v.gain.cancelScheduledValues(0); h.v.gain.value = 0; h.s.stop(0); } catch (e) {} live.delete(h); } };      // what has not sounded yet, and now shouldn't. The opening plays to its end, whatever is touched meanwhile
  const w = p => ({ x: p?.x || 0, back: clamp(-(p?.z ?? 1), 0, 1) });
  // tapping fast: each one a little softer, down to 4 dB, and back again after a pause
  function quick(count = true) { const now = ctx.currentTime, d = now - ranAt; if (!count) return -0.5 * (d < 0.9 ? runs : Math.max(0, runs - d * 2)); ranAt = now; runs = d < 0.9 ? Math.min(8, runs + 1) : Math.max(0, runs - d * 2); return -0.5 * runs; }
  // the wave: a short breath of air that spreads from the verse as the ring of light does
  const wave = (p, g = 0) => { if (!notes && !plain) swish({ at: 0.03, dur: 0.8, peak: 0.25, level: -17.5 + g, from: 550, to: 2500, x0: (p?.x || 0) * 0.6, x1: (p?.x || 0) * -0.25 }); };
  // did a finger just come down? then only the key coming back up is still to be heard
  const fresh = () => { const f = ctx.currentTime - downAt < 0.6; downAt = -9; return f; };
  // plain: the finger's own tap was heard a moment ago, so what it set off stays silent
  const heard = () => ctx.currentTime - tapped < 0.6;
  // the piano: a new note lets go of the ones before it, as a hand would
  const note = (k, i, o) => { const now = ctx.currentTime; for (const h of ringing) try { h.v.gain.setTargetAtTime(0, now, 0.12); h.s.stop(now + 0.9); } catch (e) {} ringing = [hit(k, { ...o, i })].filter(Boolean); };
  // ---------- the moments ----------
  // Which key for what: a plain key is a verse, the space bar is next, delete is back, return is whatever opens, lands or begins a new book
  return {
    // The verses wrap around the globe and settle. The keys come in as the books arrive, growing a little, and one full press closes it.
    // past: how much of it had gone by before there could be sound
    open(e) {
      later(true); const end = e.dur, past = e.past || 0, was0 = new Set(live); let was = -9, group = -1, n = 0;
      if (!notes) swish({ at: 0, dur: end - past + 0.5, peak: 0.8, level: -14, from: 450, to: 2200, x0: -0.35, x1: 0.3 });
      if (plain) for (let j = 0; j < 27; j++) { const k = j / 26, t = 0.35 + 4.55 * k; if (t >= past) hit('tick', { at: t - past + r(0, 0.012), g: 0.5 + 4.5 * k, ...w((e.books.find(b => b.t >= t) || e.books[e.books.length - 1])?.pos) }); }      // an even roll, a little fuller as the sphere fills
      else for (const b of e.books) {
        const k = b.t / end, turn = b.group !== group; if (b.t < past) { group = b.group; continue; }
        if (notes) { if (turn) hit('tick', { at: b.t - past, g: -1 + 3 * k, i: n++ % 4, ...w(b.pos) }); }
        else if (b.t - was >= 0.09) { was = b.t; hit(turn ? 'mod' : 'press', { at: b.t - past, g: -6 + 3.5 * k + (turn ? 1.5 : 0), ...w(b.pos) }); }
        group = b.group;
      }
      hit('land', { at: end - past }); for (const h of live) if (!was0.has(h)) h.opening = true;
    },
    touch(e) { if (plain) return; downAt = ctx.currentTime; hit('press', { ...w(e.pos), g: quick(false) }); },
    // plain only: a tap on the sphere is heard as the finger lifts, together with what it does, so turning the sphere starts in silence
    lift(e) { if (!plain) return; tapped = ctx.currentTime; hit('tap', { ...w(e.pos), g: quick() }); },
    press(e) { downAt = tapped = ctx.currentTime; hit('mod', { x: e.x, g: -2 }); },
    verse(e) {
      if (plain) { later(); wear(2); if (!heard()) hit('tap', { ...w(e.pos), g: quick() }); return; }
      later(); const q = quick(), p = w(e.pos); wear(2); const f = fresh();
      if (notes) { walk = 0; note('tap', clamp(Math.floor((e.along || 0) * 6), 0, 5), { ...p, g: q }); return; }
      hit(f ? 'up' : 'tap', { ...p, g: q }); wave(e.pos, q + wear(0));
      if (!calm && runs < 2) for (let k = 0; k < 2; k++) hit('tick', { at: 0.11 + 0.08 * k, g: wear(0) - 12 - 3.5 * k, x: (p.x || 0) + (k % 2 ? -0.35 : 0.35), back: 0.25 * k, dull: 0.1 });
    },
    step(e) {
      if (plain) { later(); wear(1); if (!heard()) hit(e.bookChange ? 'enter' : e.dir > 0 ? 'next' : 'back', { ...w(e.pos), g: quick() }); return; }
      later(); wear(1); const q = quick(), p = w(e.pos), f = fresh(), k = e.bookChange ? ['enter', 'eup'] : e.dir > 0 ? ['next', 'nup'] : ['back', 'bup'];
      if (notes) { walk = e.bookChange ? 0 : (walk + e.dir + 8) % 8; note('next', walk, { ...p, g: q }); return; }
      if (e.bookChange && f) hit('enter', { ...p, g: q - 3 }); else hit(k[f ? 1 : 0], { ...p, g: q }); if (runs < 1.5) wave(e.pos, -4 + wear(0));
    },
    // the lines that land on their verses: the nearest few, each a very light key
    links(e) { if (notes) return; const n = Math.min(calm ? 3 : 5, e.to.length), by = [...e.to].sort((a, b) => a.far - b.far), g0 = (calm ? -9 : -7) + wear(1); for (let k = 0; k < n; k++) { const l = by[Math.floor(k * by.length / n)]; hit('tick', { at: 0.12 + e.grow * (0.25 + 0.75 * (k + r(0, 0.7)) / n), g: g0 - k, ...w(l.pos), dull: 0.15 }); } },
    ride(e) { later(); if (!(plain ? heard() : fresh()) && !notes) hit('press', { ...w(e.from), g: -4 }); if (!notes) swish({ dur: e.dur, peak: 0.6, level: -11.5, from: 500, to: 2800, x0: (e.from?.x || 0) * 0.6, x1: (e.to?.x || 0) * 0.6 }); },
    // the sphere opens into planets, or gathers again
    split(e) {
      if (plain) { later(); if (!heard()) hit('enter', { g: -2 }); swish({ dur: e.dur * 0.9, peak: e.to ? 0.3 : 0.66, level: -12.5, from: 500, to: 2000 }); hit('enter', { at: e.dur * 0.86, g: -5 }); return; }
      later(); const f = fresh(); if (!notes) swish({ dur: e.dur * 0.9, peak: e.to ? 0.3 : 0.66, level: -12.5, from: 500, to: 2400 });
      if (notes) { note('next', e.to ? 4 : 0, { g: -2 }); return; }
      const n = calm ? 4 : 8; if (e.to) hit(f ? 'eup' : 'enter', { g: -2 });
      for (let k = 0; k < n; k++) hit('tick', { at: 0.16 + e.dur * 0.6 * Math.pow((k + 0.5) / n, e.to ? 0.85 : 0.75), g: -6 + (e.to ? 0 : 2 * k / n), x: ((k * 5 % 7) / 3 - 1) * (e.to ? 0.9 : 0.9 * (1 - k / n)) });
      if (!e.to) hit('land', { at: e.dur * 0.86, g: -4 });
    },
    panel(e) { if (plain) { if (!heard()) hit(e.open ? 'enter' : 'back', { g: -3 }); return; } const f = fresh(); if (notes) { if (!f) hit('press', { g: 0 }); return; } hit(e.open ? (f ? 'eup' : 'enter') : (f ? 'bup' : 'back'), { g: -3 }); swish({ dur: 0.4, peak: 0.35, level: -19, from: 600, to: 2200, x0: e.open ? 0.3 : 0, x1: e.open ? 0 : 0.3 }); },
    // turning and zooming: the wind follows the hand, and a book that goes by gives the lightest key there is
    spin(e) { const s = clamp(e.speed, 0, 1); if (notes) return; blow('spin', s, -24 + 12 * Math.sqrt(s), 600 + 2600 * Math.pow(s, 0.8), 0.32 * e.dir * Math.sqrt(s)); },
    zoom(e) { const s = Math.abs(e.speed); if (notes) return; blow('zoom', s, -25 + 10 * Math.sqrt(s), 700 + 800 * s + 1300 * e.depth, 0); },
    pass(e) { const now = ctx.currentTime; if (notes || now - passed < (plain ? 0.45 : calm ? 0.2 : 0.1)) return; passed = now; hit('tick', { g: (plain ? -11 : calm ? -7 : -5) - 3 * e.speed + wear(0.3), x: (e.pos?.x || 0) + 0.2 * e.dir, dull: 0.1 }); },
    stop() { for (const h of [...live]) { try { h.v.gain.cancelScheduledValues(0); h.v.gain.setValueAtTime(h.v.gain.value, ctx.currentTime); h.v.gain.setTargetAtTime(0, ctx.currentTime, 0.05); h.s.stop(ctx.currentTime + 0.28); } catch (e) {} } live.clear(); ringing = []; blow('spin', 0); blow('zoom', 0); }
  };
}
