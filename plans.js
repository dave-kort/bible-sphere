// Reading plans, part 1: turning a list that someone pasted or uploaded into days.
// The rule here is that nothing is guessed. Every line is either understood, set aside as a title or a note,
// or handed back with the reason it was unreadable. The person sees all three before the plan starts.
//
// A reading is a flat list of verse numbers in the site's own count, first and last in turn: [first, last, first, last, …].

const MON = 'january february march april may june july august september october november december'.split(' ');
const WD = 'sunday monday tuesday wednesday thursday friday saturday'.split(' ');
const rxMon = '(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)';
const rxWd = '(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)';
const monOf = s => MON.findIndex(m => m.startsWith(s.toLowerCase().slice(0, 3)));
const wdOf = s => WD.findIndex(d => d.startsWith(s.toLowerCase().slice(0, 3)));
const DOUBT = { mar: 'Mark or March', jud: 'Judges or Jude', jo: 'Joshua, Joel or John', jon: null };   // short forms that could be two things
const NUMWORD = /^(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|chapters?|ch|verses?)\b/i;
const AMOUNT = /^\d+ *(?:min|mins|minutes?|hrs?|hours?|pages?|pp|days?|weeks?|chapters|verses)\b(?! *\d)/i;
const NTH = { '1st': 1, '2nd': 2, '3rd': 3, first: 1, second: 2, third: 3, i: 1, ii: 2, iii: 3 };
export const dayNo = (y, m, d) => Date.UTC(y, m, d) / 864e5;
const realDate = (y, m, d) => { const t = new Date(Date.UTC(y, m, d)); return t.getUTCMonth() === m && t.getUTCDate() === d; };

export const tidy = s => String(s).replace(/\u00a0|\u2007|\u202f/g, ' ').replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/[‐‑‒–—―−]/g, '-').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'");

// B: { names, find(key) → book or -1 (exact names and short forms only), chapters(b), verses(b, c), start(b, c) }
export function makePlanReader(B) {
  const last = (b, c) => B.start(b, c) + B.verses(b, c) - 1;
  const nm = (b, c) => `${b === 18 ? 'Psalm' : B.names[b]} ${c}`;

  // ---------- one stretch of text → its readings, the words left over, and what could not be read ----------
  function passages(text) {
    const s = tidy(text).replace(/["']/g, ' ').replace(/\s/g, c => c === '\t' ? '\t' : ' ');
    const readings = [], words = [], bad = [];
    let i = 0, cur = null, fresh = true;                       // cur: { b, c, v } where the last item ended; fresh: at the start of a segment
    const rest = () => s.slice(i);
    const eat = rx => { const m = rest().match(rx); if (!m) return null; i += m[0].length; return m; };
    const flag = (from, why) => { const t = s.slice(from, i).trim(); bad.push({ t: t || s.trim(), why }); cur = null; };
    function bookAt() {                                        // a book's name at i, longest first; returns { b, len } or { doubt, len }
      const m = rest().match(/^(?:(1st|2nd|3rd|first|second|third|[123]|(?:iii|ii|i)(?=\.? ))\.? *)?([a-z]+)(\.?)((?: +(?:of +(?:the +)?)?[a-z]+){0,3})/i);
      if (!m) return null;
      let n = m[1] ? (NTH[m[1].toLowerCase()] || +m[1]) : 0;
      const more = [...m[4].matchAll(/ +[a-z]+/gi)].map(x => x[0]);
      const head = m[0].length - m[4].length;
      for (let k = more.length; k >= 0; k--) {
        const tail = more.slice(0, k).join(''), key = (n || '') + (m[2] + tail).toLowerCase().replace(/ /g, '');
        const len = head + tail.length; if (/^[a-z]/i.test(rest().slice(len))) continue;
        if (!k && !n && DOUBT[key]) return { doubt: DOUBT[key], len };
        if (!k && i && /^[123] +(?:p\b|P\.)/.test(rest())) return { doubt: `${n} Peter, or a page number`, len };
        const b = B.find(key); if (b >= 0) return { b, len, short: key.length < 3, name: rest().slice(0, len), no: /^\d$/.test(m[1] || '') ? n : 0 };
      }
      return null;
    }
    // a chapter, or a chapter and a verse, or (when only a verse can follow) a verse
    const LETTERS = /^(?:ff?\b|[a-d]\b)/i;
    function num(b) {
      const at = i; eat(/^ *(?:chapters?|chap|ch)\b\.? */i);
      const onlyV = eat(/^ *(?:verses?|vv|vs|v)\b\.? *(?=\d)/i);
      if (AMOUNT.test(rest().trimStart())) { i = at; return null; }
      const m = eat(/^ *(\d+)/); if (!m) { i = at; return null; }
      if (onlyV) return { v: +m[1], half: half() };
      const w = eat(/^(?: *: *|\.(?=\d)|,? *(?:verses?|vv|vs|v)\b\.? *)(?=\d)/i);
      if (w) return { c: +m[1], v: +eat(/^(\d+)/)[1], half: half() };
      return { n: +m[1], half: half() };
    }
    const half = () => { const m = rest().match(LETTERS); if (!m) return ''; i += m[0].length; return m[0].toLowerCase(); };
    const whyC = (b, c) => c < 1 || c > B.chapters(b) ? `${B.names[b]} has ${B.chapters(b)} chapter${B.chapters(b) > 1 ? 's' : ''}` : '';
    const whyV = (b, c, v) => whyC(b, c) || (v < 1 || v > B.verses(b, c) ? `${nm(b, c)} has ${B.verses(b, c)} verses here` : '');

    // the numbers after a book's name; adds one reading. prev: carrying on in the same book after ";"
    // cont: the chapter the reading before it ended in, when only a number follows, as in "Genesis 1-3; 5"
    function refs(b, from, cont) {
      const single = B.chapters(b) === 1, parts = []; let c = 0, v = 0, why = '', b2 = b;
      const start = i;
      for (let k = 0; !why; k++) {
        const x = num(b); if (!x) { if (k) why = 'something is missing after the comma'; break; }
        if (/^f/.test(x.half)) { why = '“ff” doesn’t say where the reading ends'; break; }
        let c1, v1;
        if (x.c != null) { c1 = x.c; v1 = x.v; }
        else if (x.v != null) { c1 = c || (single ? 1 : 0); v1 = x.v; if (!c1) { why = 'there is no chapter before the verse'; break; } }
        else if (k && v) {                                      // after a verse, a bare number is a verse of the same chapter
          c1 = c; v1 = x.n;
          if (v1 <= v) { why = `I can’t tell whether ${x.n} is a chapter or a verse`; break; }
          if (x.n === c + 1 && v1 <= B.verses(b, c) && !single) { why = `I can’t tell whether ${x.n} is chapter ${x.n} or verse ${x.n}`; break; }
        } else if (single && (x.n > 1 || /^ *(?:-|to\b|through\b|thru\b) *\d/i.test(rest()))) { c1 = 1; v1 = x.n; }
        else { c1 = x.n; v1 = 0; }
        if (x.n != null && !v1 && (k || cont != null) && (/^ *:(?!\d)/.test(rest()) || (/^ *\) *[a-z]/i.test(rest()) && !boxed()) || (cont != null && /^\. +[a-z]/i.test(rest())))) { why = `I can’t tell whether ${x.n} is a chapter or a number in the list`; break; }
        why = v1 ? whyV(b, c1, v1) : whyC(b, c1); if (why) break;
        const a = v1 ? B.start(b, c1) + v1 - 1 : B.start(b, c1); let z = v1 ? a : last(b, c1); c = c1; v = v1; b2 = b;
        const dash = rest().match(/^ *(?:-+|(?:to|through|thru)\b) */i);
        if (dash && /^(?:\d|ch|v|end\b|[a-z])/i.test(rest().slice(dash[0].length))) {
          const back = i; i += dash[0].length; let nb = null;
          if (eat(/^end\b(?: of (?:the )?chapter)?/i)) { z = last(b, c1); v = B.verses(b, c1); }
          else if ((nb = bookAt()) && nb.b != null) {            // Genesis 50 - Exodus 2
            if (nb.no && nb.no >= (v1 || c1) && nb.b - b > 1 && !(v1 && /^ .* $/.test(dash[0]))) { eat(/^[^;,|\t)\]]*/); why = `I can’t tell whether ${nb.no} is where it ends, or part of ${B.names[nb.b]}`; break; }
            if (cont != null && !k && (c1 <= cont || nb.b - b > 1)) { why = `I can’t tell whether ${c1} is a chapter or a number in the list`; break; }
            i += nb.len; const y = num(nb.b); b2 = nb.b;
            if (nb.b === b && !y) { why = 'the reading has no end'; break; }
            if (y && /^f/.test(y.half)) { why = '“ff” doesn’t say where the reading ends'; break; }
            const c2 = !y ? B.chapters(nb.b) : y.c ?? (B.chapters(nb.b) === 1 && y.n > 1 ? 1 : y.n), v2 = !y ? 0 : y.v ?? (B.chapters(nb.b) === 1 && y.n > 1 ? y.n : 0);
            why = v2 ? whyV(nb.b, c2, v2) : whyC(nb.b, c2); if (why) break;
            z = v2 ? B.start(nb.b, c2) + v2 - 1 : last(nb.b, c2); c = c2; v = v2;
          } else if (nb?.doubt && !/page/.test(nb.doubt)) { i += nb.len; why = `could be ${nb.doubt}`; break; }
          else {
            const y = num(b);
            if (!y) { i = back; }
            else {
              if (/^f/.test(y.half)) { why = '“ff” doesn’t say where the reading ends'; break; }
              const c2 = y.c ?? (y.v != null || v1 ? c1 : y.n), v2 = y.c != null ? y.v : y.v ?? (v1 ? y.n : 0);
              why = v2 ? whyV(b, c2, v2) : whyC(b, c2); if (why) break;
              z = v2 ? B.start(b, c2) + v2 - 1 : last(b, c2); c = c2; v = v2;
            }
          }
          if (z < a) { why = 'the end comes before the beginning'; break; }
        }
        if (/^[a-z]/i.test(rest())) { eat(/^[a-z\d]+/i); why = 'letters run into the number'; break; }
        if (parts.length && a <= parts.at(-1) && a >= parts.at(-2)) { why = 'part of it is there twice'; break; }
        if (parts.length && a === parts.at(-1) + 1) parts[parts.length - 1] = z; else parts.push(a, z);
        if (b2 !== b) break;
        // carry on after a comma, unless what follows is the next book
        const sep = rest().match(/^ *(?:,(?: *(?:and|&))?|and\b|&) */i); if (!sep) break;
        const keep = i; i += sep[0].length; const nx = bookAt();
        if (nx || !/^(?:(?:chapters?|chap|ch|verses?|vv|vs|v)\b\.? *)?\d/i.test(rest())) { i = keep; break; }
        if (/^\d+ +\d/.test(rest())) { i = keep; break; }
      }
      if (!why && /^ +\d/.test(rest()) && !bookAt2()) { eat(/^ +[\d:.,-]+/); why = 'I can’t tell how the numbers belong together'; }
      if (why) { eat(/^[\d:.,a-z-]*/i); flag(from, why); return; }
      if (i === start) return false;
      readings.push(parts); cur = { b: b2, c }; return true;
    }
    const boxed = () => /[(\[][^)\]]*$/.test(s.slice(0, i));   // inside brackets
    const bookAt2 = () => { const k = i; eat(/^ +/); const r = bookAt(); i = k; return r; };

    let had = 0, out = 0, box = false;                                    // box: a passage stood in brackets after a reading
    while (i < s.length) {
      if (readings.length > had) { if (out && boxed()) box = true; had = readings.length; }
      if (!boxed()) out = had;
      if (eat(/^[ .]+/)) continue;
      const semi = eat(/^(?:[;,/|+&\t()[\]:•·*-]|and\b)+/i);
      if (semi) { fresh = true; if (/[/|+\t()[\]:•·*-]/.test(semi[0])) cur = null; continue; }
      const from = i;
      // "(cf. John 10)" points to a passage; it doesn't set a reading, so it is kept as a note beside the day
      const see = rest().match(/^(?:cf|cp|compare|see(?: +also)?|also)\b[.:]? */i);
      if (see && /\d/.test(rest()) && (/^c/i.test(see[0]) || boxed() || (readings.length && /^see/i.test(see[0])))) {
        const inBox = boxed(), sure = inBox || (/^c/i.test(see[0]) && !/[,&+]|\band\b/i.test(rest().split(';')[0]));
        eat(inBox ? /^[^)\]]*/ : /^[^;]*/); cur = null; fresh = false;
        if (sure) words.push(s.slice(from, i).trim()); else bad.push({ t: s.slice(from, i).trim(), why: `“${see[0].trim()}” may only point to a passage, not set a reading` });
        continue;
      }
      if (i && /^[123]\. +[a-z]/i.test(rest()) && bookAt()?.b != null) { eat(/^[^;,|\t)\]]*/); flag(from, `I can’t tell whether “${s[from]}.” is a number in the list or part of the book’s name`); fresh = false; continue; }
      const bk = bookAt();
      if (bk?.doubt && /^\.? *\d/.test(rest().slice(bk.len))) { i += bk.len; eat(/^\.? *[\d:.,-]+/); flag(from, `could be ${bk.doubt}`); continue; }
      if (bk && bk.b != null) {
        const after = rest().slice(bk.len);
        if (/^\.? *(?:(?:chapters?|chap|ch|verses?|vv|vs|v)\b\.? *)?\d/i.test(after)) { i += bk.len; eat(/^\./); refs(bk.b, from); fresh = false; continue; }
        const to = after.match(/^ *(?:-+|to\b|through\b) *(?=[a-z1-3])/i);
        if (fresh && !bk.short && to) {                         // Obadiah - Jonah
          const back = i; i += bk.len + to[0].length; const e = bookAt();
          if (e && e.b != null && !e.short && e.b > bk.b) {
            i += e.len; let z = last(e.b, B.chapters(e.b)), why = '';
            const y = num(e.b); if (y) { const c2 = y.c ?? y.n, v2 = y.c != null ? y.v : 0; why = v2 ? whyV(e.b, c2, v2) : whyC(e.b, c2); if (!why) z = v2 ? B.start(e.b, c2) + v2 - 1 : last(e.b, c2); }
            if (why) flag(from, why); else { readings.push([B.start(bk.b, 1), z]); cur = { b: e.b }; } fresh = false; continue;
          }
          i = back;
        }
        if (fresh && !bk.short && /^\.? *(?:$|[;,/|+&\t()[\]]|and\b)/i.test(after)) { i += bk.len; eat(/^\./); readings.push([B.start(bk.b, 1), last(bk.b, B.chapters(bk.b))]); cur = { b: bk.b }; fresh = false; continue; }
        if (NUMWORD.test(after.trim())) { i += bk.len; eat(/^\.? *[a-z-]+(?: +[a-z-]+)?/i); flag(from, 'please write the numbers as digits'); fresh = false; continue; }
      }
      const amt = eat(AMOUNT); if (amt) { words.push(amt[0]); cur = null; fresh = false; continue; }
      if (/^\d/.test(rest())) {
        if (cur && fresh) { const b = cur.b, r = refs(b, from, cur.c ?? 0); fresh = false; if (r === false) { eat(/^\S+/); flag(from, 'I can’t read this'); } continue; }
        eat(/^[^\s;,]+/); const w = words.at(-1); if (w && s.slice(0, from).trimEnd().endsWith(w)) { words.pop(); bad.push({ t: `${w} ${s.slice(from, i)}`, why: `I don’t know “${w}”`, none: /^(?:19|20)\d\d\b/.test(s.slice(from, i)) }); } else { flag(from, 'there is no book’s name before the number'); bad.at(-1).none = true; } cur = null; fresh = false; continue;
      }
      const w = eat(/^[^\s;,/|+&\t()[\]:]+/); if (!w) { i++; continue; }
      if (new RegExp(`^${rxWd}$`, 'i').test(w[0].replace(/\.$/, '')) && (readings.length || words.length)) bad.push({ t: w[0], why: 'there may be two days on this line' });
      else if (/\d/.test(w[0])) bad.push({ t: w[0], why: 'I can’t read this' }); else words.push(w[0]);
      cur = null; fresh = false;
    }
    return { readings, words: words.join(' '), bad, box };
  }

  // ---------- the label at the start of a line: a week, a day, a weekday, a date ----------
  function head(line, numbered) {
    let s = line.replace(/^[\s\-•*·▪▢□☐☑✓✔–]+/, '').replace(/^\[[ x]?\]\s*/i, ''); const h = { any: false };
    const take = rx => { const m = s.match(rx); if (!m) return null; s = s.slice(m[0].length); h.any = true; return m; };
    const gap = () => { s = s.replace(/^[\s:.,;|)\-(]+/, ''); };
    for (let go = true, k = 0; go && k < 6; k++) {
      go = false; let m;
      if (h.week == null && (m = take(/^(?:week|wk)\b\.? *#? *(\d{1,3})\b(?: *of *\d+)?/i))) { h.week = +m[1]; go = true; }
      else if (h.n == null && (m = take(/^day\b\.? *#? *(\d{1,4})\b(?: *(?:of|\/) *\d+)?/i))) { h.n = +m[1]; go = true; }
      else if (h.wd == null && (m = take(new RegExp(`^${rxWd}\\b\\.?`, 'i')))) { h.wd = wdOf(m[1]); go = true; }
      else if (!h.dt && (m = take(/^(\d{4})-(\d{1,2})-(\d{1,2})\b/))) { h.dt = { y: +m[1], m: +m[2] - 1, d: +m[3] }; go = true; }
      else if (!h.dt && (m = take(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/:])/))) { h.dt = { a: +m[1], b: +m[2], y: m[3] ? +m[3] + (m[3].length < 4 ? 2000 : 0) : null }; go = true; }
      else if (!h.dt && (m = take(new RegExp(`^${rxMon}\\b\\.? *(\\d{1,2})(?:st|nd|rd|th)?(?!\\d|:\\d)(?:,? *(\\d{4})\\b)?`, 'i')))) { h.dt = { m: monOf(m[1]), d: +m[2], y: m[3] ? +m[3] : null }; go = true; }
      else if (!h.dt && (m = take(new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)? +${rxMon}\\b\\.?(?:,? *(\\d{4})\\b)?`, 'i')))) { h.dt = { m: monOf(m[2]), d: +m[1], y: m[3] ? +m[3] : null }; go = true; }
      else if (k === 0 && numbered && (m = take(/^(\d{1,3})(?=[\s.):\-,;])/))) { h.no = +m[1]; go = true; }
      if (go && h.dt && !h.range && (m = s.match(new RegExp(`^ *(?:-+|to\\b|through\\b) *(?:${rxWd}\\b\\.?,? *)?(?:${rxMon}\\b\\.? *|(\\d{1,2})\\/)?(\\d{1,2})(?:st|nd|rd|th)?(?:(?:,? *|\\/)\\d{4}|\\/\\d\\d)?(?=\\s*(?:$|[:,;)\\-|]|[A-Za-z]))`, 'i'))) && !/^\s*-\s*[1-3] +[a-z]/i.test(s)) { s = s.slice(m[0].length); h.range = true; h.end = m[3] ? { a: +m[3], b: +m[4] } : { m: m[2] ? monOf(m[2]) : null, d: +m[4] }; }
      if (go) gap();
    }
    h.rest = s; return h;
  }
const MEM = '(?:(?:scripture|bible) +)?(?:memor(?:y|ize|ise|ization|isation)\\b(?: +(?:verse|passage|scripture|text)s?)?|mem\\b\\.?(?: +verses?)?|mv\\b\\.?)(?: +(?:of|for) +the +(?:week|month))?\\s*[:\\-]?\\s*';
  const MEMO = new RegExp('^' + MEM, 'i'), MEMIN = new RegExp('(?:[\\s;,|/([:-])(' + MEM + ')', 'i');
  const MEMLETTER = 'could be a memory verse, or the letter Mem in Psalm 119', letterMem = (word, r) => /^mem\b/i.test(word) && r.length && at(r[0]).b === 18 && at(r[0]).c === 119;
  // a line's readings, with a memory verse on the same line kept apart: "Psalm 23; memory: John 3:16"
  function lineOf(t) {
    const m = t.match(MEMIN); if (!m) return passages(t);
    const k = m.index + m[0].length, p = passages(t.slice(0, m.index)), q = passages(t.slice(k)), word = m[1].trim(), odd = why => { const a = passages(t); a.bad.push({ t: word, why }); return a; };
    if (!q.readings.length && !q.bad.length) return q.words || !p.readings.length || /\bps(?:a|alms?)?\.? *119\b/i.test(t) ? passages(t) : odd('I can’t tell which passage is the memory verse');
    if (q.readings.length && letterMem(word, q.readings[0])) return odd(MEMLETTER);
    if (q.readings.length === 1 && !q.bad.length) return { ...p, m: q.readings[0], words: [p.words, q.words].filter(Boolean).join(' ') };
    p.bad.push({ t: t.slice(m.index).replace(/^[\s;,|/([:-]+/, ''), why: 'I can’t tell where the memory verse ends' }); return p;
  }
  const REST = /^(?:rest|catch[- ]?up|break|review|reflect(?:ion)?|day off|grace|no reading|off)\b/i;

  // a table with a column for every day: "Week, Monday, Tuesday, …"
  function cells(line) {
    if (line.includes('\t')) return line.split('\t').map(x => x.trim().replace(/^"(.*)"$/, '$1'));
    const out = []; let q = false, c = '';
    for (const ch of line) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(c.trim()); c = ''; } else c += ch; }
    out.push(c.trim()); return out;
  }
  function grid(rows) {
    const k = rows.findIndex(r => cells(r.raw).filter(c => new RegExp(`^(?:${rxWd}|day *\\d+)$`, 'i').test(c)).length >= 3); if (k < 0) return null;
    const cols = cells(rows[k].raw), out = rows.slice(0, k);
    out.push({ ...rows[k], aside: true });
    for (const r of rows.slice(k + 1)) {
      const cs = cells(r.raw); if (cs.length < 3) { out.push(r); continue; }
      const lead = [];
      cs.forEach((t, j) => {
        const c = cols[j] || '';
        if (new RegExp(`^(?:${rxWd}|day *\\d+)$`, 'i').test(c)) { if (t) out.push({ ...r, raw: `${c}: ${t}`, cell: true }); }
        else if (/memor|^(?:mem|mv)\b/i.test(c)) { if (t) out.push({ ...r, raw: `Memory verse: ${t}`, cell: true }); }
        else if (t) lead.push(/^\d+$/.test(t) && /week|wk/i.test(c) ? `Week ${t}` : t);
      });
      if (lead.length) { let at = out.length; while (at > 0 && out[at - 1].cell && out[at - 1].line === r.line) at--; out.splice(at, 0, { ...r, raw: lead.join(' ') }); }
    }
    return out;
  }

  // ---------- the whole list ----------
  // opts: { groups: a blank line parts the days, today: whole day number }
  function read(text, { groups = false, today = Math.floor(Date.now() / 864e5) } = {}) {
    let rows = String(text).split(/\r\n|\r|\n/).map((raw, k) => ({ raw: tidy(raw), line: k + 1, was: raw.trim() }));
    const blank = r => !r.raw.trim();
    const blocks = []; for (const r of rows) { if (blank(r)) { if (blocks.at(-1)?.length) blocks.push([]); } else { if (!blocks.length) blocks.push([]); blocks.at(-1).push(r); } }
    rows = grid(rows.filter(r => !blank(r))) || rows;
    for (const r of rows) if (/^\s*(?:page|pg\.?) *\d+(?: *(?:\/|of) *\d+)?\s*$|^\s*\d+ *\/ *\d+\s*$|^\s*\d+ of \d+\s*$/i.test(r.raw) && !/^\s*\d\d?\/\d\d?\s*$/.test(r.raw)) r.aside = true;   // page numbers
    const top = rows.find(r => !blank(r) && !r.aside);         // a table's heading row
    if (top && !/\d/.test(top.raw) && /\b(?:date|day|week|testament|ot|nt|readings?|passages?|scriptures?)\b/i.test(top.raw)) top.aside = true;
    const full = rows.filter(r => !blank(r) && !r.aside);
    // is it a numbered list? "1. Genesis 1", "2. Genesis 2"; a bare "1 John 3" doesn't count
    const lead = full.map(r => { const m = r.raw.match(/^\s*(\d{1,3})(?=([\s.):\-,;]))\2\s*(\S.*)?$/); return m && !/^\d{1,2}\/\d/.test(r.raw.trim()) && monOf0(m[3]) ? { n: +m[1], dot: m[2] !== ' ', rest: m[3] || '' } : null; });
    const ls = lead.filter(Boolean), steps = ls.slice(1).filter((x, k) => x.n === ls[k].n + 1 || (x.n === 1 && ls[k].n > 1)).length;
    const numbered = ls.length >= 3 && ls.length >= full.length * 0.5 && steps >= (ls.length - 1) * 0.8;
    const days = [], out = [], warns = []; let first = null, week = null, month = null, memo = null, cur = null, styled = 0, blk = null;
    const heads = new Map(full.map(r => [r, head(r.raw, numbered)]));
    const isDay = h => h.n != null || h.no != null || h.wd != null || (h.dt && !h.range);
    for (const h of heads.values()) if (isDay(h) || (h.week != null && h.rest)) styled++;
    // words above the first dated or numbered line are a letter or a title, even when they mention a passage
    const marked = h => isDay(h) || h.week != null || h.range, k1 = full.findIndex(r => marked(heads.get(r)));
    if (k1 > 0 && full.filter(r => marked(heads.get(r))).length >= 3) { const every = full.slice(k1).filter(r => marked(heads.get(r))).length >= (full.length - k1) * 0.9; for (const r of full.slice(0, k1)) if (passages(r.raw).words.split(/\s+/).filter(Boolean).length >= (every ? 1 : 4)) r.aside = r.note = true; }
    let labelled = styled >= 2 || (styled && full.length <= 2);
    if (styled === 1 && !labelled) {                            // "Day 1", with everything it holds on the lines below it
      const k = full.findIndex(r => isDay(heads.get(r))), h = k >= 0 && heads.get(full[k]), above = full.slice(0, Math.max(k, 0)).some(r => passages(r.raw).readings.length);
      if (h && !h.rest.trim() && !above) { labelled = true; warns.push('Only one day is marked, so every line under it belongs to that day.'); }
      else if (h && passages(h.rest).readings.length) warns.push('Only one line has a day on it, so I gave each of the other lines a day of its own.');
    }
    const put = d => { days.push(d); cur = d; return d; };
    const fill = (d, p, r) => { d.r.push(...p.readings); if (p.m) d.m = p.m; if (p.words) d.words = (d.words ? d.words + ' ' : '') + p.words; for (const b of p.bad) d.bad.push({ ...b, line: r.line }); if (!d.lines.includes(r.line)) d.lines.push(r.line); };
    const fresh = (h, r) => ({ n: h.n ?? h.no ?? null, week: h.week ?? week, wd: h.wd ?? null, dt: h.dt && !h.range ? h.dt : null, r: [], m: memo, words: '', bad: [], lines: [r.line], was: r.was, blk });
    // a new week, by its number or its dates: "Week 2", "Jan 10-16". Its memory verse belongs to all of its days.
    const block = h => { if (h.range || (h.week != null && h.week !== week)) { blk = { dt: h.range ? h.dt : null, end: h.end }; memo = null; } if (h.week != null) week = h.week; };
    let gap = true, boxes = 0;
    for (const r of rows) {
      if (blank(r)) { gap = true; if (groups && !labelled) cur = null; continue; }
      if (r.aside) { out.push(r); continue; }
      const h = heads.get(r); let m;
      if (((m = r.raw.trim().match(MEMO)) || (m = h.rest.match(MEMO))) && (/\d/.test(m.input) || m.input.slice(m[0].length).split(/\s+/).length < 4)) {
        const p = passages((m.input).slice(m[0].length)), letter = p.readings.length && letterMem(m[0], p.readings[0]), q = p.readings.length === 1 && p.readings[0], long = q && q.length === 2 && q[1] - q[0] > 11 && at(q[0]).v === 1 && at(q[1]).v === at(q[1]).n ? q[1] - q[0] + 1 : 0; if (h.week != null && h.week !== week) { block(h); cur = null; }
        if (isDay(h) && (letter || p.readings.length !== 1 || p.bad.length)) { const d = put(fresh(h, r)); d.r.push(...(letter ? p.readings : [])); d.bad.push({ t: letter ? m[0].trim() : m.input, line: r.line, why: letter ? MEMLETTER : 'I can’t tell where the memory verse ends' }); continue; }
        if (isDay(h)) cur = null;
        if (p.readings.length === 1 && !p.bad.length && !letter && !long) {
          memo = p.readings[0];
          if (blk) for (const d of days) if (d.blk === blk) d.m = memo;              // the verse belongs to its week, above or below the days
          out.push({ ...r, kind: 'memory', m: memo });
        } else out.push({ ...r, kind: 'memory', bad: true, why: long ? `That memory verse is a whole chapter, ${long} verses` : p.bad[0] ? `Memory verse: ${p.bad[0].t ? `“${p.bad[0].t}”: ` : ''}${p.bad[0].why}` : '' });
        continue;
      }
      if ((m = r.raw.trim().match(new RegExp(`^${rxMon}\\b\\.?,? *(\\d{4})?:?$`, 'i')))) { month = { m: monOf(m[1]), y: m[2] ? +m[2] : null }; out.push({ ...r, kind: 'heading' }); cur = null; continue; }
      if (h.no != null && month && !h.dt) { h.dt = { ...month, d: h.no }; h.no = null; }
      block(h);
      if (h.dt && h.range && !first) first = { ...h.dt, k: days.length };
      if (h.week != null && !isDay(h) && !h.rest) { out.push({ ...r, kind: 'heading' }); cur = null; continue; }
      const p = lineOf(h.rest); if (p.box) boxes++;
      if (p.m && !p.readings.length && !p.bad.length && !isDay(h)) { memo = p.m; if (blk) for (const d of days) if (d.blk === blk) d.m = memo; out.push({ ...r, kind: 'memory', m: memo }); continue; }
      if (h.no != null && h.no <= 3 && /^\d\s+[a-z]/i.test(r.raw.trim()) && B.find(h.no + (h.rest.match(/^[a-z]+/i) || [''])[0].toLowerCase()) >= 0) {
        const d = put(fresh(h, r)); d.bad.push({ t: r.was, line: r.line, why: `I can’t tell whether this is day ${h.no}, or the book ${h.no} ${h.rest.match(/^[a-z]+/i)[0]}` }); continue;
      }
      if (!numbered && !h.any && (m = r.raw.trim().match(/^([123])[.)] *([a-z]+)/i)) && B.find(m[1] + m[2].toLowerCase()) >= 0) {
        const d = put(fresh(h, r)); d.bad.push({ t: r.was, line: r.line, why: `I can’t tell whether “${m[1]}.” is a day or part of the book’s name` }); continue;
      }
      if (!p.readings.length && p.bad.every(b => b.none) && p.bad.length && !cur && !isDay(h) && (/\b20\d\d\b/.test(r.raw) || labelled)) { out.push(r); continue; }   // "2027 Reading Plan"
      const some = p.readings.length || p.bad.length;
      if (isDay(h) || (h.week != null && some)) { const d = fresh(h, r); if (h.week != null && !isDay(h)) d.unit = 'week'; if (!some && h.range && !h.rest) { out.push({ ...r, kind: 'heading' }); continue; } fill(put(d), p, r); }
      else if (h.range && !some) { out.push({ ...r, kind: 'heading' }); cur = null; }
      else if (labelled) {
        if (some && cur) fill(cur, p, r);
        else if (some) { const d = put(fresh(h, r)); fill(d, p, r); d.bad.push({ t: r.was, line: r.line, why: 'there is no day above this line' }); }
        else out.push(r);
      } else if (some) { if (groups && cur && !gap) fill(cur, p, r); else fill(put(fresh(h, r)), p, r); }
      else if (REST.test(h.rest) && days.length) fill(put(fresh(h, r)), p, r);
      else out.push(r);
      gap = false;
    }
    if (boxes) warns.push('Passages in brackets are counted as readings. If yours are only notes, take them out and paste the list again.');
    // words that follow the last week: a chart, a letter, a note. The other weeks show how many readings a week holds
    const bs = [...new Set(days.map(d => d.blk))], per0 = bs.map(b => days.filter(d => d.blk === b).length), usual = [...per0].sort((a, b) => a - b)[per0.length >> 1], z = per0.findIndex((n, k) => k > 2 && n > usual && bs.slice(k + 1).every(b => b.dt?.m != null && bs[k].dt?.m != null && (b.dt.m - bs[k].dt.m) * 31 + b.dt.d - bs[k].dt.d < 0 && bs[k].dt.m - b.dt.m < 12));
    if (z > 0 && per0.filter(n => n === usual).length >= z * 0.8 && !days.some(d => d.blk == null || d.dt || d.wd != null || d.n != null)) {
      const cut = days.splice(per0.slice(0, z).reduce((a, n) => a + n, 0) + usual), from1 = cut[0].lines[0]; let k = 0;
      for (const o of out) if (o.line >= from1) { delete o.kind; delete o.bad; }
      for (const d of cut) for (const l of d.lines) { const w = rows.find(r => r.line === l); if (w && !out.includes(w)) { out.push(w); k++; } } out.sort((a, b) => a.line - b.line);
      warns.push(`The plan holds ${usual} readings a week, so I took ${k === 1 ? 'the line' : `the ${k} lines`} after the last week’s ${usual} as notes. ${k === 1 ? 'It’s' : 'They’re'} under “Set aside” at the bottom.`);
    }
    // a line with a label but nothing on it, and nothing below it, is a day without a reading; say so
    for (const d of days) if (!d.r.length && !d.bad.length && d.words && !REST.test(d.words)) d.bad.push({ t: d.was, line: d.lines[0], why: 'I found no reading here' });

    // ---------- the calendar ----------
    const unit = days.length && days.every(d => d.unit === 'week') ? 'week' : 'day'; let kind = 'run', wk = 127, from = null;
    const blks = [...new Set(days.map(d => d.blk))].filter(b => b?.dt), nums = [...days.map(d => d.dt), ...blks.flatMap(b => [b.dt, b.end])].filter(d => d && d.a != null);
    const dmy = nums.some(d => d.a > 12) && !nums.some(d => d.b > 12);
    for (const d of nums) { d.m = (dmy ? d.b : d.a) - 1; d.d = dmy ? d.a : d.b; }
    if (nums.length && !nums.some(d => d.a > 12 || d.b > 12)) warns.push('Dates are read as month first, so 1/5 is January 5.');
    const dated = days.filter(d => d.dt);
    if (dated.length && dated.length === days.length) {
      for (const d of dated) if (!(d.dt.m >= 0 && d.dt.m < 12 && realDate(d.dt.y ?? 2028, d.dt.m, d.dt.d))) d.bad.push({ t: d.was, line: d.lines[0], why: 'that date doesn’t exist' });
      const place = y0 => { let y = y0, prev = null; return days.map(d => { if (d.dt.y) y = d.dt.y; else if (prev && d.dt.m < prev.m - 6) y++; prev = d.dt; return dayNo(y, d.dt.m, d.dt.d); }); };
      const lost = at => days.findIndex((d, k) => { const t = new Date(at[k] * 864e5); return t.getUTCMonth() !== d.dt.m || t.getUTCDate() !== d.dt.d; });
      const Y = new Date(today * 864e5).getUTCFullYear(); let best = null;
      for (const y of days[0].dt.y ? [days[0].dt.y] : [Y - 1, Y, Y + 1]) {
        const at = place(y), off = days.filter((d, k) => d.wd != null && new Date(at[k] * 864e5).getUTCDay() !== d.wd).length;
        const score = off * 1e6 + (at.at(-1) < today ? 1e5 : 0) + Math.abs(at[0] - today); if (!best || score < best.score) best = { at, off, score };
      }
      const no = lost(best.at);
      if (no >= 0) { const f = days[no].dt.m === 1 && days[no].dt.d === 29; warns.push(`${f ? `${new Date(best.at[no] * 864e5).getUTCFullYear()} has no February 29` : 'One of the dates doesn’t exist'}, so I left the dates out and the days follow one another. Pick a first day below.`); if (no) from = best.at[0]; }
      else if (best.at.every((x, k) => !k || x > best.at[k - 1])) { kind = 'dates'; days.forEach((d, k) => { d.at = best.at[k]; }); if (best.off) warns.push(`${best.off} date${best.off > 1 ? 's don’t' : ' doesn’t'} fall on the weekday written beside ${best.off > 1 ? 'them' : 'it'}.`); }
      else warns.push('The dates aren’t in order, so I left them out. Pick a first day below.');
    } else if (dated.length) warns.push('Only some days have dates, so I left the dates out. Pick a first day below.');
    let weeks = null;
    if (kind === 'run' && blks.length && days.every(d => d.blk?.dt && !d.dt && d.wd == null)) {
      const said = [...new Set(out.flatMap(o => o.was.match(/\b20\d\d\b/g) || []))], Y = new Date(today * 864e5).getUTCFullYear(), n = blks.map(b => days.filter(d => d.blk === b).length); let best = null;
      for (const y0 of blks[0].dt.y ? [blks[0].dt.y] : said.length ? said.map(Number) : [Y - 1, Y, Y + 1]) {
        let y = y0, prev = null; const w = blks.map((b, k) => { if (b.dt.y) y = b.dt.y; else if (prev && b.dt.m < prev.m - 6) y++; prev = b.dt; const a = dayNo(y, b.dt.m, b.dt.d), m = b.end.m ?? b.dt.m; return { a, z: dayNo(m < b.dt.m ? y + 1 : y, m, b.end.d), n: n[k] }; });
        const score = (w.at(-1).z < today ? 1e5 : 0) + Math.abs(w[0].a - today); if (!best || score < best.score) best = { w, score };
      }
      let w = best.w; const most = Math.max(...n);
      if (w.some((x, k) => k && x.a <= w[k - 1].z)) {           // pages photographed in another order: the dates say which week comes first
        const o = blks.map((b, k) => ({ b, k, d: b.dt.m * 31 + b.dt.d })).sort((x, y) => x.d - y.d); let y = +(said.sort()[0] ?? Y + (blks[0].dt.m * 31 + blks[0].dt.d < new Date(today * 864e5).getUTCMonth() * 31 ? 1 : 0));
        const v = o.map(({ b, k }) => { const m = b.end.m ?? b.dt.m; return { a: dayNo(y, b.dt.m, b.dt.d), z: dayNo(m < b.dt.m ? y + 1 : y, m, b.end.d), n: n[k] }; });
        if (v.every((x, k) => !k || x.a > v[k - 1].z)) { w = v; days.sort((x, y) => o.findIndex(q => q.b === x.blk) - o.findIndex(q => q.b === y.blk)); warns.push('The weeks weren’t in order in the list, so I sorted them by date.'); }
      }
      if (w.every((x, k) => x.z - x.a + 1 >= x.n && x.z - x.a < 31 && (!k || x.a > w[k - 1].z))) {
        kind = 'dates'; wk = most === 1 ? 127 : most < 6 ? 62 : most === 6 ? 126 : 127; spread(w, wk).forEach((x, k) => { days[k].at = x; });
        if (most > 1) { weeks = w; warns.push(`Each week has its own dates. I put its ${n.every(x => x === most) ? `${most} ` : ''}readings on ${most < 6 ? 'Monday to Friday, with the weekend to catch up' : most === 6 ? 'Monday to Saturday' : 'the days in order'}. Change the days below if that’s wrong.`); }
      } else { from = w[0].a; warns.push('The dates of the weeks don’t fit their readings, so I left them out and the days follow one another.'); }
    }
    if (kind === 'run' && unit === 'day' && days.length > 1 && days.every(d => d.wd != null)) {
      const set = [...new Set(days.map(d => d.wd))]; wk = set.reduce((s, d) => s | 1 << d, 0);
      const next = d => { do d = (d + 1) % 7; while (!(wk >> d & 1)); return d; };
      if (days.some((d, k) => k && d.wd !== next(days[k - 1].wd))) { wk = 127; warns.push('The weekdays aren’t in a steady order, so I left them out.'); }
    }
    // "Week 1" over five lines: Monday to Friday, unless the person says otherwise below
    const per = new Map(); for (const d of days) if (d.week != null) per.set(d.week, (per.get(d.week) || 0) + 1);
    const each = [...new Set([...per.values()].slice(0, -1))];
    if (kind === 'run' && unit === 'day' && wk === 127 && per.size > 1 && each.length === 1 && each[0] < 7 && each[0] > 1 && days.every(d => d.week != null && d.wd == null) && per.get(days.at(-1).week) <= each[0]) {
      wk = 0; for (let k = 1; k <= each[0]; k++) wk |= 1 << (k % 7);
      warns.push(`There are ${each[0]} readings a week, so I set them from Monday to ${WD[each[0] % 7].replace(/^./, c => c.toUpperCase())}. Change the days below if that’s wrong.`);
    }
    // the first day, if a week's heading gave it: "Week 1, Jan 4-8"
    if (kind === 'run' && first && first.k === 0) {
      if (first.a != null) { first.m = first.a - 1; first.d = first.b; }
      const Y = new Date(today * 864e5).getUTCFullYear(), at = (first.y ? [first.y] : [Y - 1, Y, Y + 1]).map(y => dayNo(y, first.m, first.d)).sort((a, b) => Math.abs(a - today) - Math.abs(b - today)); from = at[0];
    }
    const ns = days.map(d => d.n), jump = []; ns.forEach((n, k) => { if (k && n != null && ns[k - 1] != null && n !== ns[k - 1] + 1 && n !== 1) jump.push(`${ns[k - 1]} to ${n}`); });
    if (jump.length) warns.push(`The day numbers jump: ${jump.slice(0, 4).join(', ')}${jump.length > 4 ? ' and more' : ''}.`);
    if (month && !weeks && kind !== 'dates') warns.push('I couldn’t place the months on a calendar. Pick a first day below.');
    const title = out.find(r => !r.kind && (!r.aside || r.note) && r.line <= 3 && !/\d{1,2}[:/]\d/.test(r.raw) && r.was.length < 70);
    return { days, out, warns, unit, kind, wk, from, weeks, title: title ? title.was : '', canGroup: !labelled && blocks.filter(b => b.length > 1).length > 1, bad: days.filter(d => d.bad.length).length + out.filter(r => r.bad).length };
  }
  const monOf0 = s => !s || !new RegExp(`^${rxMon}\\b`, 'i').test(s);

  // ---------- a reading's name: "Genesis 1–3", "John 3:16–18, 21", "Genesis 50 – Exodus 2" ----------
  const at = i => { let b = 65; while (b && B.start(b, 1) > i) b--; let c = B.chapters(b); while (c > 1 && B.start(b, c) > i) c--; return { b, c, v: i - B.start(b, c) + 1, n: B.verses(b, c) }; };
  function label(r) {
    let out = '', pb = -1, pc = 0, pv = false;
    for (let k = 0; k < r.length; k += 2) {
      const a = at(r[k]), z = at(r[k + 1]), whole = a.v === 1 && z.v === z.n, one = B.chapters(a.b) === 1;
      const many = a.b === z.b && a.c !== z.c, book = a.b === 18 ? (many && whole ? 'Psalms' : 'Psalm') : B.names[a.b];
      let t;
      if (a.b !== z.b) t = `${book} ${a.c}${a.v > 1 ? ':' + a.v : ''} – ${z.b === 18 ? 'Psalm' : B.names[z.b]} ${z.c}${z.v < z.n ? ':' + z.v : ''}`;
      else if (whole && one) t = book;
      else if (whole) t = (a.b === pb ? '' : book + ' ') + (many ? `${a.c}–${z.c}` : a.c);
      else if (many) t = `${a.b === pb ? '' : book + ' '}${a.c}:${a.v}–${z.c}:${z.v}`;
      else t = `${a.b === pb ? '' : book + ' '}${a.b === pb && a.c === pc && pv ? '' : a.c + ':'}${a.v}${z.v > a.v ? '–' + z.v : ''}`;
      out += (k ? ', ' : '') + t; pb = a.b === z.b ? a.b : -1; pc = z.c; pv = !whole;
    }
    return out;
  }

  // ---------- a line that was broken in two, as a narrow column does: "MEMORY VERSE: MATT." and "5:1-2" under it ----------
  function mend(text) {
    const L = String(text).split(/\r\n|\r|\n/), out = [], ok = t => { const p = lineOf(tidy(t).replace(/^[\s\-•*·▪]+/, '').replace(MEMO, '')); return !p.words && !p.bad.length && p.readings.length > 0; }, tails = L.filter(l => /[,;]\s*$/.test(l)).length < L.length * 0.2;
    for (let k = 0; k < L.length; k++) {
      const l = L[k].trim(), n = k + 1 < L.length && !L[k + 1].trim() ? k + 2 : k + 1, nx = (L[n] || '').trim(), s = tidy(l).trim();
      const memo = s.match(MEMO)?.[0].length === s.length, cut = /\d\s*[-–—,;:]$/.test(l) && /^\d/.test(nx), on = tails && /\d\s*[,;]$/.test(l) && /^(?:[1-3] ?)?[a-z]/i.test(nx), open = !/\d$/.test(s) && s.length < 60;
      if (l && nx && !/^\d+\s*(?:\/|of\b)/.test(nx) && (memo ? ok(nx) : (on || ((cut || open) && !ok(nx))) && !head(tidy(nx), false).any && ok(l + ' ' + nx))) { L[n] = l + (cut && !on && !/[,;]$/.test(l) ? '' : ' ') + nx; k = n - 1; continue; }
      out.push(L[k]);
    }
    return out.join('\n');
  }

  // ---------- a likely slip: what the line may have meant, for the reader to tap or leave ----------
  const LIKE = B.names.map(n => { const m = n.match(/^([123]) (.*)$/); return { n, no: m ? +m[1] : 0, k: (m ? m[2] : n).toLowerCase().replace(/[^a-z]/g, '') }; });
  function far(a, b) { let p = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; }
  function likely(line) {
    const s = tidy(line), was = lineOf(s.replace(MEMO, '')).bad.length, out = [], add = t => { if (t !== s && !out.includes(t) && lineOf(head(t, false).rest.replace(MEMO, '')).bad.length < Math.max(1, was)) out.push(t); };
    for (const b of lineOf(head(s, false).rest.replace(MEMO, '')).bad) {
      const v = b.why.match(/has (\d+) (?:verses here|chapters)$/), m = b.t.match(/^([123] *)?([a-z][a-z ]*?)\.? +\d/i);
      if (v) { const t = b.t.replace(/(-\s*)(\d+)$/, (_, d, n) => +n > +v[1] ? d + v[1] : d + n); if (t !== b.t) add(s.replace(b.t, t)); }
      else if (m) { const k = m[2].toLowerCase().replace(/[^a-z]/g, ''), no = m[1] ? +m[1] : 0, max = k.length > 5 ? 2 : k.length > 3 ? 1 : 0;
        LIKE.map(x => ({ x, d: far(k, x.k) })).filter(({ x, d }) => d <= max && (no ? x.no === no : d || x.no)).sort((a, b) => a.d - b.d).filter((q, _, a) => q.d === a[0].d).slice(0, 3)
          .forEach(({ x }) => add(s.replace(new RegExp(`(?:(?:^|(?<=[\\s-]))[l|!] +)?${(m[1] || '') + m[2]}`), x.n))); }
    }
    return out.slice(0, 3);
  }
  return { read, passages, label, at, likely, mend };
}

// =============== part 2: following plans ===============
// A plan: { id, src or days, name, start, wk (weekdays it runs on), unit, off (whole days its own dates have moved), skip, done, part }
// "done" holds one mark per reading, named by the reading itself, so a plan keeps its ticks when its days are cut differently.
const dow = n => (n + 4) % 7, bits = w => { let k = 0; for (; w; w &= w - 1) k++; return k; };
// the days a week's readings fall on: its reading days first, and any others only when there aren't enough of those
export const spread = (weeks, wk) => weeks.flatMap(({ a, z, n }) => { const all = Array.from({ length: z - a + 1 }, (_, k) => a + k), on = all.filter(d => wk >> dow(d) & 1); return [...on, ...all.filter(d => !on.includes(d))].slice(0, n).sort((x, y) => x - y); });
export function onDays(start, wk, d) { const b = bits(wk) || 7; if (!bits(wk)) wk = 127; let day = start + Math.floor(d / b) * 7, left = d % b; for (;; day++) if (wk >> dow(day) & 1 && left-- === 0) return day; }

import { toCode, fromCode, findCode } from './planlink.js';
import { GROUPS, fromWhere } from './readyplans.js';
export function initPlans(App, { S, PLANS, readSet, save, refresh, today, dayNum, dayKey, uid, chime, listen }) {
  const { BOOKS, CH, bookCh, chOf, bColor, vb, ref, esc, chRef, toast } = App;
  const P = makePlanReader({ names: BOOKS, find: App.bookKey, chapters: b => bookCh[b].length, verses: (b, c) => CH[bookCh[b][c - 1]].n, start: (b, c) => CH[bookCh[b][c - 1]].s });
  const now = () => dayNum(today());
  const fmt = (n, long) => new Date(n * 864e5).toLocaleDateString('en-US', { weekday: long ? 'long' : 'short', month: long ? 'long' : 'short', day: 'numeric', timeZone: 'UTC', ...(dayKey(n).slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) });

  // the one plan of earlier versions becomes the first of several; the old copy stays where it was, so going back loses nothing
  const chapterKey = ci => `${CH[ci].s.toString(36)}-${(CH[ci].s + CH[ci].n - 1).toString(36)}`;
  function adopt(old) { return old && PLANS[old.id]?.ch ? [{ id: uid(), src: old.id, start: old.start, wk: 127, done: (Array.isArray(old.done) ? old.done : PLANS[old.id].ch.filter(ci => readSet.has(ci))).map(chapterKey) }] : []; }
  if (!Array.isArray(S.plans)) S.plans = adopt(S.plan);
  S.plans = S.plans.filter(p => p && (p.days || PLANS[p.src]));

  // ---------- a plan worked out: its days, its readings, and which chapters each one touches ----------
  const cache = new Map();
  function work(p) {
    const tag = `${p.src || ''}|${p.days?.length || ''}|${p.start}|${p.wk}|${p.off || 0}`, had = cache.get(p.id); if (had && had.tag === tag && had.of === (p.days || p.src)) return had;
    const seen = new Map(), byCh = new Map(), days = [];
    const src = p.days || PLANS[p.src].list || PLANS[p.src].split.map(l => ({ r: l.map(ci => [CH[ci].s, CH[ci].s + CH[ci].n - 1]) }));
    src.forEach((d, k) => {
      const it = d.r.map(r => {
        let key = r.map(x => x.toString(36)).join('-'); const n = seen.get(key) || 0; seen.set(key, n + 1); if (n) key += '~' + n;
        const ch = [], full = [];
        for (let j = 0; j < r.length; j += 2) for (let ci = chOf[r[j]]; ci <= chOf[r[j + 1]]; ci++) { if (!ch.includes(ci)) ch.push(ci); if (r[j] <= CH[ci].s && r[j + 1] >= CH[ci].s + CH[ci].n - 1) full.push(ci); }
        const o = { key, r, d: k, ch, full, n: r.reduce((s, x, j) => j % 2 ? s + x + 1 : s - x, 0), name: P.label(r) };
        for (const ci of ch) (byCh.get(ci) || byCh.set(ci, []).get(ci)).push(o); return o;
      });
      days.push({ ...d, it });
    });
    const at = days.map((d, k) => d.at != null ? d.at + (p.off || 0) : p.unit === 'week' ? dayNum(p.start) + 7 * k : onDays(dayNum(p.start), p.wk ?? 127, k));
    const w = { tag, of: p.days || p.src, days, at, byCh, total: days.reduce((s, d) => s + d.it.length, 0), chapters: !p.days && (!PLANS[p.src].list || !!PLANS[p.src].whole) };
    cache.set(p.id, w); return w;
  }
  const nameOf = p => p.name || PLANS[p.src]?.n || 'Reading plan';
  function state(p) {
    const w = work(p), have = new Set(p.done), t = now(), n = w.days.length; let idx = -1; while (idx + 1 < n && w.at[idx + 1] <= t) idx++;
    let open = p.skip || 0; while (open < n && !w.days[open].it.some(x => !have.has(x.key))) open++;
    return { w, have, idx, open, n, done: w.days.reduce((s, d) => s + d.it.filter(x => have.has(x.key)).length, 0), over: open >= n };
  }

  // ---------- ticking off ----------
  const lit = ci => { readSet.add(ci); S.rc ||= {}; S.rc[ci] = (S.rc[ci] || 0) + 1; };
  // a chapter stays read as long as any plan still has it ticked
  const held = ci => S.plans.some(p => covered(p, ci) || (work(p).byCh.get(ci) || []).some(x => x.full.includes(ci) && p.part?.[x.key]?.includes(ci)));
  const dim = ci => { S.rc ||= {}; if ((S.rc[ci] = Math.max((S.rc[ci] || 1) - 1, held(ci) ? 1 : 0)) <= 0) { delete S.rc[ci]; readSet.delete(ci); } };
  const dayRead = () => { const d = today(); if (!S.days.includes(d)) S.days.push(d); };
  // is every verse of a chapter inside the readings ticked so far?
  function covered(p, ci) {
    const have = new Set(p.done), C = CH[ci], spans = [];
    for (const x of work(p).byCh.get(ci) || []) if (have.has(x.key)) for (let j = 0; j < x.r.length; j += 2) spans.push([x.r[j], x.r[j + 1]]);
    let to = C.s; for (const [a, z] of spans.sort((a, b) => a[0] - b[0])) if (a <= to) to = Math.max(to, z + 1); return to >= C.s + C.n;
  }
  function tick(p, x, on) {
    const was = x.ch.map(ci => covered(p, ci)), had = p.part?.[x.key] || [], set = new Set(p.done); if (set.has(x.key) === on) return;
    if (on) set.add(x.key); else set.delete(x.key); p.done = [...set]; if (p.part) delete p.part[x.key];
    x.ch.forEach((ci, k) => { const whole = x.full.includes(ci), is = covered(p, ci); if (on ? (whole && !had.includes(ci)) || (is && !was[k] && !whole) : whole || (was[k] && !is)) (on ? lit : dim)(ci); });
    if (on) dayRead();
  }
  let from = null;                                              // the reading that was opened from a plan, while its chapters are on the page
  App.on('select', ({ i }) => { if (from && !from.x.ch.includes(chOf[i])) from = null; });
  const part = (p, x, ci) => !!p.part?.[x.key]?.includes(ci);
  const mine = ci => { if (!from) return null; const p = S.plans.find(q => q.id === from.id), x = p && work(p).days[from.x.d]?.it.find(y => y.key === from.x.key); return x && x.ch.includes(ci) ? { p, x } : null; };
  function reached(p, x, ci) {                                  // a reading of several chapters is done when the last of them is
    if (x.ch.length === 1) { p.done = [...new Set([...p.done, x.key])]; return; }
    p.part ||= {}; const l = p.part[x.key] ||= []; if (!l.includes(ci)) l.push(ci);
    if (x.ch.every(c => l.includes(c))) { delete p.part[x.key]; p.done = [...new Set([...p.done, x.key])]; }
  }
  function isRead(ci) {
    const m = mine(ci); if (m) return m.p.done.includes(m.x.key) || part(m.p, m.x, ci);
    if (!readSet.has(ci)) return false;
    return S.plans.every(p => {
      const w = work(p), have = new Set(p.done), all = (w.byCh.get(ci) || []).filter(x => x.d >= (p.skip || 0) || have.has(x.key)), open = all.filter(x => !have.has(x.key) && !part(p, x, ci));
      return !open.length || (open.length < all.length && w.at[open[0].d] > now());
    });
  }
  // this chapter of this reading is read; whole chapters count everywhere, a passage only here
  function reading(p, x, ci) {
    if (x.full.includes(ci)) {
      lit(ci); dayRead(); reached(p, x, ci);
      for (const q of S.plans) if (q !== p) next(q, ci);
    } else {
      const was = covered(p, ci); reached(p, x, ci); dayRead();
      for (const c of x.ch) if (!x.full.includes(c) && covered(p, c) && !(c === ci && was)) lit(c);
    }
  }
  function next(p, ci) { const have = new Set(p.done), open = (work(p).byCh.get(ci) || []).filter(x => !have.has(x.key) && !part(p, x, ci) && x.d >= (p.skip || 0)); for (const x of open) if (x.d === open[0].d) reached(p, x, ci); }
  // "Mark read" on the page, or a chapter heard to its end
  function mark(ci, on = true) {
    const m = mine(ci);
    if (m) {
      if (on) reading(m.p, m.x, ci);
      else {
        const { p, x } = m, was = covered(p, ci);
        if (p.done.includes(x.key)) { p.done = p.done.filter(k => k !== x.key); if (x.ch.length > 1) (p.part ||= {})[x.key] = x.ch.filter(c => c !== ci); } else if (p.part?.[x.key]) p.part[x.key] = p.part[x.key].filter(c => c !== ci);
        if (x.full.includes(ci) || (was && !covered(p, ci))) dim(ci);
      }
      return m.x.full.includes(ci) ? chRef(ci) : m.x.name;
    }
    for (const p of S.plans) {
      const w = work(p), have = new Set(p.done), all = w.byCh.get(ci) || [];
      if (on) next(p, ci);
      else { const x = all.filter(x => have.has(x.key) || part(p, x, ci)).at(-1); if (x) { p.done = p.done.filter(k => k !== x.key); if (p.part?.[x.key]) p.part[x.key] = p.part[x.key].filter(c => c !== ci); else if (x.ch.length > 1) (p.part ||= {})[x.key] = x.ch.filter(c => c !== ci); } }
    }
    if (on) { lit(ci); dayRead(); } else { readSet.delete(ci); if (S.rc) delete S.rc[ci]; }
    return chRef(ci);
  }

  // ---------- the calendar: moving on without fuss ----------
  function moveTo(p) {                                          // the first open day becomes today, or its next reading day
    const { w, open } = state(p), t = now(); if (open >= w.days.length) return;
    if (w.days[0].at != null) { p.off = (p.off || 0) + t - w.at[open]; return; }
    if (p.unit === 'week') { p.start = dayKey(t - 7 * open); return; }
    const wk = p.wk || 127; let d = onDays(t, wk, 0); for (let k = open; k > 0;) if (wk >> dow(--d) & 1) k--; p.start = dayKey(d);
  }

  // ---------- the panel ----------
  let view = null, peek = {}, sure = false;                      // view: null, { k: 'add' }, { k: 'check', … }, { k: 'plan', id, page }
  const again = keep => App.renderSide({ keepScroll: keep !== false });
  const row = (p, x, on) => `<div class="pr1"><button class="ck${on ? ' on' : ''}" data-act="tick" data-p="${p.id}" data-k="${esc(x.key)}" aria-pressed="${on}" aria-label="${on ? 'Read' : 'Mark read'}: ${esc(x.name)}">${on ? '✓' : ''}</button><button class="li" data-act="open" data-p="${p.id}" data-k="${esc(x.key)}"><span>${esc(x.name)}</span><small>${x.n} verse${x.n === 1 ? '' : 's'}</small></button></div>`;
  const dayName = (d, k) => [d.w != null ? `Week ${d.w}` : '', d.n != null ? `Day ${d.n}` : ''].filter(Boolean).join(', ') || `Day ${k + 1}`;
  const extras = d => `${d.m ? `<button class="li memo" data-i="${d.m[0]}"><span>Memory verse</span><small>${esc(P.label(d.m))}</small></button>` : ''}${d.x ? `<p class="px">Not understood in your list: “${esc(d.x)}”</p>` : ''}${d.t ? `<p class="px">${esc(d.t)}</p>` : ''}`;
  function card(p) {
    const st = state(p), { w, have, idx, open, n } = st, home = Math.max(0, Math.min(open, Math.max(idx, 0), n - 1)), k = Math.max(0, Math.min(n - 1, peek[p.id] ?? home)), d = w.days[k], unit = p.unit === 'week' ? 'Week' : 'Day';
    const todo = d.it.some(x => !have.has(x.key)), late = open < idx, isToday = p.unit === 'week' ? k === idx : w.at[k] === now();
    const when = isToday ? (p.unit === 'week' ? 'this week' : 'today') : fmt(w.at[k]);
    const status = st.over ? (st.done < w.total ? 'Finished' : 'All read') : idx < 0 ? `Starts ${fmt(w.at[0])}` : open > idx ? 'Up to date' : '';
    return `<div class="today" data-plan-card="${p.id}">
      <div class="plh"><button class="pn" data-act="plan" data-p="${p.id}">${esc(nameOf(p))} <i>›</i></button><small>${status}</small></div>
      <div class="pd"><button class="ib" data-act="peek" data-p="${p.id}" data-by="-1" aria-label="The day before"${k ? '' : ' disabled'}>‹</button><span><b>${unit} ${k + 1} of ${n}</b><small>${esc(when)}</small></span><button class="ib" data-act="peek" data-p="${p.id}" data-by="1" aria-label="The next day"${k < n - 1 ? '' : ' disabled'}>›</button></div>
      ${d.it.map(x => row(p, x, have.has(x.key))).join('') || (d.x ? '' : '<p class="px">No reading this day.</p>')}${extras(d)}
      <div class="plc">${todo ? `<button class="chip gold" data-act="readDay" data-p="${p.id}" data-d="${k}">Read</button><button class="chip" data-act="hearDay" data-p="${p.id}" data-d="${k}">Listen</button>` : ''}${d.it.length ? `<button class="chip" data-act="glow" data-p="${p.id}" data-d="${k}">Show on the sphere</button>` : ''}</div>
      ${late && !st.over ? `<div class="late"><span>${isToday ? `Your place is ${unit.toLowerCase()} ${open + 1}.` : `By the calendar, today is ${unit.toLowerCase()} ${idx + 1}.`}</span><button class="chip" data-act="move" data-p="${p.id}">Move the dates</button><button class="chip" data-act="skip" data-p="${p.id}">Go to today’s</button></div>` : ''}
      <div class="bar" style="margin-top:12px"><i style="width:${w.total ? st.done / w.total * 100 : 0}%"></i></div><small class="plt">${st.done.toLocaleString()} of ${w.total.toLocaleString()} ${w.chapters ? 'chapters' : 'readings'}</small></div>`;
  }
  const FEW = ['four', 'year', 'gospels', 'psalms'], follows = k => S.plans.some(p => p.src === k);
  const item = k => `<button class="li" data-plan="${k}"><span>${esc(PLANS[k].n)}<span class="sub">${esc(PLANS[k].sub)}</span></span><small>${follows(k) ? 'Following' : `${PLANS[k].days} days`}</small></button>`;
  const startList = () => FEW.filter(k => !follows(k)).map(item).join('') + `<button class="li" data-act="all"><span>All ${Object.keys(PLANS).length} ready-made plans<span class="sub">From a week to two years</span></span><small>›</small></button>`;
  const allPage = page => page('Ready-made plans', `<p class="empty" style="margin:10px 0">Tap one to see its days before you start. You can follow several at once.</p>${GROUPS.map(([t, ks]) => `<div class="sec"><span><b>${t}</b></span></div>${ks.split(' ').map(item).join('')}`).join('')}`);
  // one ready-made plan, looked at before it starts
  function readyPage(page) {
    const v = view, k = v.src, p = v.p, w = work(p), n = w.days.length, all = v.all || n <= 40, tot = w.days.reduce((s, d) => s + d.it.reduce((t, x) => t + x.n, 0), 0), per = Math.round(tot / n);
    return page(PLANS[k].n, `<p class="sum">${esc(PLANS[k].sub)}. <b>${n.toLocaleString()} days</b>, about ${per} verses a day. It ends ${esc(fmt(w.at[n - 1], true))}.</p>
      ${follows(k) ? '<p class="px">You’re already following this plan. Starting it again adds a second copy.</p>' : ''}
      <div class="sec"><span><b>First day</b></span></div><input class="fin" id="pReady" type="date" value="${dayKey(w.at[0])}" aria-label="First day" style="margin-top:0">
      <div class="sec"><span><b>Reading days</b></span></div>${week(p.wk)}
      <div class="plc" style="margin:16px 0 4px"><button class="chip gold" data-act="keepReady">Start this plan</button></div>
      <p class="credit">${esc(fromWhere(k))}</p>
      <div class="sec"><span><b>${all ? 'Every day' : 'The first 30 days'}</b></span></div><ul class="all">${w.days.slice(0, all ? n : 30).map((d, j) => `<li><small>Day ${j + 1} · ${esc(fmt(w.at[j]))}</small>${esc(spans(d))}</li>`).join('')}</ul>
      ${all ? '' : `<button class="chip" data-act="every" style="margin-top:12px">Show all ${n.toLocaleString()} days</button>`}`, () => {});
  }
  // chapters that follow one another are written as one: "Genesis 1–4"
  const spans = d => { const out = []; for (const x of d.it) { const l = out.at(-1), r = x.r; if (l && r.length === 2 && r[0] === l[1] + 1 && CH[chOf[l[0]]].b === CH[chOf[r[1]]].b && whole(x) && l.w) l[1] = r[1]; else out.push(Object.assign([...r], { w: whole(x) })); } return out.map(P.label).join('; '); };
  const whole = x => x.full.length === x.ch.length;
  const own = `<button class="li" data-act="own"><span>Add your own plan<span class="sub">From photos, a PDF, a spreadsheet or a list</span></span><small>＋</small></button>`;
  const week = (wk, id) => `<div class="wk" role="group" aria-label="Days of the week">${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, k) => `<button class="chip${wk >> k & 1 ? ' on' : ''}" data-act="wk" data-w="${k}"${id ? ` data-p="${id}"` : ''} aria-pressed="${!!(wk >> k & 1)}" aria-label="${d}">${d.slice(0, 2)}</button>`).join('')}</div>`;

  function render(top, foot, tabs) {
    const back = () => { view = view?.k === 'check' ? { k: 'own', text: view.text } : view?.k === 'ready' ? view.from : /^(?:own|all)$/.test(view?.k) && S.plans.length ? { k: 'add' } : null; if (view?.k !== 'own') noPics(); sure = false; App.renderSide(); };
    const page = (title, html, after) => ({ grp: 'Reading plan', title, tabs, back, html, after });
    if (view?.k === 'add') return page('Add a plan', `<div style="margin-top:8px">${own}${startList()}</div>`);
    if (view?.k === 'all') return allPage(page);
    if (view?.k === 'ready') return readyPage(page);
    if (view?.k === 'own') return ownPage(page);
    if (view?.k === 'gift') return giftPage(view.p, page);
    if (view?.k === 'check') return checkPage(page);
    if (view?.k === 'plan') { const p = S.plans.find(q => q.id === view.id); if (p) return planPage(p, page); view = null; }
    return { grp: 'My path', title: 'Reading plan', tabs, html: (S.plans.length ? S.plans.map(card).join('') + '<button class="chip" data-act="add" style="margin-top:14px">＋ Add another plan</button>' + top : top + `<div class="sec"><span><b>Start a plan</b> · each day’s reading lights up as you go</span></div>${startList()}${own}`) + foot };
  }

  // ---------- your own plan: a list, a file or photos ----------
  let pics = [], pic = 0; const noPics = () => { for (const p of pics) URL.revokeObjectURL(p.url); pics = []; pic = 0; };
  const HOW = [
    ['From a printed page or a photo', `<ol><li>Take a clear photo of each page, straight on, in good light.</li><li>Tap <b>Open a file or photos</b> and choose them all.</li><li>Press and hold on a word in the photo. Drag the ends to cover one column, then tap <b>Copy</b>.</li><li>Tap <b>Add what I copied</b>, then do the next column or page.</li><li>Tap <b>Check it</b>.</li></ol><p>If the words don’t light up, open the photo in your phone’s Photos app and copy them there. An iPhone from 2018 or newer can do this, and so can most other new phones.</p><p>On an iPhone you can also skip the photo. Tap the empty box twice, choose <b>AutoFill</b>, then <b>Scan Text</b>, and point the camera at the page.</p>`],
    ['From a PDF, Word file or spreadsheet', `<ol><li>Save the file on this device.</li><li>Tap <b>Open a file or photos</b> and choose it.</li><li>Look over what was read, and fix any line it asks about.</li></ol><p>It opens PDF, Word (.docx), Excel (.xlsx), LibreOffice (.odt, .ods), CSV and text files. For anything else, copy the list and paste it.</p>`],
    ['From a website, an email or a plan’s link', '<p>Copy the list, or the link someone shared from Bible Sphere, and paste it in the box.</p>'],
    ['What the list can look like', `<p>One reading to a line works best. Any of these is fine:</p><p class="eg">Jan 1: Genesis 1-3; Matthew 1<br>Week 2, Monday: Luke 5:27-39<br>Day 12 Psalms 23, 24<br>1 John 2</p><p>A week’s heading, like “January 10-16”, can stand above its readings. Memory verses are kept with their week: “Memory verse: John 3:16”.</p>`],
    ['More than one plan', '<p>There’s no limit. Each one keeps its own dates and check marks, and a chapter you read counts in every plan that has it.</p>'],
  ];
  function ownPage(page) {
    const n = pics.length, q = pics[pic];
    return page('Your own plan', `<p class="empty" style="margin:10px 0">Bring in a reading plan from your church, a book or a friend. You’ll see every day and can fix anything before it starts.</p>
      ${view.note ? `<p class="px said" role="status">${esc(view.note)}</p>` : ''}
      <div class="plc"><label class="chip${n ? '' : ' gold'}" for="pFile">${n ? 'Add more photos' : 'Open a file or photos'}</label><input type="file" id="pFile" class="sr" multiple accept="image/*,.pdf,.docx,.xlsx,.ods,.odt,.csv,.tsv,.txt,.md,application/pdf,text/plain,text/csv"></div>
      ${n ? `<div class="pics"><div class="sec"><span><b>Photo ${pic + 1} of ${n}</b></span><span><button class="ib" data-act="pic" data-by="-1" aria-label="The photo before"${pic ? '' : ' disabled'}>‹</button><button class="ib" data-act="pic" data-by="1" aria-label="The next photo"${pic < n - 1 ? '' : ' disabled'}>›</button></span></div>
      <p class="px">Press and hold on a word, drag the ends over one column, and tap Copy. Then tap the button below the photo.</p>
      ${q.bad ? '<p class="px said">This browser can’t show that photo. Open it in your photo app, copy the words there, and come back.</p>' : `<img src="${q.url}" alt="Photo ${pic + 1} of the plan" draggable="false">`}
      <div class="plc"><button class="chip gold" data-act="paste">Add what I copied</button><button class="chip" data-act="unpic">Put the photos away</button></div></div>` : ''}
      <div class="sec"><span><b>The list</b>${n ? ' · each part you add goes at the end' : ' · or paste it here'}</span></div>
      <textarea class="fin pl" id="pText" placeholder="Jan 1: Genesis 1-2; Matthew 1&#10;Jan 2: Genesis 3-5; Matthew 2" aria-label="Your list of readings" spellcheck="false" autocapitalize="off">${esc(view.text || '')}</textarea>
      <div class="plc"><button class="chip${(view.text || '').trim() || !n ? ' gold' : ''}" data-act="check">Check it</button></div>
      <p class="credit">Files and photos are opened right here on your device. They aren’t sent anywhere.</p>
      <div class="sec"><span><b>How to</b></span></div><div class="how">${HOW.map(([t, h]) => `<details><summary>${t}</summary>${h}</details>`).join('')}</div>`);
  }
  // files a person chose: photos are shown to copy from, anything else is read here
  async function opened(files) {
    const list = [...files], ph = [], doc = []; if (!list.length) return; const F = await import('./planfile.js').catch(() => null);
    if (!F) { say('The file reader couldn’t load. Check your connection and try again.'); return; }
    for (const f of list) (F.isPhoto(f) ? ph : doc).push(f);
    if (view?.k !== 'own') view = { k: 'own', text: view?.text || '' };
    if (ph.length) { if (!pics.length) pic = 0; else pic = pics.length; for (const f of ph.slice(0, 30)) pics.push({ url: URL.createObjectURL(f) }); view.note = ''; }
    if (doc.length) {
      toast('Reading your file'); const mine = view, parts = [], count = t => P.read(t, { today: now() }).days.reduce((n, d) => n + d.r.length, 0);
      try { for (const f of doc) parts.push(await F.readPlanFile(f, count)); } catch (e) { if (view === mine) say(e?.say || 'That file couldn’t be opened. Copy the list and paste it here instead.'); return; }
      if (view !== mine) return;
      const x = [(mine.text || '').trim(), ...parts].filter(Boolean).join('\n\n');
      if (!ph.length && !pics.length) { look(P.mend(x), { name: undefined }); if (!view.name) view.name = doc[0].name.replace(/\.[a-z\d]+$/i, '').slice(0, 60); } else mine.text = x;
    }
    App.renderSide(); again();
  }
  const say = t => { if (view?.k === 'own') { view.note = t; again(); } else toast(t); };
  async function pasteIn() {
    let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) { /* not allowed here */ }
    const box = document.querySelector('#pText'); if (view?.k !== 'own' || !box) return;
    if (!t.trim()) { toast('Press and hold in the box below, then tap Paste'); box.focus(); box.setSelectionRange(box.value.length, box.value.length); return; }
    if (box.value.includes(t.trim())) { toast('Those words are already in the list'); return; }
    view.text = (box.value.trim() ? box.value.trimEnd() + '\n\n' : '') + t.trim() + '\n'; const n = P.read(P.mend(view.text), { today: now() }).days.reduce((s, d) => s + d.r.length, 0);
    again(); toast(n ? `Added. ${n.toLocaleString()} reading${n === 1 ? '' : 's'} so far` : 'Added. No readings found in it yet'); const b = document.querySelector('#pText'); if (b) b.scrollTop = b.scrollHeight;
  }

  // the check: every day it understood, every line it couldn't read, every line it set aside
  function look(text, keep = {}) {
    const res = P.read(text, { groups: keep.groups, today: now() }), t = now();
    let start = res.kind === 'dates' ? res.days[0].at : res.from ?? t;
    if (res.kind === 'run' && res.from == null) { const w0 = res.days[0]?.wd; if (w0 != null) while (dow(start) !== w0) start++; else if (res.wk !== 127) while (dow(start) !== 1) start++; }
    if (res.weeks && keep.touchedWk) start = keep.touched ? keep.start : spread(res.weeks, keep.wk)[0];
    view = { k: 'check', text, res, groups: keep.groups, name: keep.name ?? res.title, start: keep.touched ? keep.start : start, wk: keep.touchedWk ? keep.wk : res.wk, touched: keep.touched, touchedWk: keep.touchedWk };
  }
  const base = v => v.res.weeks ? spread(v.res.weeks, v.wk || 127) : v.res.days.map(d => d.at);
  const whens = v => v.res.days.map((d, k) => v.res.kind === 'dates' ? base(v)[k] + v.start - base(v)[0] : v.res.unit === 'week' ? v.start + 7 * k : onDays(v.start, v.wk || 127, k));
  function checkPage(page) {
    const v = view, r = v.res, n = r.days.length, unit = r.unit === 'week' ? 'week' : 'day';
    if (!n) return page('Check your plan', `<p class="empty">I didn’t find any readings in that list. Each line needs a book and a chapter, like “Genesis 1-3” or “Luke 5:27-39”.</p><button class="chip gold" data-act="edit">Back to the list</button>`);
    const lines = v.text.split(/\r\n|\r|\n/), broken = new Map(), at = whens(v);
    for (const d of r.days) for (const b of d.bad) (broken.get(b.line) || broken.set(b.line, []).get(b.line)).push(b.t && b.t !== d.was ? `“${b.t}”: ${b.why}` : b.why);
    for (const o of r.out) if (o.bad) (broken.get(o.line) || broken.set(o.line, []).get(o.line)).push(o.why || 'I couldn’t read this memory verse');
    const good = r.days.filter(d => !d.bad.length).length, left = r.out.filter(o => o.kind !== 'heading' && o.kind !== 'memory');
    return page('Check your plan', `<p class="sum"><b>${good.toLocaleString()} ${unit}${good === 1 ? '' : 's'}</b> understood${broken.size ? `, and <b>${broken.size} line${broken.size === 1 ? '' : 's'}</b> to look at` : '. Look them over before you start'}.</p>
      ${broken.size ? `<div class="sec"><span><b>To look at</b> · nothing changes unless you say so</span></div>${[...broken].map(([l, why]) => `<form class="fix" data-form="fix" data-line="${l}"><small>Line ${l}. ${esc([...new Set(why)].join('. '))}.</small><div><input class="fin" name="t" value="${esc(lines[l - 1] ?? '')}" aria-label="Line ${l}" spellcheck="false"><button class="chip">Fix</button></div>${(ls => ls.length ? `<div class="mean"><small>Did it mean</small>${ls.map(t => `<button type="button" class="chip" data-act="use" data-l="${l}" data-t="${esc(t)}">${esc(t.replace(/^[\s\-•*·▪–—]+/, ''))}</button>`).join('')}</div>` : '')(P.likely(lines[l - 1] ?? ''))}</form>`).join('')}` : ''}
      ${r.warns.map(w => `<p class="px">${esc(w)}</p>`).join('')}
      <div class="sec"><span><b>Name</b></span></div><input class="fin" id="pName" value="${esc(v.name)}" placeholder="My reading plan" maxlength="60" aria-label="The plan’s name" style="margin-top:0">
      <div class="sec"><span><b>First day</b></span></div><input class="fin" id="pStart" type="date" value="${dayKey(v.start)}" aria-label="First day" style="margin-top:0">
      ${(r.kind === 'run' && r.unit === 'day') || r.weeks ? `<div class="sec"><span><b>Reading days</b></span></div>${week(v.wk)}` : ''}
      ${r.canGroup ? `<button class="chip${v.groups ? ' on' : ''}" data-act="groups" aria-pressed="${!!v.groups}" style="margin-top:12px">${v.groups ? 'A blank line starts a new day' : 'Each line is a day'}: tap to change</button>` : ''}
      <div class="plc" style="margin:16px 0 4px"><button class="chip gold" data-act="begin">${broken.size ? 'Start it anyway' : 'Start this plan'}</button><button class="chip" data-act="edit">Edit the list</button></div>
      ${broken.size ? '<p class="px">If you start now, those words stay on their day, marked as not understood.</p>' : ''}
      <div class="sec"><span><b>Every ${unit}, as I read it</b></span></div><ul class="all">${r.days.map((d, k) => `<li${d.bad.length ? ' class="b"' : ''}><small>${esc(dayName({ w: d.week, n: d.n }, k))} · ${esc(fmt(at[k]))}</small>${d.r.map(x => esc(P.label(x))).join('; ') || (d.bad.length ? '' : 'No reading')}${d.bad.length ? ` <em>${d.bad.map(b => esc(b.t)).join('; ')}</em>` : ''}${d.words ? ` <i>${esc(d.words)}</i>` : ''}${d.m && d.m !== r.days[k - 1]?.m ? ` <i>Memory verse ${esc(P.label(d.m))}</i>` : ''}</li>`).join('')}</ul>
      ${left.length ? `<div class="sec"><span><b>Set aside</b> · titles and notes, not readings</span></div><ul class="all">${left.map(o => `<li><small>Line ${o.line}</small>${esc(o.was)}</li>`).join('')}</ul>` : ''}`);
  }
  function begin() {
    const v = view, r = v.res, o = (k, x) => x == null || x === '' ? {} : { [k]: x }, dates = r.kind === 'dates', at0 = base(v);
    const p = { id: uid(), name: (v.name || '').trim() || 'My reading plan', start: dayKey(v.start), wk: v.wk || 127, ...(r.unit === 'week' ? { unit: 'week' } : {}), ...(dates ? { off: v.start - at0[0] } : {}), done: [],
      days: r.days.map((d, k) => ({ r: d.r, ...o('m', d.m), ...o('w', d.week), ...o('n', d.n), ...o('x', d.bad.map(b => b.t).join('; ')), ...o('t', d.words), ...(dates ? { at: at0[k] } : {}) })) };
    S.plans.unshift(p); view = null; noPics(); save(); refresh(); App.renderSide(); toast(`Started: ${p.name}`);
  }

  // ---------- a plan in a link ----------
  const linkTag = p => JSON.stringify([p.name, p.start, p.wk, p.off]), links = new Map();
  async function linkOf(p) {
    const tag = linkTag(p), had = links.get(p.id); if (had?.tag === tag) return had.url;
    const off = p.off || 0, code = await toCode({ src: p.src, name: nameOf(p), unit: p.unit, wk: p.wk, day0: dayNum(p.start), days: p.days?.map(d => d.at != null ? { ...d, at: d.at + off } : d) }, App);
    const url = (window.BS_FILE?.home || location.href).split('#')[0].split('?')[0] + '#' + code; links.set(p.id, { tag, url }); return url;
  }
  async function send(p) {
    const box = document.querySelector('#pLink'), url = links.get(p.id)?.url || await linkOf(p); if (!url) return;
    if (matchMedia('(pointer: coarse)').matches && navigator.share) { try { await navigator.share({ title: nameOf(p), url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { if (box) { box.innerHTML = `<input class="fin" readonly value="${esc(url)}" aria-label="The plan’s link">`; box.firstChild.focus(); box.firstChild.select(); } }
  }
  // what came in a link is shown first, and starts only when the reader says so
  async function open(text) {
    const g = await fromCode(findCode(text), App), p = g && (g.days || PLANS[g.src]) ? { id: 'gift', done: [], wk: g.wk, start: dayKey(g.day0), ...(g.days ? { name: g.name.trim() || 'Reading plan', days: g.days } : { src: g.src }), ...(g.unit ? { unit: g.unit } : {}) } : null;
    if (p) { const at = work(p).at; if (at[at.length - 1] < now()) begins(p, now()); }                    // a plan that has ended starts again today
    view = { k: 'gift', p }; App.openSide('mine', { tab: 'plan' });
  }
  const begins = (p, day) => { const d = p.days?.[0]; if (d?.at != null) p.off = day - d.at; else p.start = dayKey(day); };
  function giftPage(p, page) {
    if (!p) return page('A plan to share', `<p class="empty">This plan link didn’t arrive whole, so I haven’t opened it. A long link can be cut short on the way. Ask for it again, or ask for the list itself.</p>`);
    const w = work(p), n = w.days.length, unit = p.unit === 'week' ? 'week' : 'day', odd = w.days.filter(d => d.x).length, same = S.plans.some(q => p.src ? q.src === p.src : q.days && nameOf(q) === nameOf(p) && JSON.stringify(q.days.map(d => d.r)) === JSON.stringify(p.days.map(d => d.r)));
    return page(nameOf(p), `<p class="sum">This plan came in a link. It has <b>${n.toLocaleString()} ${unit}${n === 1 ? '' : 's'}</b>, from ${esc(fmt(w.at[0], true))} to ${esc(fmt(w.at[n - 1], true))}. Look it over before you start.</p>
      ${same ? '<p class="px">You already have this plan. Starting it again adds a second copy.</p>' : ''}${odd ? `<p class="px">${odd} ${unit}${odd === 1 ? ' has' : 's have'} words that weren’t understood as a reading. They’re marked below.</p>` : ''}
      <div class="sec"><span><b>First day</b></span></div><input class="fin" id="pMove" type="date" value="${dayKey(w.at[0])}" aria-label="First day" style="margin-top:0">
      <div class="plc" style="margin:16px 0 4px"><button class="chip gold" data-act="keepGift">Start this plan</button><button class="chip" data-act="dropGift">Not now</button></div>
      <div class="sec"><span><b>Every ${unit}</b></span></div><ul class="all">${w.days.map((d, k) => `<li${d.x ? ' class="b"' : ''}><small>${esc(dayName(d, k))} · ${esc(fmt(w.at[k]))}</small>${d.it.map(x => esc(x.name)).join('; ') || (d.x ? '' : 'No reading')}${d.x ? ` <em>${esc(d.x)}</em>` : ''}${d.t ? ` <i>${esc(d.t)}</i>` : ''}${d.m && String(d.m) !== String(w.days[k - 1]?.m) ? ` <i>Memory verse ${esc(P.label(d.m))}</i>` : ''}</li>`).join('')}</ul>`);
  }

  const PAGE = 14;
  function planPage(p, page) {
    const st = state(p), { w, have, n } = st, pages = Math.ceil(n / PAGE), g = Math.max(0, Math.min(pages - 1, view.page ?? Math.floor(Math.min(st.open, n - 1) / PAGE))), a = g * PAGE, z = Math.min(n, a + PAGE);
    return page(nameOf(p), `<p class="sum">${st.done.toLocaleString()} of ${w.total.toLocaleString()} ${w.chapters ? 'chapters' : 'readings'} read. It ${w.at[n - 1] < now() ? 'ended' : 'ends'} ${esc(fmt(w.at[n - 1], true))}.</p>
      ${p.days ? `<div class="sec"><span><b>Name</b></span></div><input class="fin" id="pRename" value="${esc(p.name)}" maxlength="60" aria-label="The plan’s name" style="margin-top:0">` : ''}
      <div class="sec"><span><b>First day</b></span></div><input class="fin" id="pMove" type="date" value="${dayKey(w.at[0])}" aria-label="First day" style="margin-top:0">
      ${w.days[0].at == null && p.unit !== 'week' ? `<div class="sec"><span><b>Reading days</b></span></div>${week(p.wk ?? 127, p.id)}` : ''}
      <div class="sec"><span><b>Days ${a + 1} to ${z}</b></span><span><button class="ib" data-act="page" data-by="-1" aria-label="Earlier days"${g ? '' : ' disabled'}>‹</button><button class="ib" data-act="page" data-by="1" aria-label="Later days"${g < pages - 1 ? '' : ' disabled'}>›</button></span></div>
      ${w.days.slice(a, z).map((d, j) => `<div class="dy"><small>${esc(dayName(d, a + j))} · ${esc(fmt(w.at[a + j]))}</small>${d.it.map(x => row(p, x, have.has(x.key))).join('') || (d.x ? '' : '<p class="px">No reading</p>')}${extras(d)}</div>`).join('')}
      <div class="plc" style="margin-top:18px"><button class="chip" data-act="send" data-p="${p.id}">Share this plan</button></div><div id="pLink"></div><p class="credit" style="margin-top:6px">The link holds the plan and its dates. Your check marks and notes stay here.</p>
      <button class="chip" data-act="leave" style="margin-top:16px">${sure ? 'Tap again to leave this plan and its check marks' : 'Leave this plan'}</button>`, () => { linkOf(p).catch(() => {}); });
  }

  const find = (p, key) => { for (const d of work(p).days) for (const x of d.it) if (x.key === key) return x; return null; };
  function openReading(p, x, ci) {                              // ci: which of its chapters, the first one by itself
    const i = ci == null ? x.r[0] : Math.max(CH[ci].s, x.r[0]); from = null;
    App.emit('userSelect'); if (!document.body.classList.contains('reading')) App.full(true); App.select(i, { pick: false }); from = { id: p.id, x };
    if (x.full.length < x.ch.length) App.setFocus({ key: 'plan', set: verses([x]), label: `<b>${esc(x.name)}</b>`, fly: false }); else App.clearFocus('plan');
    if (App.page.covers()) App.closeSide(); refresh(); foot();
  }
  const verses = it => { const set = []; for (const x of it) for (let j = 0; j < x.r.length; j += 2) for (let i = x.r[j]; i <= x.r[j + 1]; i++) set.push(i); return set; };

  // ---------- under the chapter: one button that ticks it off and opens what comes next ----------
  const end = document.createElement('div'); end.id = 'rPlan'; document.querySelector('#rChap').after(end);
  // what follows this chapter: the reading's next chapter, or the next open reading of the same day
  function after(p, x, ci) {
    const c = x.ch[x.ch.indexOf(ci) + 1]; if (c != null) return { x, ci: c, name: chRef(c) };
    const have = new Set(p.done), y = work(p).days[x.d].it.find(y => y.key !== x.key && !have.has(y.key)); return y ? { x: y, name: y.name } : null;
  }
  function foot() {
    const p = from && S.plans.find(q => q.id === from.id), ci = App.page.shown, on = !!p && from.x.ch.includes(ci);
    end.innerHTML = ''; const chap = document.querySelector('#rChap'), set = on && !from.x.full.includes(ci) ? new Set(verses([from.x])) : null;
    chap.classList.toggle('part', !!set); chap.querySelectorAll('.v').forEach(v => v.classList.toggle('rg', !!set && set.has(+v.dataset.i)));
    if (!on) return;
    const { x } = from, read = p.done.includes(x.key) || part(p, x, ci), nx = after(p, x, ci);
    end.innerHTML = `<small>${esc(nameOf(p))} · ${esc(x.name)}</small>${nx || !read ? `<button data-go>${read ? `Next: ${esc(nx.name)}` : nx ? `Mark read, then ${esc(nx.name)}` : 'Mark read'}${nx ? ' ›' : ''}</button>` : '<span>This day’s reading is done.</span><button data-back>Back to my plan</button>'}`;
  }
  end.addEventListener('click', e => {
    if (e.target.closest('[data-back]')) { view = null; App.openSide('mine', { tab: 'plan' }); return; }
    if (!e.target.closest('[data-go]') || !from) return;
    const p = S.plans.find(q => q.id === from.id), { x } = from, ci = App.page.shown, nx = after(p, x, ci);
    if (!p.done.includes(x.key) && !part(p, x, ci)) { reading(p, x, ci); chime(76, 0.06); save(); refresh(); }
    if (nx) openReading(p, nx.x, nx.ci); else foot();
  });
  new window.MutationObserver(foot).observe(document.querySelector('#rChap'), { childList: true });

  // returns true when the click was for a plan
  function click(e) {
    const t = e.target.closest('[data-act],[data-plan],[data-i]'); if (!t) return false;
    if (t.dataset.plan) { const k = t.dataset.plan; view = { k: 'ready', src: k, from: view, p: { id: 'ready', src: k, start: today(), wk: PLANS[k].wk ?? 127, done: [] } }; App.renderSide(); return true; }
    if (t.dataset.i) { from = null; App.emit('userSelect'); App.select(+t.dataset.i, { pick: true }); return true; }
    const a = t.dataset.act, p = view?.k === 'gift' || view?.k === 'ready' ? view.p : S.plans.find(q => q.id === (t.dataset.p || view?.id)), d = +t.dataset.d;
    if (a === 'add' || a === 'own' || a === 'all') { view = { k: a }; App.renderSide(); return true; }
    if (a === 'send') { send(p); return true; }
    if (a === 'keepReady') { S.plans.unshift({ ...p, id: uid() }); view = null; save(); refresh(); App.renderSide(); toast(`Started: ${nameOf(p)}`); return true; }
    if (a === 'every') { view.all = true; again(); return true; }
    if (a === 'keepGift') { S.plans.unshift({ ...p, id: uid() }); view = null; save(); refresh(); App.renderSide(); toast(`Started: ${nameOf(p)}`); return true; }
    if (a === 'dropGift') { view = null; App.renderSide(); return true; }
    if (a === 'plan') { view = { k: 'plan', id: p.id }; sure = false; App.renderSide(); return true; }
    if (a === 'tick') { const x = find(p, t.dataset.k), on = !p.done.includes(x.key); tick(p, x, on); if (on) chime(76, 0.06); save(); refresh(); again(); return true; }
    if (a === 'open') { openReading(p, find(p, t.dataset.k)); return true; }
    if (a === 'readDay' || a === 'hearDay') { const have = new Set(p.done), x = work(p).days[d].it.find(y => !have.has(y.key)); if (x) { openReading(p, x); if (a === 'hearDay') { App.closeSide(); listen(x.r[0]); } } return true; }
    if (a === 'glow') { const it = work(p).days[d].it, set = verses(it); App.setFocus({ key: 'plan', set, label: `<b>${esc(nameOf(p))}</b> · ${it.length} reading${it.length === 1 ? '' : 's'}` }); if (innerWidth <= 700) App.closeSide(); return true; }
    if (a === 'peek') { const st = state(p), home = Math.max(0, Math.min(st.open, Math.max(st.idx, 0), st.n - 1)); peek[p.id] = Math.max(0, Math.min(st.n - 1, (peek[p.id] ?? home) + +t.dataset.by)); again(); return true; }
    if (a === 'move') { moveTo(p); delete peek[p.id]; save(); again(); toast('The dates have moved. Pick up where you left off.'); return true; }
    if (a === 'skip') { p.skip = state(p).idx; delete peek[p.id]; save(); refresh(); again(); toast('Here’s today’s reading. The earlier days stay in the plan.'); return true; }
    if (a === 'page') { const g = view.page ?? Math.floor(Math.min(state(p).open, work(p).days.length - 1) / PAGE); view.page = g + +t.dataset.by; again(); return true; }
    if (a === 'wk') { const q = p || view, w = (q.wk ?? 127) ^ 1 << +t.dataset.w; if (!w) { toast('A plan needs at least one day'); return true; } q.wk = w; if (p) save(); else { view.touchedWk = true; if (view.res?.weeks && !view.touched) view.start = base(view)[0]; } again(); return true; }
    if (a === 'leave') { if (sure) { S.plans = S.plans.filter(q => q !== p); view = null; sure = false; from = null; save(); refresh(); App.renderSide(); } else { sure = true; again(); } return true; }
    if (a === 'check') { const x = document.querySelector('#pText').value; if (!x.trim()) { toast('Paste your list first'); return true; } if (findCode(x)) { open(x); return true; } look(P.mend(x)); App.renderSide(); return true; }
    if (a === 'use') { const l = view.text.split(/\r\n|\r|\n/); l[+t.dataset.l - 1] = t.dataset.t; look(l.join('\n'), view); again(); return true; }
    if (a === 'pic') { pic = Math.max(0, Math.min(pics.length - 1, pic + +t.dataset.by)); again(); return true; }
    if (a === 'unpic') { noPics(); again(); return true; }
    if (a === 'paste') { pasteIn(); return true; }
    if (a === 'edit') { view = { k: 'own', text: view.text }; App.renderSide(); return true; }
    if (a === 'groups') { look(view.text, { ...view, groups: !view.groups }); again(); return true; }
    if (a === 'begin') { begin(); return true; }
    return false;
  }
  function input(e) { if (e.target.id === 'pText' && view) view.text = e.target.value; if (e.target.id === 'pName' && view) view.name = e.target.value; }
  // a first day being typed or picked: the page around it follows, and the date box itself is left alone, so it keeps its place
  const early = v => +v.slice(0, 4) < 1900;                     // "2" of a year still being typed
  function around(t) {
    const pg = render('', '', []), box = document.querySelector('#sBody'), d = document.createElement('div'); d.innerHTML = pg.html; const a = [...box.children], b = [...d.children];
    if (a.length !== b.length || !a.includes(t)) { again(); return; } a.forEach((x, k) => { if (x !== t) x.replaceWith(b[k]); }); pg.after?.();
  }
  function change(e) {
    const t = e.target, p = view?.k === 'gift' ? view.p : S.plans.find(q => q.id === view?.id);
    if (t.id === 'pFile' && t.files[0]) {
      opened(t.files); t.value = '';
    }
    if (!/^\d{4}-\d\d-\d\d$/.test(t.value || '')) { if (t.id === 'pRename' && p && t.value.trim()) { p.name = t.value.trim(); save(); again(); } return; }
    if (early(t.value)) return;
    if (t.id === 'pStart') { view.start = dayNum(t.value); view.touched = true; around(t); }
    if (t.id === 'pReady' && view?.k === 'ready') { view.p.start = t.value; around(t); }
    if (t.id === 'pMove' && p) { const w = work(p); begins(p, dayNum(t.value)); save(); around(t); }
  }
  function submit(e) {
    const f = e.target.closest('[data-form=fix]'); if (!f) return false;
    const lines = view.text.split(/\r\n|\r|\n/); lines[+f.dataset.line - 1] = f.elements.t.value; look(lines.join('\n'), view); again(); return true;
  }
  return { render, click, input, change, submit, isRead, mark, adopt, state, work, reader: P, tick, moveTo, foot, open, linkOf, builtIn: Object.keys(PLANS), dawn: () => { peek = {}; }, reset: () => { view = null; noPics(); peek = {}; from = null; } };
}
