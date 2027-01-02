// The reading page: a chapter set like a printed Bible, with the study tools one tap away.
// Every word of a verse comes from bsb.json. The layout files only say where a paragraph, a line of poetry, a heading or a footnote goes.

export const letter = k => (k >= 26 ? String.fromCharCode(96 + Math.floor(k / 26)) : '') + String.fromCharCode(97 + k % 26);
const HEADS = { ms: 'h2', s1: 'h3', s2: 'h4', qa: 'h4', dd: 'p', r: 'p' };

const CODES = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');

// a footnote's words; [i] is quoted wording, [ref] a passage to open, [v] a verse number
export function noteHtml(parts, esc, books) {
  const to = p => p[2] && books ? p[2].replace(/^\w{3}/, c => books[CODES.indexOf(c)]) : p[1];
  let out = '', prev = '';
  for (const p of parts) {
    const s = typeof p === 'string' ? p : p[1];
    if (/[\p{L}\p{N}.,;:!?”’)]$/u.test(prev) && /^[\p{L}\p{N}“‘(]/u.test(s)) out += ' ';
    out += typeof p === 'string' ? esc(p) : p[0] === 'i' ? `<i>${esc(s)}</i>` : p[0] === 'v' ? `<sup>${esc(s)}</sup>` : `<button class="pr" data-ref="${esc(to(p))}">${esc(s)}</button>`;
    prev = s;
  }
  return out;
}

// What the short labels in Berean's footnotes stand for, in the names Berean's own list of sources gives them. HF is explained
// in the front of their Majority Standard Bible. PT is explained in neither, so its line says only what can be seen there.
const GNT = 'Greek New Testament';
export const LABELS = {
  LXX: 'the Septuagint, the Greek Old Testament', MT: 'the Hebrew Masoretic Text', DSS: 'the Dead Sea Scrolls', SP: 'the Samaritan Pentateuch',
  SBL: `Society of Biblical Literature, ${GNT}`, NA: `Nestle Aland, ${GNT}`, NE: `Eberhard Nestle, ${GNT}`, WH: `Westcott and Hort, ${GNT}`,
  ECM: `Editio Critica Maior, ${GNT}`, BYZ: `Byzantine Textform, ${GNT}`, TR: 'Textus Receptus, by Scrivener and by Stephanus',
  HF: `Hodges and Farstad, ${GNT} according to the Majority Text`,
  PT: 'not explained by Berean. Their Majority Standard Bible has GOC in the same notes, for the Greek Orthodox Church’s New Testament'
};
const labelsIn = parts => { const t = parts.filter(p => typeof p === 'string').join(' '); return Object.keys(LABELS).filter(k => new RegExp(`\\b${k}\\b`).test(t)); };
// a line for each label these footnotes use, or nothing
export function labelHtml(notes) {
  const used = new Set(notes.flatMap(labelsIn)); if (!used.size) return '';
  return `<dl class="abbr">${Object.keys(LABELS).filter(k => used.has(k)).map(k => `<div><dt>${k}</dt><dd>${LABELS[k]}</dd></div>`).join('')}</dl>`;
}

// One chapter as HTML. C: { s: first verse's index, n: verses, c: chapter }, L: its layout or null, T: every verse
export function chapterHtml({ C, L, T, book, books, title, esc, hasNote = () => false, notes = true }) {
  const head = `<h1 class="ct" id="rHead" tabindex="-1"><span class="nm">${esc(book)}</span> <span class="num">${C.c}</span></h1>`;
  const num = v => `<button class="n" data-n="${C.s + v - 1}" aria-label="Verse ${v}">${v}</button>`;
  const mine = v => hasNote(C.s + v - 1) ? `<button class="mn" data-mn="${C.s + v - 1}" aria-label="Your note on verse ${v}">✎</button>` : '';
  const gone = v => `<span class="v om" data-i="${C.s + v - 1}">${num(v)}<small>Not in the BSB, which follows the earliest manuscripts.</small></span>`;
  if (!L) {                                                       // no layout yet: one verse to a line, every word still there
    let h = head + (title ? `<p class="ti">${esc(title)}</p>` : '');
    for (let v = 1; v <= C.n; v++) h += T[C.s + v - 1] ? `<p class="line"><span class="v" data-i="${C.s + v - 1}">${num(v)}${esc(T[C.s + v - 1])}${mine(v)}</span></p>` : `<p class="line">${gone(v)}</p>`;
    return h;
  }
  const mark = k => `<button class="fn" data-fn="${k}" aria-label="Footnote ${letter(k)}">${letter(k)}</button>`;
  const at = new Map(); L.f.forEach(([v, pos], k) => { (at.get(v) || at.set(v, []).get(v)).push([pos, k]); });
  const nb = h => `<span class="nb">${h}</span>`;                  // a verse number stays with its first word, a footnote mark with its last
  const seg = (s, lead, trail) => {
    let a = 0, z = s.length, head = '', tail = '';
    if (lead) { const m = s.search(/[\s—-]/); if (m < 0) return nb(lead + esc(s) + trail); a = /\s/.test(s[m]) ? m : m + 1; head = nb(lead + esc(s.slice(0, a))); }
    if (trail) { z = Math.max(a, s.search(/[^\s—-]*[\s—-]?$/)); tail = nb(esc(s.slice(z)) + trail); }
    return head + esc(s.slice(a, z)) + tail;
  };
  const cut = (t, v, a, z, lead = '') => { let h = '', p = a; for (const [pos, k] of at.get(v) || []) if (pos > a && pos <= z) { h += seg(t.slice(p, pos), lead, mark(k)); p = pos; lead = ''; } return h + (p < z || lead ? seg(t.slice(p, z), lead, '') : ''); };
  const refs = s => s.replace(/^\(|\)$/g, '').split('; ').map(r => `<button class="pr" data-ref="${esc(r)}">${esc(r)}</button>`).join('<span aria-hidden="true"> · </span>');
  const seen = new Set(); let h = head, gap = false, after = 'head';
  for (const [kind, ...rest] of L.b) {
    if (kind === 'b') { gap = after === 'text'; continue; }
    if (HEADS[kind]) { h += `<${HEADS[kind]} class="${kind}">${kind === 'r' ? refs(rest[0]) : esc(rest[0])}</${HEADS[kind]}>`; after = 'head'; gap = false; continue; }
    if (kind === 'd' && !rest.length) { h += `<p class="ti">${cut(title, 0, 0, title.length)}</p>`; after = 'head'; gap = false; continue; }
    let line = '';
    for (const [v, a, z] of rest) {
      const t = T[C.s + v - 1];
      line += `${line ? ' ' : ''}<span class="v" data-i="${C.s + v - 1}">${cut(t, v, a, z, seen.has(v) ? '' : num(v))}${z === t.length ? mine(v) : ''}</span>`;
      seen.add(v);
      if (z === t.length) for (let w = v + 1; w <= C.n && !T[C.s + w - 1]; w++) line += ' ' + gone(w);
    }
    h += `<p class="${kind}${gap ? ' gap' : ''}${after === 'head' ? ' first' : ''}">${line}</p>`; after = 'text'; gap = false;
  }
  if (L.f.length) h += `<details class="fns"${notes ? ' open' : ''}><summary>Footnotes <span>${L.f.length}</span></summary><ol>${L.f.map(([v, , parts], k) => `<li><b>${letter(k)}</b><span>${v ? `<button class="go" data-i="${C.s + v - 1}">${C.c}:${v}</button> ` : ''}${noteHtml(parts, esc, books)}</span></li>`).join('')}</ol>${labelHtml(L.f.map(f => f[2]))}</details>`;
  return h;
}

// The page around the chapter: header, verse bar, look and text size, chapter picker, footnotes, study panel.
export function makePage(App, api) {
  const $ = s => document.querySelector(s), body = document.body, rd = $('#reader'), rBody = $('#rBody'), chap = $('#rChap');
  const { esc, CH, T, vv, chOf, BOOKS, bookCh, ref, chRef, titleOf } = App;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)');
  const wide = () => innerWidth >= 1100;
  const layouts = new Map();                                      // book → its layout, or the promise of it
  const pick = $('#picker');
  let shown = -1, L = null, picked = -1, speakAt = -1, opener = null, sheet = null, token = 0;
  const chName = ci => CH[ci].b === 18 ? `Psalm ${CH[ci].c}` : chRef(ci);
  const pageCovers = () => body.classList.contains('reading') && !!(!wide() || body.classList.contains('focusread') || App.no3d);

  // ----- what the page covers is out of reach for the keyboard and VoiceOver
  function cover() {
    const held = around; if (held) apart(false);
    const on = pageCovers(); body.classList.toggle('covered', on);
    for (const s of ['#stage', '#dock', '#labels', '#cosmos', '#top .brand']) { const el = $(s); if (el) el.inert = on; }
    const top = $('#top'); if (top) top.inert = on && !body.classList.contains('psearch');
    rd.inert = !body.classList.contains('reading'); $('#rSearch').setAttribute('aria-expanded', body.classList.contains('psearch'));
    setBar(); if (held) apart(true);
  }
  function setBar() {                                             // the phone's status bar takes the page's color
    let m = document.querySelector('meta[name=theme-color]'); if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    m.content = body.classList.contains('covered') ? { cream: '#f6eddb', white: '#ffffff', dark: '#120d05', green: '#070b05', amber: '#0c0701' }[rd.dataset.look] : '#0a0703';
  }
  // turning the phone or opening Study beside the page keeps the line you were on
  let hold = null, holdT = 0;
  const top1 = () => { const y = rBody.getBoundingClientRect().top + 80, e = [...chap.querySelectorAll('.v')].find(e => e.getBoundingClientRect().bottom > y); hold = e && rBody.scrollTop > 60 ? { e, y: e.getBoundingClientRect().top - y } : null; };
  const stay = () => { if (hold?.e.isConnected) rBody.scrollTop += hold.e.getBoundingClientRect().top - (rBody.getBoundingClientRect().top + 80) - hold.y; };
  rBody.addEventListener('scroll', () => { clearTimeout(holdT); holdT = setTimeout(top1, 150); }, { passive: true });
  let w0 = innerWidth;
  addEventListener('resize', () => { const h = hold; cover(); if (innerWidth !== w0) { w0 = innerWidth; hold = h; stay(); } });

  // ----- the chapter
  const layoutOf = b => {
    if (!layouts.has(b)) layouts.set(b, App.load(`layout/b${String(b).padStart(2, '0')}.json`).then(j => { layouts.set(b, j); return j; }, e => { layouts.delete(b); console.warn('layout', b, e); return null; }));
    return layouts.get(b);
  };
  // the footnotes at the end are open until someone closes them, and then they stay closed in every chapter
  let notes = true; try { notes = localStorage.getItem('bsb-notes') !== 'shut'; } catch (e) {}
  chap.addEventListener('toggle', e => { const d = e.target; if (!d.matches?.('.fns') || !d.isConnected || d.open === notes) return; notes = d.open; try { localStorage.setItem('bsb-notes', notes ? 'open' : 'shut'); } catch (err) {} }, true);
  function draw(ci, lay) {
    const C = CH[ci]; L = lay ? lay.chapters[C.c - 1] : null;
    chap.innerHTML = App.pairs?.on ? App.pairs.html(ci, L) : chapterHtml({ C, L, T, book: C.b === 18 ? 'Psalm' : BOOKS[C.b], books: BOOKS, title: titleOf(ci), esc, hasNote: App.hasNote, notes });
    chap.lang = 'en'; whenLine(); marks(); if (App.pairs?.on) App.pairs.drawn(ci);
  }
  // with Time on, the page says so: the chapter's most likely date over its name, and the arrows follow Time order
  function whenLine() {
    chap.querySelector('.when')?.remove();
    if (shown >= 0 && App.inTime?.()) chap.insertAdjacentHTML('afterbegin', `<p class="when">In Time order · ${esc(App.when(shown))}</p>`);
  }
  function edges() {
    const p = App.nextCh(shown, -1), n = App.nextCh(shown, 1), t = App.inTime() ? ' in Time order' : '';
    $('#rPrev').disabled = p < 0; $('#rNext').disabled = n < 0;
    $('#rPrev').setAttribute('aria-label', p >= 0 ? `Previous chapter${t}, ${chRef(p)}` : `This is the first chapter${t}`);
    $('#rNext').setAttribute('aria-label', n >= 0 ? `Next chapter${t}, ${chRef(n)}` : `This is the last chapter${t}`);
    if (n >= 0 && CH[n].b !== CH[shown].b) layoutOf(CH[n].b);       // the next book, ready for the turn
  }
  App.on('layoutStart', () => { if (shown >= 0) { whenLine(); edges(); } });
  function marks() {
    for (const [cls, i] of [['on', picked], ['speak', speakAt]]) {
      chap.querySelectorAll('.v.' + cls).forEach(e => e.classList.remove(cls));
      if (i >= 0) chap.querySelectorAll(`.v[data-i="${i}"]`).forEach(e => e.classList.add(cls));
    }
  }
  let handAt = -1e9; for (const ev of ['touchmove', 'wheel']) rBody.addEventListener(ev, () => { handAt = performance.now(); }, { passive: true });
  const verseEl = i => chap.querySelector(`.v[data-i="${i}"]`);
  // draw again, or change something, with the same verse kept at the same height
  function steady(fn) {
    const p = rBody.getBoundingClientRect(), top = p.top + 80, all = [...chap.querySelectorAll('.v')], seen = r => r.top >= p.top + 40 && r.top < p.bottom - 90;
    const mine = picked >= 0 && all.find(e => +e.dataset.i === picked), e = mine && seen(mine.getBoundingClientRect()) ? mine : rBody.scrollTop > 60 ? all.find(e => e.getBoundingClientRect().bottom > top) : null, y = e?.getBoundingClientRect().top;
    fn(); const n = e && verseEl(e.dataset.i); still = performance.now() + 900; if (n) rBody.scrollTop += n.getBoundingClientRect().top - y; top1();
  }
  function toVerse(i, how) {
    if (App.pairs?.holding) return;                                // a word was tapped: its line is where the eyes are
    const el = verseEl(i); if (!el) return;
    const r = el.getBoundingClientRect(), p = rBody.getBoundingClientRect(), up = body.classList.contains('study') && !wide(), top = p.top + (up ? 50 : 70), pl = $('#player.on')?.offsetTop || 0, end = up ? rd.getBoundingClientRect().bottom - $('#study').offsetHeight - 50 : Math.min(p.bottom - 90, pl > innerHeight / 2 ? pl - 70 : Infinity);   // up: Study covers the lower part of the page; pl: a verse being read never starts behind the player
    if (how === 'new' || r.top < top || r.top > end) { still = performance.now() + 900; bare(false); rBody.scrollTo({ top: rBody.scrollTop + r.top - p.top - (up ? 62 : p.height * 0.28), behavior: how === 'new' || RM ? 'auto' : 'smooth' }); }
  }
  // show verse i's chapter; pick: the person chose this verse, so mark it
  function show(i, { fresh, quiet, pick }) {
    const ci = chOf[i], C = CH[ci], me = ++token; if (!quiet || shown !== ci) $('#vs').hidden = true;
    if (!quiet) picked = pick ? i : -1; else if (picked >= 0 && chOf[picked] !== ci) picked = -1;   // listening has moved on to another chapter
    body.classList.toggle('picked', picked >= 0);
    if (picked >= 0) $('#vRef').textContent = ref(picked);
    $('#rTitleT').textContent = chName(ci);
    const all = bookCh[C.b].length, half = C.b < 39 ? 'Old Testament' : 'New Testament';
    $('#rWhere').textContent = all > 1 ? `${half} · ${C.c} of ${all}` : half;
    $('#rTitle').setAttribute('aria-label', `${chName(ci)}, ${all > 1 ? `chapter ${C.c} of ${all}, ` : ''}${half}. Go to another place`);
    const place = () => { if (quiet && !fresh && performance.now() - handAt < 8000) return;            // someone is looking around while they listen
      if (fresh && !quiet) { if (i === C.s) rBody.scrollTop = 0; else toVerse(i, 'new'); } else if (i !== C.s || !fresh) toVerse(i); };
    if (shown !== ci) {
      shown = ci; if (sheet?.el.id !== 'picker') closeSheet(); rBody.scrollTop = 0; bare(false);
      const lay = layoutOf(C.b);
      if (lay && !lay.then) draw(ci, lay);
      else { chap.innerHTML = ''; L = null; const slow = setTimeout(() => { if (me === token) { draw(ci, null); place(); } }, 1500); lay.then(j => { clearTimeout(slow); if (shown === ci) { draw(ci, j); place(); } }); }
      edges();
    } else marks();
    place(); if (body.classList.contains('reading')) keep(i);        // the verse of the day doesn't move your bookmark
    if (body.classList.contains('study')) api.renderTop(); else $('#rTop').innerHTML = '';
    $('#stT').textContent = ref(i); $('#study').setAttribute('aria-label', 'Study, ' + ref(i));
  }
  // the verse someone is looking at: the marked one while it's in sight, and otherwise the first that begins in view
  let left = null;                                    // the page was closed there; it holds until another verse is chosen
  const leaving = () => { const y = rBody.getBoundingClientRect().top, e = [...chap.querySelectorAll('.v')].find(e => e.getBoundingClientRect().bottom > y + 60), v = e && verseEl(e.dataset.i); left = { i: looking(), sel: App.sel, ci: shown, pick: picked, v: v ? +v.dataset.i : -1, y: v ? v.getBoundingClientRect().top - y : 0 }; };
  function looking() {
    if (!body.classList.contains('reading')) return left && left.sel === App.sel && !body.classList.contains('card') ? left.i : -1;
    if (shown < 0) return -1;
    const p = rBody.getBoundingClientRect(), seen = i => [...chap.querySelectorAll(`.v[data-i="${i}"]`)].some(e => { const r = e.getBoundingClientRect(); return r.bottom > p.top + 8 && r.top < p.bottom - 24; });
    for (const i of [picked, App.sel]) if (i >= 0 && chOf[i] === shown && seen(i)) return i;
    for (const el of chap.querySelectorAll('.v')) { const r = el.getBoundingClientRect(); if (r.top >= p.top - 6 && r.top < p.bottom - 24 && verseEl(el.dataset.i) === el) return +el.dataset.i; }
    return -1;
  }
  const mark = i => { picked = i; body.classList.add('picked'); $('#vRef').textContent = ref(i); marks(); };
  let spot = -1;                                      // the same place, for a browser that keeps nothing
  const keep = i => { spot = i; try { localStorage.setItem('bsb-place', i); } catch (e) {} };
  App.on('readAt', i => { spot = i; });
  const last = () => { let i = -1; try { i = parseInt(localStorage.getItem('bsb-place') ?? '-1', 10); } catch (e) {} if (!(i >= 0)) i = spot; return i >= 0 && i < T.length ? i : App.verseIdx(42, 1, 1); };
  function unpick() { picked = -1; body.classList.remove('picked'); marks(); }

  // ----- opening and closing
  function opened(on) {
    cover(); $('#bRead').classList.toggle('hot', on); $('#bRead').setAttribute('aria-pressed', on);
    if (on) { if (!opener && document.activeElement !== body) opener = document.activeElement; if (wide() && pref.study && !body.classList.contains('focusread')) study(true); }      // the full page opens with nothing beside the words
    else { closeSheet(); $('#vs').hidden = true; unpick(); ways(); body.classList.remove('psearch'); if (opener?.isConnected && !opener.closest('#reader')) opener.focus({ preventScroll: true }); opener = null; }
  }
  // Read opens the verse on the small card or the one being read aloud, and otherwise the place you left
  const now = () => App.sel >= 0 && (body.classList.contains('card') || App.voices?.now?.ci === chOf[App.sel]) ? App.sel : -1;
  App.readNow = () => { App.full(true); const i = now(); if (i >= 0) api.select(i, { pick: true, dist: 1.7 }); else api.select(last(), { dist: 1.7 }); setTimeout(() => $('#rHead')?.focus({ preventScroll: true }), 60); };
  // Keep reading, above the books: always the page you left, at the line you left, whatever was tapped on the sphere
  // since. While something is being read aloud, it goes to what you are hearing.
  const heard = () => { const n = App.voices?.now; return !n ? -1 : App.sel >= 0 && chOf[App.sel] === n.ci ? App.sel : CH[n.ci].s; };
  const place = () => { const i = heard(); return i >= 0 ? i : left?.pick >= 0 && chOf[left.pick] === chOf[last()] ? left.pick : last(); };
  function ways() { const n = chName(chOf[place()]); $('#wReadT').textContent = n; $('#wRead').setAttribute('aria-label', 'Read ' + n + (heard() >= 0 ? ', being read aloud' : '') + '. All 66 books'); }
  App.resume = () => {
    const i = place(), was = left, loud = heard() >= 0; App.stopJourney?.(); App.stopPath?.(); App.emit('userSelect'); App.full(true);
    api.select(i, { pick: !loud && was?.pick === i, dist: 1.7 });
    const e = !loud && was && was.ci === shown && was.ci === chOf[i] && was.v >= 0 && verseEl(was.v);
    if (e) { still = performance.now() + 900; rBody.scrollTop += e.getBoundingClientRect().top - rBody.getBoundingClientRect().top - was.y; }
    setTimeout(() => $('#rHead')?.focus({ preventScroll: true }), 60);
  };
  for (const ev of ['select', 'hearing', 'stopListen', 'userSelect', 'sideClosed']) App.on(ev, () => { if (!body.classList.contains('reading')) ways(); });
  $('#bRead').onclick = () => body.classList.contains('reading') ? $('#rClose').click() : App.readNow();       // like Books beside it: press again to close
  const turn = d => { const ci = App.nextCh(shown, d); if (ci < 0) return; App.emit('userSelect'); api.select(CH[ci].s); setTimeout(() => $('#rHead')?.focus({ preventScroll: true }), 60); };
  // Listen lights up while something is being read aloud (extra.js); a screen reader hears it too
  for (const b of [$('#bListen'), $('#rListen')]) { const say = () => b.setAttribute('aria-pressed', b.classList.contains('hot')); say(); new window.MutationObserver(say).observe(b, { attributes: true, attributeFilter: ['class'] }); }
  $('#rPrev').onclick = () => turn(-1); $('#rNext').onclick = () => turn(1);

  // ----- study panel
  // on a phone Study rises over the page: the verse moves up above it, and the page returns to where it was when Study closes
  let from = null;
  function lift() {
    const e = verseEl(App.sel), p = rBody.getBoundingClientRect(), lid = rd.getBoundingClientRect().bottom - $('#study').offsetHeight; if (!e || lid < p.top + 90) return;
    const r = e.getBoundingClientRect(); if (r.top >= p.top + 58 && Math.min(r.bottom, r.top + 90) <= lid - 6) return;
    const y = rBody.scrollTop; still = performance.now() + 900; bare(false); rBody.scrollTop += r.top - p.top - 66; from = { y, at: rBody.scrollTop, ci: shown };
  }
  function lower() { if (from && from.ci === shown && Math.abs(rBody.scrollTop - from.at) < 4) { still = performance.now() + 900; rBody.scrollTop = from.y; } from = null; }
  function study(on) {
    body.classList.toggle('study', on); $('#study').inert = !on;
    for (const b of [$('#rStudy'), $('#vStudy')]) b.setAttribute('aria-expanded', on);
    if (on && App.sel >= 0) { $('#stT').textContent = ref(App.sel); $('#study').setAttribute('aria-label', 'Study, ' + ref(App.sel)); api.renderTop(); $('#stBody').scrollTop = 0; if (!wide()) { if (!from) lift(); setTimeout(() => $('#stX').focus({ preventScroll: true }), 60); } }
    if (!on) lower();
    if (wide()) App.setPref?.('study', on);
  }
  $('#rStudy').onclick = () => study(!body.classList.contains('study'));
  $('#vStudy').onclick = () => study(!body.classList.contains('study'));
  $('#stX').onclick = () => { study(false); (verseEl(App.sel)?.querySelector('.n') || $('#rStudy')).focus({ preventScroll: true }); };
  $('#study').inert = true;

  // ----- the bar for the verse you tapped
  $('#vX').onclick = unpick;
  $('#vCopy').onclick = () => { if (picked >= 0) App.copyVerse(picked); };
  $('#vListen').onclick = () => { if (picked >= 0) App.extra?.startListen(picked); };

  // ----- small sheets: look and size, chapter picker, footnote
  const behind = on => { $('#reader .pg').inert = on; $('#study').inert = on || !body.classList.contains('study'); };   // the page under a sheet is out of reach until the sheet closes
  // the books lie over everything, so everything is out of reach until they close, and then as it was
  let around = null; const AROUND = ['#stage', '#labels', '#top', '#dock', '#facing', '#card', '#side', '#player', '#reader'];
  function apart(on) { if (on && !around) around = AROUND.map(q => { const e = $(q), was = !!e.inert; e.inert = true; return [e, was]; }); else if (!on && around) { for (const [e, was] of around) e.inert = was; around = null; } }
  function closeSheet(back) {
    if (!sheet) return; const { el, from } = sheet; sheet = null; el.hidden = true; $('#veil').hidden = $('#pveil').hidden = true; behind(false); apart(false);
    from?.setAttribute?.('aria-expanded', 'false'); if (back && from?.isConnected) from.focus({ preventScroll: true });
  }
  function openSheet(el, from) {
    const again = sheet?.el === el && sheet.from === from; closeSheet(); if (again) return false;
    sheet = { el, from }; el.hidden = false; (el === pick ? $('#pveil') : $('#veil')).hidden = false; behind(true); if (el === pick) apart(true); $('#veil').classList.toggle('clear', el === aa); from?.setAttribute?.('aria-expanded', 'true');
    setTimeout(() => (el.querySelector('[data-first]') || el.querySelector('button,input'))?.focus({ preventScroll: true }), 30);
    return true;
  }
  // a tap beside a footnote closes it; a tap on another footnote mark opens that one
  $('#veil').onclick = e => { const note = sheet?.el.id === 'pop'; closeSheet(true); const m = note && document.elementFromPoint?.(e.clientX, e.clientY)?.closest?.('.fn'); if (m) m.click(); };

  $('#pveil').onclick = () => closeSheet(true);

  const aa = $('#aa');
  const clampFs = v => Math.max(0.85, Math.min(2, Math.round(v * 100) / 100));
  const pref = {};
  function apply(p) {
    Object.assign(pref, p);
    const look = pref.look === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'cream') : pref.look;
    const was = rd.dataset.look; rd.dataset.look = body.dataset.look = pick.dataset.look = /^(cream|white|green|amber)$/.test(look) ? look : 'dark';      // dark until the reader chooses
    if (was !== rd.dataset.look) App.emit('look', rd.dataset.look);
    rd.dataset.face = pref.face === 'classic' ? 'classic' : 'clear';
    document.documentElement.style.setProperty('--fs', clampFs(pref.fs || 1));
    aa.querySelectorAll('[data-set]').forEach(b => { const [k, v] = b.dataset.set.split(':'); b.setAttribute('aria-pressed', (k === 'look' ? (pref.look === 'auto' ? 'auto' : rd.dataset.look) : pref[k] || 'clear') === v); });
    const s = $('#aaFs'); s.value = Math.round(clampFs(pref.fs || 1) * 100); s.setAttribute('aria-valuetext', s.value + ' percent'); $('#aaPc').textContent = s.value + '%';
    setBar();
  }
  const set = (k, v) => { if (App.setPref) App.setPref(k, v); else apply({ [k]: v }); };
  // keep the line you are reading in place while the letters change size
  function resize(fs) {
    const top = rBody.getBoundingClientRect().top + 80, at = [...chap.querySelectorAll('.v')].find(e => e.getBoundingClientRect().bottom > top), y = at?.getBoundingClientRect().top;
    set('fs', clampFs(fs)); if (at) rBody.scrollTop += at.getBoundingClientRect().top - y;
  }
  $('#rAa').onclick = e => { aa.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.view === 'pairs') === !!App.pairs?.on)); openSheet(aa, e.currentTarget); };
  $('#aaFs').oninput = e => resize(e.target.value / 100);
  aa.addEventListener('click', e => { const b = e.target.closest('[data-set]'), f = e.target.closest('[data-fs]'), w = e.target.closest('[data-view]'); if (w) { closeSheet(true); App.pairs.set(w.dataset.view === 'pairs'); } if (b) set(...b.dataset.set.split(':')); if (f) resize((pref.fs || 1) + f.dataset.fs * 0.1); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => apply({}));
  // the iPhone's own text size, from Settings, on top of the size chosen here
  function deviceText() {
    let k = 1; try { if (coarse.matches && CSS.supports('font', '-apple-system-body')) { const t = document.createElement('i'); t.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden'; body.appendChild(t); k = parseFloat(getComputedStyle(t).fontSize) / 17 || 1; t.remove(); } } catch (e) {}
    document.documentElement.style.setProperty('--ds', Math.max(0.85, Math.min(2.2, k)));
  }
  deviceText(); document.addEventListener('visibilitychange', () => { if (!document.hidden) deviceText(); });
  // two fingers on the page, or a pinch on a touchpad, change the size of the letters
  let p0 = 0, f0 = 1, ctrl = false;
  const spread = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  rBody.addEventListener('touchstart', e => { if (e.touches.length === 2) { p0 = spread(e.touches); f0 = pref.fs || 1; } }, { passive: true });
  rBody.addEventListener('touchmove', e => { if (e.touches.length === 2 && p0) { e.preventDefault(); const v = clampFs(f0 * spread(e.touches) / p0); if (Math.abs(v - (pref.fs || 1)) >= 0.04) resize(v); } }, { passive: false });
  rBody.addEventListener('touchend', e => { if (e.touches.length < 2) p0 = 0; }, { passive: true });
  for (const ev of ['keydown', 'keyup']) addEventListener(ev, e => { ctrl = e.ctrlKey; }, true);
  let acc = 0; rBody.addEventListener('wheel', e => { if (!e.ctrlKey || ctrl) return; e.preventDefault(); acc -= e.deltaY / 100; if (Math.abs(acc) >= 0.05) { resize((pref.fs || 1) * Math.exp(Math.max(-0.2, Math.min(0.2, acc)))); acc = 0; } }, { passive: false });

  // ----- the way to any verse, from the sphere and from the page: all 66 books at once, then a chapter, which opens. No typing.
  // The names where a box is narrow, and where it is narrower still; one that isn't here is short enough. VoiceOver always hears the whole name.
  const MID = { 4: 'Deut.', 12: '1 Chron.', 13: '2 Chron.', 20: 'Eccles.', 21: 'Song', 24: 'Lament.', 45: '1 Corin.', 46: '2 Corin.', 49: 'Philipp.', 50: 'Coloss.', 51: '1 Thess.', 52: '2 Thess.' };
  const TINY = { 0: 'Gen', 1: 'Exod', 2: 'Lev', 3: 'Num', 4: 'Deut', 5: 'Josh', 6: 'Judg', 8: '1 Sam', 9: '2 Sam', 10: '1 Kin', 11: '2 Kin', 12: '1 Chr', 13: '2 Chr', 15: 'Neh', 18: 'Psalm', 19: 'Prov', 20: 'Eccl', 21: 'Song', 23: 'Jer', 24: 'Lam', 25: 'Ezek', 30: 'Obad', 32: 'Micah', 33: 'Nah', 34: 'Hab', 35: 'Zeph', 36: 'Hag', 37: 'Zech', 38: 'Mal', 39: 'Matt', 44: 'Rom', 45: '1 Cor', 46: '2 Cor', 47: 'Gal', 48: 'Eph', 49: 'Phil', 50: 'Col', 51: '1 Thes', 52: '2 Thes', 53: '1 Tim', 54: '2 Tim', 56: 'Phlm', 57: 'Heb', 58: 'Jam', 59: '1 Pet', 60: '2 Pet', 65: 'Rev' };
  let pb = -1;                                                    // the book chosen so far
  const here = () => !body.classList.contains('reading') || shown < 0 ? place() : picked >= 0 && chOf[picked] === shown ? picked : Math.max(looking(), CH[shown].s);
  const begun = () => { let s = null; try { s = localStorage.getItem('bsb-place'); } catch (e) {} return s !== null || spot >= 0; };
  function drawPick(way) {
    const ci = chOf[here()], cur = CH[ci].b, read = App.readSet || new Set(), on = ' class="cur" data-first aria-current="true"', shut = '<button class="x" data-x aria-label="Close">×</button>', move = way ? way > 0 ? ' fw' : ' bw' : '';
    pick.classList.toggle('all', pb < 0);
    if (pb < 0) {
      const box = b => `<button data-b="${b}" style="--c:${App.bColor(b)}"${cur === b ? on : ''} aria-label="${esc(BOOKS[b])}"><span class="f">${esc(BOOKS[b])}</span><span class="m">${esc(MID[b] || BOOKS[b])}</span><span class="s">${esc(TINY[b] || BOOKS[b])}</span></button>`, half = (a, z, n) => `<h3>${n}</h3>${BOOKS.slice(a, z).map((n, k) => box(a + k)).join('')}`;
      pick.innerHTML = `<div class="sh"><h2 id="pkT" class="sr" tabindex="-1">Choose a book</h2><button class="go" data-keep>${begun() ? 'Keep reading' : 'Read'} ${esc(chName(ci))}</button>${shut}</div><div class="sc"><div class="bx${move}">${half(0, 39, 'Old Testament')}${half(39, 66, 'New Testament')}</div></div>`;
    } else pick.innerHTML = `<div class="sh"><button class="x" data-back aria-label="All books"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h2 id="pkT" tabindex="-1">${esc(BOOKS[pb])} <small>Tap a chapter to read it</small></h2>${shut}</div><div class="sc"><div class="${move}"><div class="chs">${bookCh[pb].map(c => `<button data-c="${c}"${c === ci ? on : read.has(c) ? ' class="rd"' : ''} aria-label="Chapter ${CH[c].c}${read.has(c) ? ', read' : ''}">${CH[c].c}</button>`).join('')}</div>${bookCh[pb].some(c => c !== ci && read.has(c)) ? '<p class="key">Outlined chapters are ones you’ve read.</p>' : ''}</div></div>`;
    aim(!way);
  }
  // your spot sits mid-list; keyboard and VoiceOver start on it, or else on the title
  function aim(first) {
    const f = [...pick.querySelectorAll('[data-first]')].find(e => !e.closest('[hidden]')), sc = pick.querySelector('.sc');
    if (f && sc.contains(f)) sc.scrollTop += f.getBoundingClientRect().top - sc.getBoundingClientRect().top - sc.clientHeight / 2;
    setTimeout(() => { if (sheet?.el === pick) (f?.isConnected ? f : pick.querySelector('h2')).focus({ preventScroll: true }); }, first ? 40 : 0);
  }
  function openPick(from) {
    pb = -1; if (!openSheet(pick, from)) return;
    if (innerWidth > 700) { const r = from.getBoundingClientRect(), w = Math.min(880, innerWidth - 24), y = innerHeight < 600 ? 8 : Math.min(r.bottom + 8, innerHeight * 0.4), h = innerHeight - y - (innerHeight < 600 ? 8 : 16); pick.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.right - w > 12 && r.left > innerWidth / 2 ? r.right - w : r.left)) + 'px'; pick.style.top = y + 'px'; pick.style.maxHeight = h + 'px'; pick.style.setProperty('--ph', Math.min(h, 620) + 'px'); } else pick.style.cssText = '';
    drawPick(0);
  }
  $('#rTitle').onclick = $('#wRead').onclick = e => openPick(e.currentTarget);
  pick.addEventListener('click', e => {
    const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
    if ('x' in d) closeSheet(true);
    else if ('back' in d) { pb = -1; drawPick(-1); }
    else if ('keep' in d) { if (body.classList.contains('reading')) closeSheet(true); else { closeSheet(); App.resume(); } }
    else if (d.b) { pb = +d.b; layoutOf(pb); if (bookCh[pb].length > 1) drawPick(1); else open(bookCh[pb][0]); }       // the book's page is fetched while a chapter is being chosen
    else if (d.c) open(+d.c);
  });
  // a chapter opens at once, and its verses wait in one row under it until you read on
  const vs = $('#vs');
  function open(ci) {
    const C = CH[ci]; goTo(C.s, { pick: false }); if (shown !== ci) return;
    vs.innerHTML = `<span aria-hidden="true">Verse</span><div>${Array.from({ length: C.n }, (_, k) => `<button data-sv="${C.s + k}" aria-label="Verse ${k + 1}">${k + 1}</button>`).join('')}</div><button class="k" data-sx aria-label="Hide the verses"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
    vs.hidden = false;
  }
  vs.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if (b.dataset.sv) goTo(+b.dataset.sv, { pick: true }); vs.hidden = true; });
  // the arrow keys walk the books and the numbers
  pick.addEventListener('keydown', e => {
    const s = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key], b = e.target.closest?.('.sc button'); if (!s || !b) return; e.preventDefault();
    const all = [...pick.querySelectorAll('.sc button')].filter(x => !x.closest('[hidden]')), k = all.indexOf(b); let t = all[k + s];
    if (s * s > 1) { const r = b.getBoundingClientRect(), far = x => { const q = x.getBoundingClientRect(); return Math.abs(q.top - r.top) * 3 + Math.abs(q.left - r.left); }; t = all.filter(x => (x.getBoundingClientRect().top - r.top) * s > 8).sort((x, y) => far(x) - far(y))[0]; }
    if (t) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'nearest' }); }
  });
  function goTo(i, opt) { closeSheet(); if (!body.classList.contains('reading')) App.full(true); App.stopJourney?.(); App.stopPath?.(); App.emit('userSelect'); api.select(i, opt); setTimeout(() => (opt?.pick && verseEl(i)?.querySelector('.n') || $('#rHead'))?.focus({ preventScroll: true }), 60); }

  // a footnote, or a passage it names
  const pop = $('#pop');
  function note(k, from) {
    const [v, , parts] = L.f[k], C = CH[shown];
    if (!openSheet(pop, from)) return;
    pop.innerHTML = `<div class="sh"><h2>${v ? `${esc(chRef(shown).replace('Psalms', 'Psalm'))}:${v}` : 'Title'} <small>footnote ${letter(k)}</small></h2><button class="x" data-first aria-label="Close">×</button></div><p>${noteHtml(parts, esc, BOOKS)}</p>${labelHtml([parts])}`;
    pop.querySelector('.x').onclick = () => closeSheet(true);
    pop.style.cssText = '';
    if (innerWidth > 700) { const r = from.getBoundingClientRect(), p = rd.getBoundingClientRect(), w = 360, h = pop.offsetHeight; pop.style.left = Math.max(12, Math.min(p.width - w - 12, r.left - p.left - w / 2)) + 'px'; pop.style.top = (r.bottom - p.top + h + 20 < p.height ? r.bottom - p.top + 10 : Math.max(12, r.top - p.top - h - 10)) + 'px'; pop.style.bottom = 'auto'; }
  }
  function openRef(s) {
    const f = App.parseRefs(s).find(r => !r.none); if (!f) { App.toast('That passage could not be opened'); return; }
    closeSheet(); App.emit('userSelect'); api.jump(App.verseIdx(f.b, f.c, f.v), { pick: true });
  }
  rd.addEventListener('click', e => {
    if (App.pairs?.tap(e)) { e.stopPropagation(); return; }
    const fn = e.target.closest('.fn'), pr = e.target.closest('[data-ref]'), mn = e.target.closest('.mn'), n = e.target.closest('.n');
    if (fn) { e.stopPropagation(); note(+fn.dataset.fn, fn); }
    else if (pr) { e.stopPropagation(); openRef(pr.dataset.ref); }
    else if (mn) { e.stopPropagation(); api.select(+mn.dataset.mn, { pick: true, fly: false }); study(true); }
    else if (e.target.closest('#rChap .v') && !n && String(getSelection?.() || '')) e.stopPropagation();       // choosing words to copy isn't a tap
    else if (e.target.closest('.v')?.dataset.i === String(picked) && !n) { e.stopPropagation(); unpick(); }    // a second tap puts the verse down
  }, true);

  // ----- the bars step aside while you read on, and come back when you turn up
  let y0 = 0, still = 0;                                          // still: the page is moving by itself, so the bars stay
  function bare(on) { body.classList.toggle('bare', on); if (on) $('#vs').hidden = true; }
  rBody.addEventListener('scroll', () => {
    const y = rBody.scrollTop, end = y + rBody.clientHeight > rBody.scrollHeight - 60;
    if (y < 60 || end) bare(false); else if (performance.now() < still) { y0 = y; return; } else if (y > y0 + 12) bare(true); else if (y < y0 - 24) bare(false); else return;
    y0 = y;
  }, { passive: true });
  rd.addEventListener('focusin', () => bare(false));

  // ----- search from the page, when the sphere's own search box is covered
  $('#rSearch').onclick = () => { const on = body.classList.toggle('psearch'); cover(); if (on) setTimeout(() => $('#q').focus(), 30); };
  addEventListener('pointerdown', e => { if (body.classList.contains('psearch') && !e.target.closest('#top,#rSearch')) { body.classList.remove('psearch'); cover(); } }, true);
  App.on('select', () => { if (body.classList.contains('psearch')) { body.classList.remove('psearch'); cover(); } });

  // ----- keys
  addEventListener('keydown', e => {
    if (sheet?.el === pick && !e.metaKey && !e.ctrlKey && !e.altKey) {                 // over the sphere too: Esc closes the books, and no key reaches what is under them
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeSheet(true); return; }
      if (e.key.length === 1 && e.key !== ' ' || e.key === 'Backspace') { e.stopImmediatePropagation(); return; }
    }
    if (!body.classList.contains('reading') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (sheet) { stop(); closeSheet(true); } else if (body.classList.contains('psearch')) { stop(); body.classList.remove('psearch'); cover(); $('#rSearch').focus(); }
      else if (body.classList.contains('study') && !wide()) { stop(); $('#stX').click(); } else if (App.pairs?.open) { stop(); App.pairs.close(); } else if (!vs.hidden) { stop(); vs.hidden = true; } else if (picked >= 0) { stop(); unpick(); }
      return;
    }
    if (e.target.closest?.('input,textarea,select')) return;
    if (e.key === '/' && body.classList.contains('covered')) { e.preventDefault(); e.stopImmediatePropagation(); if (!body.classList.contains('psearch')) $('#rSearch').click(); else $('#q').focus(); }
    else if (e.key === 's' && App.sel >= 0) study(!body.classList.contains('study'));
  }, true);

  // the look this reader chose, before anything shows, so the page never flashes another one
  let mine = {}; try { mine = JSON.parse(localStorage.getItem('bsb-sphere-v2') || '{}')?.prefs || {}; } catch (e) {}
  apply(mine); cover(); ways();
  return App.page = { show, opened, cover, covers: pageCovers, study, apply, resize, unpick, goTo, last, layoutOf,
    speak: i => { speakAt = i; marks(); App.emit('speak', i); }, steady, redraw: keep => { const again = () => { if (shown >= 0) { const l = layouts.get(CH[shown].b); draw(shown, l && !l.then ? l : null); } }; if (keep) steady(again); else again(); },
    looking, leaving, mark, get picked() { return picked; }, get shown() { return shown; } };
}
