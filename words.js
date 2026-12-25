// Deep study: the Hebrew, Aramaic or Greek behind each word of a verse, and a simple meaning.
// The files in orig/words and orig/uses are made by script from the Berean Bible's own translation tables. They hold no English:
// they say where in bsb.json (or a psalm's title) a word's English stands. Meanings are STEPBible's, and only where the match is certain.

const SMALL = new Set('a an the and or but so of to in on at by for from with into upon out up as that which who whom is are was were be been being am will would shall should may might can could do does did has have had having according let i me my mine you your yours he him his she her hers it its we us our ours they them their theirs this these those o'.split(' '));

export function makeWords(App, { setFocus, openReader, page }) {
  const $ = s => document.querySelector(s), { T, vb, chOf, BOOKS, bookFirst, bookN, ref, esc, titleOf } = App;
  const books = new Map(), shards = new Map(), plain = new Map();
  let lex = null, i = -1, W = null, at = -1, own = false;
  try { own = localStorage.getItem('bsb-orig') === '1'; } catch (e) {}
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
  const grammar = g => esc(g.replace(/^~/, '').replace(/ \| /g, ' + ').replace(/ - /g, ', '));
  const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n.toLocaleString()} times`, verses = n => `${n.toLocaleString()} verse${n === 1 ? '' : 's'}`;

  // ----- the uses of one word: [verse, start, length, which entry], in Bible order
  function usesOf(d) { if (!d.list) { d.list = []; let v = 0; for (let k = 0; k < d.u.length; k += 4) d.list.push([v += d.u[k], d.u[k + 1], d.u[k + 2], d.u[k + 3]]); } return d.list; }
  const heads = d => [...new Set(d.e.map(head))];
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
  const section = () => T[App.sel] ? `<p class="wh" id="wHint"></p><div id="wCard" aria-live="polite"></div><div class="sec"><span><b id="wLang">${vb[App.sel] < 39 ? 'Hebrew' : 'Greek'}</b> · every word in its own order</span><button class="xmore" data-w="own" aria-expanded="${own}">${own ? 'Hide' : 'Show'}</button></div><div id="wOwn"></div>` : '';
  async function fill(v) {
    i = v; at = -1; W = null; if (!T[v]) return;
    const hint = $('#wHint'); if (!hint) return;
    try {
      const B = await bookWords(vb[v]); if (App.sel !== v || !$('#wHint')) return;
      const ws = B.v[v - bookFirst[vb[v]]]; W = { ws, p: B.p, g: B.p[ws[0]?.[3]] || '' };
      const q = $('#rTop .card q'), t = $('#rTop .wt'); q.innerHTML = spans(T[v], ws, false); if (t) t.innerHTML = spans(titleOf(chOf[v]), ws, true);
      q.closest('.card').classList.add('tap'); $('#rTop .card .w')?.setAttribute('tabindex', '0');
      $('#wHint').textContent = `Tap a word to see the ${name()} behind it.`; $('#wLang').textContent = name();
      if (own) drawOwn();
    } catch (e) { if (App.sel === v && $('#wHint')) $('#wHint').textContent = 'The Hebrew and Greek need a connection. Try again when you have one.'; }
  }

  // ----- every word of the verse in the order it was written
  async function drawOwn() {
    const box = $('#wOwn'), v = i; if (!box) return; if (!own || !W) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="empty">Loading…</div>'; let st = []; try { st = (await literal(vb[v]))[v - bookFirst[vb[v]]] || []; } catch (e) {}
    if (App.sel !== v || !$('#wOwn') || !own) return;
    const ws = W.ws.map((w, k) => [w, k]).sort((a, b) => a[0][6] - b[0][6]);
    $('#wOwn').innerHTML = `<div class="orig${vb[v] < 39 ? ' rtl' : ''}">${ws.map(([w, k]) => `<button class="ow" data-k="${k}"><span class="s" lang="${lang(v)}">${esc(w[0])}</span><span class="x">${say(w[1])}</span><span class="g">${w[8] >= 0 && st[w[8]] ? esc(st[w[8]][2]) : '<i>not matched</i>'}</span></button>`).join('')}</div><p class="wn">${vb[v] < 39 ? 'Read from right to left. ' : ''}Under each word: how it sounds, then a word for word sense from STEPBible.</p>`;
    mark();
  }
  function mark() { document.querySelectorAll('#rTop .w,#wOwn .ow').forEach(b => { const on = +b.dataset.k === at; b.classList.toggle('on', on); if (b.classList.contains('w')) b.setAttribute('aria-pressed', on); }); }

  // ----- one word: meaning first, then how the BSB puts it, then the rest for whoever wants it
  async function open(k) {
    const box = $('#wCard'); if (!box || !W) return;
    if (at === k) { at = -1; mark(); box.innerHTML = ''; return; }
    at = k; mark(); const v = i, w = W.ws[k], [form, sound, num, p, a, n, , li] = w, g = W.p[p], tongue = g.startsWith('~') ? 'Aramaic' : vb[v] < 39 ? 'Hebrew' : 'Greek';
    const here = n ? `Here the BSB has “${esc(english(v, a, n))}”.` : a === 0 ? 'The BSB leaves this word without an English word of its own here.' : a === 3 ? 'Its English could not be matched with certainty here.' : 'Here the BSB puts this word and the one beside it into English together.';
    const formLine = `<dt>In this verse</dt><dd><span lang="${lang(v)}">${esc(form)}</span> ${say(sound)}</dd><dt>Grammar</dt><dd>${grammar(g)}</dd>`;
    const from = (m = true) => `<p class="wn">${tongue}, grammar and English: Berean Bible translation tables.${m ? ' Meaning and dictionary: STEPBible.' : ''}</p>`;
    if (!num) { box.innerHTML = `<div class="lex wc"><h4 lang="${lang(v)}">${esc(form)}</h4><div class="lm">${say(sound)} · ${tongue}</div><p>${here}</p><p>This word has no Strong’s number in Berean’s tables, so it has no meaning or list of uses of its own here.</p><dl>${formLine}</dl>${from(false)}</div>`; return; }
    box.innerHTML = '<div class="lex wc"><p>Opening the word…</p></div>';
    let d; try { d = await wordOf(L(v), num); } catch (e) { if (i === v && at === k && $('#wCard')) $('#wCard').innerHTML = '<div class="lex wc"><p>This needs a connection. Try again when you have one.</p></div>'; return; }
    if (i !== v || at !== k || !$('#wCard')) return;
    const e = li >= 0 ? d.e.find(x => x[0] === li) : li === -1 ? d.e[0] : null, h = e ? head(e) : null, us = under(d, e ? h : null), vs = new Set(us.map(u => u[0])).size, P = puts(us), marker = e && /^\[.*\]$/.test(e[4]);
    const other = w[9] != null ? await dict().then(x => x[w[9]], () => null) : null; if (i !== v || at !== k || !$('#wCard')) return;
    const num1 = `${L(v)}${num}`, top = P.rows.slice(0, 6), rest = P.rows.length - top.length;
    $('#wCard').innerHTML = `<div class="lex wc">
      ${e ? `<div class="wm">${marker ? grammar(g) : esc(h)}${li >= 0 && sense(e) && !marker ? ` <small>here: ${esc(sense(e))}</small>` : ''}</div>
      <div class="lm"><span class="wl" lang="${lang(v)}">${esc(e[2])}</span> ${say(e[3])} · ${tongue}</div>`
      : `<div class="wm none">Meaning not matched</div><div class="lm"><span class="wl" lang="${lang(v)}">${esc(form)}</span> ${say(sound)} · ${tongue}</div>
      <p>${other ? `Berean and STEPBible number this word differently here (${num1} and ${esc(other[0])}), so no meaning is shown as certain.` : `The dictionary has no single entry that is certain for ${num1} here.`}</p>`}
      <p>${here}</p>
      ${top.length ? `<div class="wk1">How the BSB puts it across the Bible</div><div class="wr">${top.map(r => `<span class="chip">${esc(r.s)} <small>${r.n.toLocaleString()}</small></span>`).join('')}${rest > 0 ? `<span class="chip">${rest.toLocaleString()} more</span>` : ''}</div>` : ''}
      <div class="wb"><button class="chip gold" data-w="light">Light up ${verses(vs)}</button></div>
      <details><summary>More for study</summary><dl>${formLine}<dt>Strong’s number</dt><dd>${num1}${other && e ? ` <small>(STEPBible files this form under ${esc(other[0])}, “${esc(other[3])}”)</small>` : ''}</dd></dl>
      ${e ? `<div id="wDict"><button class="xmore" data-w="dict">Open the full dictionary entry</button></div>` : ''}</details>${from()}</div>`;
    W.d = d; W.h = e ? h : null; W.e = e;
  }
  const dict = () => lex || (lex = App.load('orig/lex.json').catch(e => { lex = null; throw e; }));
  async function fullEntry() {
    const box = $('#wDict'), e = W.e; if (!box || !e) return; box.innerHTML = '<p>Opening the dictionary…</p>';
    try { const x = (await dict())[e[0]]; if (box.isConnected) box.innerHTML = `<p class="wd">${esc(x[5].replace(/_{2,}/g, ' '))}</p><p class="wn">STEPBible, entry ${esc(x[0])}.${x[5].endsWith('…') ? ' Longer entries are cut short here.' : ''}</p>`; }
    catch (err) { if (box.isConnected) box.innerHTML = '<p>The dictionary needs a connection.</p>'; }
  }
  function light(us, label) { setFocus({ key: 'word', set: [...new Set(us.map(u => u[0]))], label }); if (page.covers()) openReader(false); }
  const labelOf = (e, l, n, us) => `${e ? `<b>${esc(e[2])}</b> “${esc(head(e))}”` : `<b>${l}${n}</b>`} · ${verses(new Set(us.map(u => u[0])).size)}`;

  const study = $('#stBody');
  study.addEventListener('click', e => {
    const b = e.target.closest('[data-w]'), k = e.target.closest('.w,.ow');
    if (k && k.dataset.k) { e.stopPropagation(); open(+k.dataset.k); return; }
    if (!b || b.tagName === 'SELECT') return; e.stopPropagation(); const w = b.dataset.w;
    if (w === 'own') { own = !own; try { localStorage.setItem('bsb-orig', own ? '1' : '0'); } catch (err) {} b.textContent = own ? 'Hide' : 'Show'; b.setAttribute('aria-expanded', own); drawOwn(); }
    else if (w === 'dict') fullEntry();
    else if (w === 'light') { const us = under(W.d, W.h); light(us, labelOf(W.e, L(i), W.ws[at][2], us)); }
  });
  // one stop for the Tab key in the verse; the arrows go from word to word
  study.addEventListener('keydown', e => {
    const w = e.target.closest?.('.w'); if (!w) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); open(+w.dataset.k); return; }
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation();
    const all = [...study.querySelectorAll('#rTop .w')], n = all[all.indexOf(w) + d]; if (n) { w.tabIndex = -1; n.tabIndex = 0; n.focus(); }
  });
  return { verse, section, fill, open, get at() { return at; }, moved() {} };
}
