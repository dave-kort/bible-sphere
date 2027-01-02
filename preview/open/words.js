// Deep study: the Hebrew, Aramaic or Greek behind each word of a verse, a simple meaning, and every place the word is used.
// The files in orig/words and orig/uses are made by script from the Berean Bible's own translation tables. They hold no English:
// they say where in bsb.json (or a psalm's title) a word's English stands. Meanings are STEPBible's, and only where the match is certain.
// A lexicon place of 100000 or more is another sense of the same entry (place % 100000), cut from the entry itself where its short meaning misleads.
// A tenth value below zero is the number in Berean's tables where that number belongs to another word; the word then carries STEPBible's number.

const SMALL = new Set('a an the and or but so of to in on at by for from with into upon out up as that which who whom is are was were be been being am will would shall should may might can could do does did has have had having according let i me my mine you your yours he him his she her hers it its we us our ours they them their theirs this these those o'.split(' '));
const PART = 30;

export function makeWords(App, { setFocus, openReader, page }) {
  const $ = s => document.querySelector(s), { T, vb, chOf, BOOKS, bookFirst, bookN, ref, esc, titleOf } = App;
  const books = new Map(), shards = new Map(), plain = new Map();
  let lex = null, i = -1, W = null, at = -1, list = null, follow = 0, own = true, lost = false, want = null;
  try { own = localStorage.getItem('bsb-own') !== 'shut'; } catch (e) {}          // the row of words is open until someone closes it, and then stays closed
  const get = (map, k, url) => { if (!map.has(k)) map.set(k, App.load(url).catch(e => { map.delete(k); throw e; })); return map.get(k); };
  const two = n => String(n).padStart(2, '0');
  const bookWords = b => get(books, b, `orig/words/b${two(b)}.json`);
  const literal = b => get(plain, b, `orig/b${two(b)}.json`);                  // STEPBible's word for word line
  const L = v => vb[v] < 39 ? 'H' : 'G', lang = v => vb[v] < 39 ? 'he' : 'grc';
  const wordOf = async (l, n) => {
    const d = (await get(shards, l + two(Math.floor(n / 100)), `orig/uses/${l}${two(Math.floor(n / 100))}.json`))[n];
    if (d.e.some(e => e[4] === null)) { const x = await dict(); for (const e of d.e) e[4] ??= x[e[0]][3]; }      // a few short meanings stay in the dictionary file only
    return d;
  };
  const english = (v, a, n) => n ? (a < 0 ? titleOf(chOf[v]).substr(-a - 1, n) : T[v].substr(a, n)) : '';
  const say = s => esc(s.replace(/[.](?=\S)/g, '·').replace(/-$/, ''));
  const head = e => e[4].split(':')[0].trim(), sense = e => { const s = e[4].split(':').slice(1).join(':').trim(); return s && s !== head(e) ? s : ''; };
  const strongs = (l, n) => n <= (l === 'H' ? 8674 : 5624);                     // higher numbers are STEPBible's own
  const grammar = g => esc(g.replace(/^~/, '').replace(/ \| /g, ' + ').replace(/ - /g, ', '));
  const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n.toLocaleString()} times`, verses = n => `${n.toLocaleString()} verse${n === 1 ? '' : 's'}`;

  // ----- the uses of one word: [verse, start, length, which entry], in Bible order
  function usesOf(d) { if (!d.list) { d.list = []; let v = 0; for (let k = 0; k < d.u.length; k += 4) d.list.push([v += d.u[k], d.u[k + 1], d.u[k + 2], d.u[k + 3]]); } return d.list; }
  const heads = d => d.heads ??= [...new Set(d.e.filter((e, k) => usesOf(d).some(u => u[3] === k || (u[3] === -1 && !k))).map(head))];      // only the words that have a use here
  const under = (d, h) => h == null || heads(d).length < 2 ? usesOf(d) : usesOf(d).filter(u => h === '?' ? u[3] < 0 : u[3] >= 0 && head(d.e[u[3]]) === h);
  // how the BSB puts it: little words around it (the, his, of …) are left aside, so “the kindness of” counts as “kindness”
  function core(s) {
    const w = s.replace(/[“”‘]/g, '').split(/\s+/).filter(Boolean), low = w.map(x => x.toLowerCase().replace(/[^\p{L}\p{N}’'-]/gu, ''));
    let a = 0, z = w.length; while (a < z && SMALL.has(low[a])) a++; while (z > a && SMALL.has(low[z - 1])) z--;
    return a < z ? [low.slice(a, z).join(' '), w.slice(a, z).join(' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')] : [low.join(' '), w.join(' ')];
  }
  function puts(us) {
    const m = new Map(); let none = 0, near = 0;
    for (const [v, a, n] of us) { if (!n) { a ? near++ : none++; continue; } const [k, s] = core(english(v, a, n)); let r = m.get(k); if (!r) m.set(k, r = { k, n: 0, as: new Map() }); r.n++; r.as.set(s, (r.as.get(s) || 0) + 1); }
    const rows = [...m.values()].sort((x, y) => y.n - x.n); for (const r of rows) r.s = [...r.as].sort((x, y) => y[1] - x[1])[0][0];
    return { rows, none, near };
  }

  // ----- the verse, with every word that has a Hebrew or Greek word behind it ready to tap
  function spans(text, words, title) {
    const ws = words.map((w, k) => [w, k]).filter(([w]) => w[5] && (w[4] < 0) === title).map(([w, k]) => [title ? -w[4] - 1 : w[4], w[5], k]).sort((a, b) => a[0] - b[0]);
    let h = '', p = 0; for (const [a, n, k] of ws) { h += esc(text.slice(p, a)) + `<span class="w" role="button" tabindex="-1" data-k="${k}" aria-pressed="false">${esc(text.substr(a, n))}</span>`; p = a + n; }
    return h + esc(text.slice(p));
  }
  const verse = v => `${T[v] && titleOf(chOf[v]) && v === App.CH[chOf[v]].s ? `<p class="wt">${esc(titleOf(chOf[v]))}</p>` : ''}<q>${T[v] ? esc(T[v]) : '<span class="omit">This verse is not part of the BSB text; it is absent from the earliest manuscripts.</span>'}</q>`;
  const name = () => W?.g.startsWith('~') ? 'Aramaic' : vb[i] < 39 ? 'Hebrew' : 'Greek';
  const without = globalThis.BS_FILE?.words === false;             // a copy for a computer, made without the Hebrew and Greek
  const section = () => !T[App.sel] ? '' : without ? `<p class="wh" id="wHint"></p>` : `<p class="wh" id="wHint"></p><div id="wCard" aria-live="polite"></div><div class="sec"><span><b id="wLang">${tongue0(App.sel)}</b> · every word in its own order</span>${knob()}</div><div id="wOwn">${own ? waiting(App.sel) : ''}</div>${App.pairs?.door() || ''}`;
  const tongue0 = v => vb[v] < 39 ? 'Hebrew' : 'Greek', knob = () => `<button class="xmore" data-w="own" aria-expanded="${own}">${own ? 'Hide' : 'Show'}</button>`, waiting = v => `<div class="empty">Bringing the ${tongue0(v)}…</div>`;
  const needs = () => globalThis.BS_FILE ? 'This copy was made without the Hebrew and Greek.' : `The Hebrew and Greek need a signal, unless you keep them on this device: Settings, then ${App.keep?.name}.`;
  async function fill(v) {
    if (want && want[0] !== v) want = null;
    i = v; at = -1; W = null; lost = false; if (!T[v]) return;
    const hint = $('#wHint'); if (!hint) return;
    if (own && !without) literal(vb[v]).catch(() => {});                         // both files are asked for at once
    try {
      const B = await bookWords(vb[v]); if (App.sel !== v || !$('#wHint')) return;
      const ws = B.v[v - bookFirst[vb[v]]]; W = { ws, p: B.p, g: B.p[ws[0]?.[3]] || '' };
      const q = $('#rTop .card q'), t = $('#rTop .wt'); q.innerHTML = spans(T[v], ws, false); if (t) t.innerHTML = spans(titleOf(chOf[v]), ws, true);
      q.closest('.card').classList.add('tap'); $('#rTop .card .w')?.setAttribute('tabindex', '0');
      $('#wHint').textContent = ws.length ? `Tap a word to see the ${name()} behind it.` : `Berean’s tables have no ${name()} for this verse, so there are no words to tap.`; $('#wLang').textContent = name();
      if (follow) { const k = ws.findIndex(w => w[2] === follow); if (k >= 0) open(k); }
      if (want?.[0] === v && ws[want[1]]) { at = -1; open(want[1]); }
      if (own) drawOwn();
    } catch (e) { if (App.sel === v && $('#wHint')) { lost = true; $('#wHint').textContent = own && !without ? '' : needs(); if (own) drawOwn(); } }
  }

  // ----- every word of the verse in the order it was written
  async function drawOwn() {
    const box = $('#wOwn'), v = i; if (!box) return; if (!own || !W) { box.innerHTML = !own ? '' : lost ? `<div class="empty">${needs()}</div>` : waiting(v); return; }
    if (!W.ws.length) { box.innerHTML = '<div class="empty">Nothing to show for this verse.</div>'; return; }
    box.innerHTML = waiting(v); const st = await senses(v);
    if (App.sel !== v || !$('#wOwn') || !own || !W) return;
    $('#wOwn').innerHTML = `${tiles(v, W.ws, st)}<p class="wn">${vb[v] < 39 ? 'Read from right to left. ' : ''}Under each word: how it sounds${st ? `, then a word for word sense from ${App.credit.step}` : ''}.</p>`;
    mark();
  }
  const senses = v => literal(vb[v]).then(b => b[v - bookFirst[vb[v]]] || [], () => null);      // null: STEPBible's line could not be had, which says nothing about a match
  const tiles = (v, ws, st) => `<div class="orig${vb[v] < 39 ? ' rtl' : ''}">${ws.map((w, k) => [w, k]).sort((a, b) => a[0][6] - b[0][6]).map(([w, k]) => `<button class="ow" data-k="${k}"><span class="s" lang="${lang(v)}">${esc(w[0])}</span><span class="x">${say(w[1])}</span>${st ? `<span class="g">${w[8] >= 0 && st[w[8]] ? esc(st[w[8]][2]) : '<i>not matched</i>'}</span>` : ''}</button>`).join('')}</div>`;

  // ----- the same row on the small card of the sphere. A word there opens Study at that word
  const small = v => without || !T[v] ? '' : `<div class="sec cwh"><span><b>${tongue0(v)}</b><span class="cwn"></span></span>${knob()}</div><div class="cw" data-v="${v}">${own ? waiting(v) : ''}</div>`;
  const ready = new Set(); let soon = 0;
  async function onCard() {
    clearTimeout(soon); const box = $('#card .cw'); if (!box) return; const v = +box.dataset.v, b = vb[v], sub = $('#card .cwn'); sub.textContent = '';
    if (!own) { box.innerHTML = ''; return; } if (!box.querySelector('.empty')) box.innerHTML = waiting(v);
    if (!ready.has(b)) await new Promise(r => { soon = setTimeout(r, 450); });                 // someone hopping from verse to verse brings no book for nothing
    const still = () => box.isConnected && own; if (!still()) return;
    try {
      const [B, st] = await Promise.all([bookWords(b), senses(v)]); ready.add(b); if (!still()) return;
      const ws = B.v[v - bookFirst[b]]; if (B.p[ws[0]?.[3]]?.startsWith('~')) $('#card .cwh b').textContent = 'Aramaic';
      box.innerHTML = ws.length ? tiles(v, ws, st) : `<div class="empty">Berean’s tables have no ${tongue0(v)} for this verse.</div>`; if (ws.length && st) sub.innerHTML = ` · sense from ${App.credit.step}`;
    } catch (e) { if (still()) box.innerHTML = `<div class="empty">${needs()}</div>`; }
  }
  function setOwn(on) {
    own = on; try { localStorage.setItem('bsb-own', on ? 'open' : 'shut'); } catch (e) {}
    document.querySelectorAll('[data-w=own]').forEach(b => { b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-expanded', on); });
    if (lost && $('#wHint')) $('#wHint').textContent = on ? '' : needs(); drawOwn(); onCard();
  }
  $('#card').addEventListener('click', e => {
    const k = e.target.closest('.ow'); if (e.target.closest('[data-w=own]')) { setOwn(!own); return; } if (!k) return;
    const v = +$('#card .cw').dataset.v; want = [v, +k.dataset.k]; App.emit('userSelect'); App.select(v, { pick: true, dist: 1.75 }); page.study(true);
  });
  function mark() { App.emit('word', { v: i, k: at }); document.querySelectorAll('#rTop .w,#wOwn .ow').forEach(b => { const on = +b.dataset.k === at; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }

  function hereOf(v, [, , , , a, n]) { return n ? `Here the BSB has “${esc(english(v, a, n))}”.` : a === 0 ? 'The BSB leaves this word without an English word of its own here.' : a === 3 ? 'Its English could not be matched with certainty here.' : a === 4 ? 'The BSB has no English word of its own for it here. The translators supplied the wording at this place.' : 'Here the BSB puts this word and the one beside it into English together.'; }
  // the same word in one line, for the side by side view: its meaning only where it is certain
  async function brief(v, k) {
    const B = await bookWords(vb[v]), w = B.v[v - bookFirst[vb[v]]][k], [form, sound, num, p, , , , li] = w, x = { form, sound, here: hereOf(v, w), mean: '', none: 'Meaning not matched' };
    if (!num) { if (li >= 0) x.mean = (await dict())[li][3]; else x.none = 'A small word with no number of its own'; return x; }
    const d = await wordOf(L(v), num), e = li >= 0 ? d.e.find(y => y[0] === li) : li === -1 ? d.e[0] : null;
    if (e) { x.mean = /^\[.*\]$/.test(e[4]) ? B.p[p].replace(/^~/, '').replace(/ \| /g, ' + ').replace(/ - /g, ', ') : head(e); x.form = e[2]; x.sound = e[3]; }
    return x;
  }

  // ----- one word: meaning first, then how the BSB puts it, then the rest for whoever wants it
  async function open(k) {
    const box = $('#wCard'); if (!box || !W) return;
    if (at === k) { at = -1; mark(); box.innerHTML = ''; return; }
    at = k; mark(); const v = i, w = W.ws[k], [form, sound, num, p, a, n, , li] = w, g = W.p[p], tongue = g.startsWith('~') ? 'Aramaic' : vb[v] < 39 ? 'Hebrew' : 'Greek';
    const here = hereOf(v, w);
    const formLine = `<dt>In this verse</dt><dd><span lang="${lang(v)}">${esc(form)}</span> ${say(sound)}</dd><dt>Grammar</dt><dd>${grammar(g)}</dd>`;
    const from = (m = true) => `<p class="wn">${tongue}, grammar and English: Berean Bible translation tables.${m ? ' Meaning and dictionary: ' + App.credit.step + '.' : ''}</p>`;
    if (!num && li >= 0) {                                                       // a pronoun joined to a small word: a meaning, but no list of uses
      const x = await dict().then(x => x[li], () => null); if (i !== v || at !== k || !$('#wCard')) return;
      box.innerHTML = x ? `<div class="lex wc"><div class="wm">${esc(x[3])}</div><div class="lm"><span class="wl" lang="${lang(v)}">${esc(form)}</span> ${say(sound)} · ${tongue}</div><p>${here}</p><p>Berean’s tables mark it ${L(v)}${-w[9]}, like its neighbor, so it has no list of uses of its own.</p><dl>${formLine}</dl>${from()}</div>` : '<div class="lex wc"><p>This needs a connection. Try again when you have one.</p></div>'; return;
    }
    if (!num) { box.innerHTML = `<div class="lex wc"><h4 lang="${lang(v)}">${esc(form)}</h4><div class="lm">${say(sound)} · ${tongue}</div><p>${here}</p><p>This word has no Strong’s number in Berean’s tables, so it has no meaning or list of uses of its own here.</p><dl>${formLine}</dl>${from(false)}</div>`; return; }
    box.innerHTML = '<div class="lex wc"><p>Opening the word…</p></div>';
    let d; try { d = await wordOf(L(v), num); } catch (e) { if (i === v && at === k && $('#wCard')) $('#wCard').innerHTML = '<div class="lex wc"><p>This needs a connection. Try again when you have one.</p></div>'; return; }
    if (i !== v || at !== k || !$('#wCard')) return;
    const e = li >= 0 ? d.e.find(x => x[0] === li) : li === -1 ? d.e[0] : null, h = e ? head(e) : null, us = under(d, e ? h : null), vs = new Set(us.map(u => u[0])).size, P = puts(us), marker = e && /^\[.*\]$/.test(e[4]);
    const other = w[9] >= 0 ? await dict().then(x => x[w[9]], () => null) : null; if (i !== v || at !== k || !$('#wCard')) return;
    const num1 = `${L(v)}${num}`, top = P.rows.slice(0, 6), rest = P.rows.length - top.length;
    $('#wCard').innerHTML = `<div class="lex wc">
      ${e ? `<div class="wm">${marker ? grammar(g) : esc(h)}${li >= 0 && sense(e) && !marker ? ` <small>here: ${esc(sense(e))}</small>` : ''}</div>
      <div class="lm"><span class="wl" lang="${lang(v)}">${esc(e[2])}</span> ${say(e[3])} · ${tongue}</div>`
      : `<div class="wm none">Meaning not matched</div><div class="lm"><span class="wl" lang="${lang(v)}">${esc(form)}</span> ${say(sound)} · ${tongue}</div>
      <p>${other ? `Berean and STEPBible number this word differently here (${num1} and ${esc(other[0])}), so no meaning is shown as certain.` : `The dictionary has no single entry that is certain for ${num1} here.`}</p>`}
      <p>${here}</p>
      ${top.length ? `<div class="wk1">How the BSB puts it across the Bible</div><div class="wr">${top.map(r => `<button class="chip" data-w="uses" data-r="${esc(r.k)}">${esc(r.s)} <small>${r.n.toLocaleString()}</small></button>`).join('')}${rest > 0 ? `<button class="chip" data-w="uses">${rest.toLocaleString()} more</button>` : ''}</div>` : ''}
      <div class="wb"><button class="chip gold" data-w="uses">Every use · ${us.length.toLocaleString()}</button><button class="chip" data-w="light">Light up ${verses(vs)}</button></div>
      <details><summary>More for study</summary><dl>${formLine}<dt>${strongs(L(v), num) ? 'Strong’s' : 'STEPBible’s'} number</dt><dd>${num1}${w[9] < 0 ? ` <small>(Berean’s tables have ${L(v)}${-w[9]} here, which is another word)</small>` : ''}${other && e ? ` <small>(STEPBible files this form under ${esc(other[0])}, “${esc(other[3])}”)</small>` : ''}</dd></dl>
      ${e ? `<div id="wDict"><button class="xmore" data-w="dict">Open the full dictionary entry</button></div>` : ''}</details>${from()}</div>`;
    W.d = d; W.h = e ? h : null; W.e = e;
  }
  const dict = () => lex || (lex = App.load('orig/lex.json').catch(e => { lex = null; throw e; }));
  async function fullEntry() {
    const box = $('#wDict'), e = W.e; if (!box || !e) return; box.innerHTML = '<p>Opening the dictionary…</p>';
    try { const x = (await dict())[e[0] % 100000]; if (box.isConnected) box.innerHTML = `<p class="wd">${esc(x[5].replace(/_{2,}/g, ' '))}</p><p class="wn">${App.credit.step}, entry ${esc(x[0])}.${x[5].endsWith('…') ? ' Longer entries are cut short here.' : ''}</p>`; }
    catch (err) { if (box.isConnected) box.innerHTML = '<p>The dictionary needs a connection.</p>'; }
  }
  function light(us, label) { setFocus({ key: 'word', set: [...new Set(us.map(u => u[0]))], label }); if (page.covers()) openReader(false); }
  const labelOf = (e, l, n, us) => `${e ? `<b>${esc(e[2])}</b> “${esc(head(e))}”` : `<b>${l}${n}</b>`} · ${verses(new Set(us.map(u => u[0])).size)}`;

  // ----- every use of a word, with the verse and its English marked. The list stays open while you look verses up.
  function openList(r) {
    const w = W.ws[at], l = L(i), title = W.e ? W.e[2] : `${l}${w[2]}`;
    list = { d: W.d, e: W.e, l, num: w[2], h: W.h, r: r ?? null, b: -1, shown: PART, home: i, title, lang: lang(i) };
    let box = $('#wUses'); if (!box) { box = document.createElement('div'); box.id = 'wUses'; $('#stBody').appendChild(box); }
    $('#rTop').hidden = true; drawList(); $('#stBody').scrollTop = 0; setTimeout(() => $('#wUses [data-w=close]')?.focus({ preventScroll: true }), 30);
  }
  function drawList() {
    const { d, l, num, h, r, b } = list, all = under(d, h), P = puts(all), hs = heads(d), said = r == null ? all : r === '-' ? all.filter(u => !u[2]) : all.filter(u => u[2] && core(english(...u))[0] === r);
    const by = new Map(); for (const u of said) by.set(vb[u[0]], (by.get(vb[u[0]]) || 0) + 1); if (b >= 0 && !by.has(b)) list.b = -1;
    const us = list.b < 0 ? said : said.filter(u => vb[u[0]] === list.b), rows = new Map(); for (const u of us) (rows.get(u[0]) || rows.set(u[0], []).get(u[0])).push(u);
    const chip = (on, attr, s, n) => `<button class="chip${on ? ' on' : ''}" aria-pressed="${on}" ${attr}>${s} <small>${n.toLocaleString()}</small></button>`;
    const many = list.many ? P.rows.length : 8, silent = P.none + P.near; list.us = us;
    const line = ([v, x]) => {
      const cut = (text, title) => { let s = '', p = 0; for (const [, a, n] of x.filter(u => u[2] && (u[1] < 0) === title).sort((m, o) => title ? o[1] - m[1] : m[1] - o[1])) { const q = title ? -a - 1 : a; s += esc(text.slice(p, q)) + `<mark>${esc(text.substr(q, n))}</mark>`; p = q + n; } return s + esc(text.slice(p)); };
      const dumb = x.filter(u => !u[2]).length;
      return `<button class="xr${v === App.sel ? ' cur' : ''}" data-i="${v}"><span class="rf">${esc(ref(v))}</span>${x.some(u => u[2] && u[1] < 0) ? `<i>${cut(titleOf(chOf[v]), true)}</i> ` : ''}${cut(T[v], false)}${dumb ? ` <small>${dumb === x.length ? 'no English word of its own here' : 'and once more with no English word of its own'}</small>` : ''}</button>`;
    };
    $('#wUses').innerHTML = `<button class="xmore" data-w="close">‹ Back to ${esc(ref(App.sel))}</button>
      <h3><span lang="${list.lang}">${esc(list.title)}</span>${h != null && h !== '?' ? ` “${esc(h)}”` : ''}</h3><div class="lm">${strongs(l, num) ? 'Strong’s' : 'STEPBible’s number'} ${l}${num} · ${times(all.length)} in ${verses(new Set(all.map(u => u[0])).size)}</div>
      ${hs.length > 1 ? `<div class="wk1">One number, more than one word or meaning</div><div class="wr">${hs.map(x => chip(x === h, `data-w="head" data-h="${esc(x)}"`, esc(x), under(d, x).length)).join('')}${under(d, '?').length ? chip(h === '?', 'data-w="head" data-h="?"', 'Not matched', under(d, '?').length) : ''}${chip(h == null, 'data-w="head"', 'All', usesOf(d).length)}</div>` : ''}
      <div class="wk1">How the BSB puts it</div><div class="wr">${chip(r == null, 'data-w="put"', 'All', all.length)}${P.rows.filter((x, k) => k < many || x.k === r).map(x => chip(x.k === r, `data-w="put" data-r="${esc(x.k)}"`, esc(x.s), x.n)).join('')}${silent ? chip(r === '-', 'data-w="put" data-r="-"', 'No English word of its own', silent) : ''}${P.rows.length > many ? `<button class="xmore" data-w="many">${(P.rows.length - many).toLocaleString()} more</button>` : ''}</div>
      <label class="wbk">Book <select data-w="book"><option value="-1">All books (${said.length.toLocaleString()})</option>${[...by].map(([x, n]) => `<option value="${x}"${x === list.b ? ' selected' : ''}>${esc(BOOKS[x])} (${n.toLocaleString()})</option>`).join('')}</select></label>
      <div class="wb"><button class="chip" data-w="lightlist">Light up ${rows.size === 1 ? 'this verse' : `these ${verses(rows.size)}`}</button></div>
      <div id="wRows">${[...rows].slice(0, list.shown).map(line).join('')}</div>${rows.size > list.shown ? `<button class="chip" data-w="next">Show ${Math.min(PART, rows.size - list.shown)} more of ${(rows.size - list.shown).toLocaleString()}</button>` : ''}
      <p class="wn">Counted from the Berean Bible’s translation tables. When the wordings are grouped, little words around them, such as “the” and “his”, are left aside.</p>`;
  }
  function closeList(quiet) { if (!list) return; const n = list.num; list = null; $('#wUses')?.remove(); $('#rTop').hidden = false; if (quiet) return; follow = n; at = -1; if (App.sel >= 0) fill(App.sel).then(() => { follow = 0; $('#rTop .w.on')?.focus({ preventScroll: true }); }); $('#stBody').scrollTop = 0; }

  const study = $('#stBody');
  study.addEventListener('click', e => {
    const b = e.target.closest('[data-w]'), k = e.target.closest('.w,.ow');
    if (k && k.dataset.k) { e.stopPropagation(); want = null; const up = () => { const c = $('#wCard')?.firstChild, d = c ? c.getBoundingClientRect().top - study.getBoundingClientRect().top - 10 : 0; if (d < 0) study.scrollTop += d; }; const o = open(+k.dataset.k); if (k.matches('.ow')) { up(); o.then(up); } return; }       // the meaning opens over the row, so it is brought into view
    if (!b || b.tagName === 'SELECT') return; e.stopPropagation(); const w = b.dataset.w, again = f => { f(); list.shown = PART; const y = study.scrollTop; drawList(); study.scrollTop = y; };
    if (w === 'own') setOwn(!own);
    else if (w === 'dict') fullEntry(); else if (w === 'uses') openList(b.dataset.r); else if (w === 'close') closeList();
    else if (w === 'light') { const us = under(W.d, W.h); light(us, labelOf(W.e, L(i), W.ws[at][2], us)); }
    else if (w === 'lightlist') light(list.us, labelOf(list.e, list.l, list.num, list.us));
    else if (w === 'head') again(() => { list.h = b.dataset.h ?? null; list.r = null; list.b = -1; }); else if (w === 'put') again(() => { list.r = b.dataset.r ?? null; });
    else if (w === 'many') again(() => { list.many = true; }); else if (w === 'next') { list.shown += PART; const y = study.scrollTop; drawList(); study.scrollTop = y; }
  });
  study.addEventListener('change', e => { if (e.target.dataset.w === 'book') { list.b = +e.target.value; list.shown = PART; drawList(); $('#wUses select')?.focus({ preventScroll: true }); } });
  // one stop for the Tab key in the verse; the arrows go from word to word
  study.addEventListener('keydown', e => {
    const w = e.target.closest?.('.w'); if (!w) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); want = null; open(+w.dataset.k); return; }
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation();
    const all = [...study.querySelectorAll('#rTop .w')], n = all[all.indexOf(w) + d]; if (n) { w.tabIndex = -1; n.tabIndex = 0; n.focus(); }
  });
  $('#stX').addEventListener('click', () => closeList(true), true);
  return { verse, section, small, onCard, fill, open, brief, needs, book: bookWords, line: literal, want(v, k) { closeList(true); want = [v, k]; }, show() { if (App.sel >= 0) fill(App.sel); $('#stBody').scrollTop = 0; }, get at() { return at; }, get list() { return list; },
    moved() { if (list && $('#wUses')) { document.querySelectorAll('#wUses .xr').forEach(x => x.classList.toggle('cur', +x.dataset.i === App.sel)); $('#wUses [data-w=close]').textContent = `‹ Back to ${ref(App.sel)}`; } } };
}
