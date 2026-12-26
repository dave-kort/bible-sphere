// Side by side: a whole chapter with every BSB verse next to its Hebrew, Aramaic or Greek.
// Every English word comes from bsb.json and every Hebrew or Greek word from orig/words, as in the study panel. A word and the
// English it became light up together. On a narrow page the two stand one above the other.
import { letter } from './read.js';

export function initPairs(App, { page, words, select }) {
  const $ = s => document.querySelector(s), body = document.body, chap = $('#rChap'), { T, CH, vb, BOOKS, bookFirst, ref, esc, titleOf } = App;
  const kept = new Map(), plain = new Map();                       // book → its words, and STEPBible's word for word line
  if (globalThis.BS_FILE?.words === false) { const g = $('[data-view=pairs]')?.parentNode; if (g) { g.remove(); $('#aaP').remove(); } }       // a copy for a computer, made without the Hebrew and Greek
  let on = false, at = null, holding = false, turn = 0, under = 'sound';
  try { under = localStorage.getItem('bsb-under') || under; } catch (e) {} if (!['none', 'sound', 'sense'].includes(under)) under = 'sound';
  const say = s => esc(s.replace(/[.](?=\S)/g, '·').replace(/-$/, '')), lang = b => b < 39 ? 'he' : 'grc', row = v => chap.querySelector(`.pv[data-v="${v}"]`);

  // ----- the English of a verse: each word of it tied to its Hebrew or Greek, the footnote marks and headings where they stand
  function english(text, ws, title, extra = []) {
    const own = ws.map((w, k) => [w, k]).filter(([w]) => w[5] && (w[4] < 0) === title).map(([w, k]) => [title ? -w[4] - 1 : w[4], w[5], k]).sort((a, b) => a[0] - b[0]);
    const put = extra.slice().sort((a, b) => a[0] - b[0]), parts = []; let p = 0;
    for (const [a, n, k] of own) { if (a > p) parts.push([p, a, -1]); parts.push([a, a + n, k]); p = a + n; } if (p < text.length) parts.push([p, text.length, -1]);
    let h = ''; const upto = z => { while (put.length && put[0][0] <= z) h += put.shift()[1]; };
    for (let [a, z, k] of parts) { upto(a); while (a < z) { const e = put.length && put[0][0] < z ? put[0][0] : z, s = esc(text.slice(a, e)); h += k < 0 ? s : `<span class="w" data-k="${k}">${s}</span>`; a = e; upto(a); } }
    return h;
  }
  const tiles = (ws, line, b) => `<div class="orig${b < 39 ? ' rtl' : ''}">${ws.map((w, k) => [w, k]).sort((a, c) => a[0][6] - c[0][6]).map(([w, k], n) => `<button class="ow" data-k="${k}" tabindex="${n ? -1 : 0}" aria-pressed="false"><span class="s" lang="${lang(b)}">${esc(w[0])}</span><span class="x">${say(w[1])}</span>${line ? `<span class="g">${w[8] >= 0 && line[w[8]] ? esc(line[w[8]][2]) : '<i title="STEPBible’s line has no match here">·</i>'}</span>` : ''}</button>`).join('')}</div>`;

  function html(ci, L) {
    const C = CH[ci], B = kept.get(C.b), lines = plain.get(C.b), title = titleOf(ci), notes = new Map(), heads = new Map();
    const tongues = B ? [...new Set(Array.from({ length: C.n }, (_, k) => B.v[C.s + k - bookFirst[C.b]] || []).flat().map(w => B.p[w[3]].startsWith('~') ? 'Aramaic' : C.b < 39 ? 'Hebrew' : 'Greek'))].sort().reverse() : [C.b < 39 ? 'Hebrew' : 'Greek'];
    (L?.f || []).forEach(([v, pos], k) => (notes.get(v) || notes.set(v, []).get(v)).push([pos, `<button class="fn" data-fn="${k}" aria-label="Footnote ${letter(k)}">${letter(k)}</button>`]));
    let wait = []; for (const [kind, ...rest] of L?.b || []) {      // a heading goes over its verse, or inside it where the text has it there
      if (['ms', 's1', 's2', 'qa'].includes(kind)) { wait.push([kind, rest[0]]); continue; }
      if (!wait.length || !Array.isArray(rest[0])) continue; const [v, a] = rest[0];
      if (!a) heads.set(v, wait.map(([k, s]) => `<${k === 'ms' ? 'h2' : k === 's1' ? 'h3' : 'h4'} class="${k}">${esc(s)}</${k === 'ms' ? 'h2' : k === 's1' ? 'h3' : 'h4'}>`).join(''));
      else (notes.get(v) || notes.set(v, []).get(v)).push([a, wait.map(([, s]) => `<em class="in">${esc(s)}</em>`).join('')]);
      wait = [];
    }
    let h = `<h1 class="ct" id="rHead" tabindex="-1"><span class="nm">${esc(C.b === 18 ? 'Psalm' : BOOKS[C.b])}</span> <span class="num">${C.c}</span></h1>
      <div class="pbar"><p>The BSB beside the ${tongues.join(' and ')}. Tap a word to see its partner.</p><label>Under each word <select id="pUnder"><option value="none">Nothing</option><option value="sound">How it sounds</option><option value="sense">Sound and sense</option></select></label><button class="chip" data-p="off">Back to reading</button></div>${B ? '' : '<p class="pwait" role="status">Opening the original words…</p>'}`.replace(`value="${under}"`, `value="${under}" selected`);
    for (let n = 1; n <= C.n; n++) {
      const v = C.s + n - 1, ws = B?.v[v - bookFirst[C.b]] || [], num = `<button class="n" data-n="${v}" aria-label="Verse ${n}">${n}</button>`;
      h += `${heads.get(n) || ''}<div class="pv" data-v="${v}"><div class="pe">${n === 1 && title ? `<p class="ti">${english(title, ws, true, notes.get(0))}</p>` : ''}<p><span class="v" data-i="${v}">${num}${T[v] ? english(T[v], ws, false, notes.get(n)) : '<small class="omit">Not in the BSB, which follows the earliest manuscripts.</small>'}</span></p></div><div class="po">${ws.length ? tiles(ws, under === 'sense' && lines ? lines[v - bookFirst[C.b]] || [] : null, C.b) : B && T[v] ? `<p class="wn">Berean’s tables have no ${tongues[0] || 'Hebrew'} for this verse.</p>` : ''}</div></div>`;
    }
    if (L?.f.length) h += `<p class="wn">Tap a small letter to read its footnote.</p>`;
    return h + `<p class="wn">Original words, grammar and English: Berean Bible translation tables.${under === 'sense' ? ` Word for word line: ${App.credit.stepBy}.` : ''}</p>`;
  }
  // the page has been drawn: bring what is missing, then draw again with the same line of the page kept in place
  async function drawn(ci) {
    chap.dataset.under = under; at = null; bar(); const b = CH[ci].b, me = ++turn, need = [];
    if (!kept.has(b)) need.push(words.book(b).then(x => kept.set(b, x))); if (under === 'sense' && !plain.has(b)) need.push(words.line(b).then(x => plain.set(b, x), () => plain.set(b, null)));
    if (!need.length) return;
    try { await Promise.all(need); } catch (e) { const p = chap.querySelector('.pwait'); if (me === turn && on && p) p.textContent = words.needs(); return; }
    if (me === turn && on && page.shown === ci) page.redraw(true); if (plain.get(b) === null) plain.delete(b);
  }

  // ----- one word and its partner
  function mark(v, k) {
    chap.querySelectorAll('.w.on,.ow.on').forEach(e => { e.classList.remove('on'); if (e.classList.contains('ow')) e.setAttribute('aria-pressed', 'false'); }); at = k < 0 ? null : { v, k };
    if (at) row(v)?.querySelectorAll(`[data-k="${k}"]`).forEach(e => { e.classList.add('on'); if (e.classList.contains('ow')) e.setAttribute('aria-pressed', 'true'); });
  }
  const strip = document.createElement('div'); strip.id = 'wbar'; strip.hidden = true; strip.setAttribute('role', 'region'); strip.setAttribute('aria-label', 'The word you chose'); $('#reader .vbar').before(strip);
  function bar(h) { strip.hidden = !h; strip.innerHTML = h || ''; body.classList.toggle('worded', !!h); }
  async function open(v, k, from) {
    if (at && at.v === v && at.k === k) { close(); return; }
    mark(v, k); page.unpick();
    if (body.classList.contains('study')) { bar(); more(); return; }
    const put = x => bar(`<div class="wt1" aria-live="polite">${x}</div><button class="k" data-p="more">Study</button><button class="k" data-p="close" aria-label="Done with this word"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`);
    if (strip.hidden) put('<small>Opening the word…</small>');
    if (from) meet(from);
    const x = await words.brief(v, k).catch(() => null); if (at?.v !== v || at.k !== k || body.classList.contains('study')) return;
    put(x ? `<b${x.mean ? '' : ' class="none"'}>${esc(x.mean || x.none)}</b> <span class="wl" lang="${lang(vb[v])}">${esc(x.form)}</span> <i>${say(x.sound)}</i> <small>${x.here}</small>` : `<small>${words.needs()}</small>`);
  }
  // on a small page the partner can sit out of sight: bring it in, but never push the tapped word off the page
  function meet(from) {
    const r = $('#rBody'), p = r.getBoundingClientRect(), top = p.top + 64, end = strip.getBoundingClientRect().top - 10, other = [...from.closest('.pv').querySelectorAll('.w.on,.ow.on')].find(e => e.classList.contains('ow') !== from.classList.contains('ow')); if (!other) return;
    const o = other.getBoundingClientRect(), f = from.getBoundingClientRect(); let d = o.bottom > end ? Math.min(o.bottom - end, f.top - top) : o.top < top ? Math.max(o.top - top, f.bottom - end) : 0;
    if (Math.abs(d) > 1 && (d > 0) === (o.bottom > end)) r.scrollBy?.({ top: d, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  // the whole word card, in the study panel
  function more() { const { v, k } = at; bar(); holding = true; words.want(v, k); App.emit('userSelect'); if (App.sel !== v) select(v, { pick: true, fly: false }); if (!body.classList.contains('study')) page.study(true); else words.show(); holding = false; mark(v, k); }
  function close() { mark(0, -1); bar(); }
  App.on('select', ({ i }) => { if (on && !holding && at && at.v !== i) close(); });
  App.on('word', ({ v, k }) => { if (on) mark(v, k); });           // a word opened or closed in the study panel

  function set(to) {
    if (on === to) return; on = to; if (!on) { bar(); at = null; } if (on && innerWidth < 1100 && body.classList.contains('study')) page.study(false);
    page.steady(() => { body.classList.toggle('pairs', on); chap.classList.toggle('pairs', on); page.redraw(); });
    const b = $('#stBody>#rTop>[data-p]'); if (b) b.outerHTML = door(); chap.querySelector(`.v[data-i="${App.sel}"] .n`)?.focus({ preventScroll: true });
  }
  const door = () => `<button class="chip" data-p="${on ? 'off' : 'on'}">${on ? 'Back to reading' : 'Whole chapter, side by side'}</button>`;
  // a tap on the page: true when it was for a word or for this view's own buttons
  function tap(e) {
    const p = e.target.closest('[data-p]'), w = e.target.closest('#rChap.pairs [data-k]');
    if (p) { const a = p.dataset.p; if (a === 'on') set(true); else if (a === 'off') set(false); else if (a === 'more') more(); else close(); return true; }
    if (!w) return false; if (!w.classList.contains('ow') && String(window.getSelection?.() || '')) return true;
    open(+w.closest('.pv').dataset.v, +w.dataset.k, w); return true;
  }
  chap.addEventListener('change', e => { if (e.target.id !== 'pUnder') return; under = e.target.value; try { localStorage.setItem('bsb-under', under); } catch (err) {} const was = at; page.redraw(true); if (was) mark(was.v, was.k); $('#pUnder')?.focus({ preventScroll: true }); });
  // with a mouse, resting on a word shows its partner too
  let over = []; chap.addEventListener('mouseover', e => { over.forEach(x => x.classList.remove('hov')); over = []; const w = on && e.target.closest('[data-k]'); if (w) { over = [...w.closest('.pv').querySelectorAll(`[data-k="${w.dataset.k}"]`)]; over.forEach(x => x.classList.add('hov')); } });
  chap.addEventListener('mouseleave', () => { over.forEach(x => x.classList.remove('hov')); over = []; });
  // one stop for the Tab key in each verse; the arrows go from word to word, the way the language runs, and up and down between verses
  chap.addEventListener('keydown', e => {
    const w = on && e.target.closest?.('.ow'); if (!w || e.metaKey || e.ctrlKey || e.altKey) return;
    const all = [...w.parentNode.children], rtl = w.parentNode.classList.contains('rtl') ? -1 : 1, d = { ArrowRight: rtl, ArrowLeft: -rtl }[e.key]; let n = null;
    if (d) n = all[all.indexOf(w) + d]; else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const g = [...chap.querySelectorAll('.po .orig')]; n = g[g.indexOf(w.parentNode) + (e.key === 'ArrowDown' ? 1 : -1)]?.querySelector('[tabindex="0"]'); } else return;
    e.preventDefault(); e.stopPropagation(); if (!n) return; if (d) { w.tabIndex = -1; n.tabIndex = 0; } n.focus();
  });
  return { html, drawn, set, door, tap, close, get on() { return on; }, get holding() { return holding; }, get open() { return !strip.hidden; }, get at() { return at; } };
}
