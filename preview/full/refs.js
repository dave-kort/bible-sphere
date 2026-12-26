// Reads a Bible reference the way people type it, say it or paste it.
// makeRefParser({ books, findBook, chapters(b), verses(b, c) }) returns parse(q) → a list of places, best first.
const ONES = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
// "three sixteen" → "3 16", "one hundred and nineteen" → "119", "twenty-three" → "23"
function digits(s) {
  const out = []; let cur = null, room = 0;
  const flush = () => { if (cur != null) out.push(cur); cur = null; room = 0; };
  for (const w of s.replace(/([a-z])-(?=[a-z])/g, '$1 ').split(' ')) {
    if (w === 'hundred' && cur != null && cur < 10) { cur *= 100; room = 100; }
    else if (w === 'hundred') { flush(); cur = 100; room = 100; }
    else if (w === 'and' && room === 100) { /* one hundred and nineteen */ }
    else if ((w === 'oh' || w === 'zero') && cur === 1) { cur = 100; room = 100; }   // one oh five
    else if (w in TENS) { if (room !== 100) flush(); cur = (cur ?? 0) + TENS[w]; room = 10; }
    else if (w in ONES) { if (!(room === 100 || (room === 10 && ONES[w] < 10))) flush(); cur = (cur ?? 0) + ONES[w]; room = 0; }
    else { flush(); out.push(w); }
  }
  flush(); return out.join(' ');
}
// "the third chapter of", "twenty-first verse", "the 23rd psalm": the ordinals people say before those three words
const NTH = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30, fortieth: 40, fiftieth: 50, sixtieth: 60, seventieth: 70, eightieth: 80, ninetieth: 90, hundredth: 100 };
const NTH_RX = new RegExp(`\\b(?:the )?((?:(?:one |a )?hundred(?: and)? )?(?:(?:${Object.keys(TENS).join('|')})[ -])?(?:${Object.keys(NTH).join('|')})|\\d*1st|\\d*2nd|\\d*3rd|\\d*(?:[04-9]|1[1-3])th) (chapter|verse|psalm)\\b`, 'g');
const nth = w => { const d = parseInt(w, 10); if (d) return d; let n = 0; for (const x of w.replace(/-/g, ' ').split(' ')) n += NTH[x] || TENS[x] || (x === 'hundred' ? 100 : 0); return n; };
const plain = q => {
  let s = q.toLowerCase().replace(/[“”"'‘’`]/g, '').replace(/[‐‑‒–—―−]/g, '-').replace(/\s+/g, ' ').trim().replace(/([a-z])-(?=\d)/g, '$1 ').replace(/ ?\bcolon\b ?|：/g, ':').replace(/(\d) ?v(?:v|s)?\.? ?(?=\d)/g, '$1:');
  s = s.replace(NTH_RX, (m, w, what) => `${what} ${nth(w)}`);
  // "chapter 3 of Ruth, verse 8" → "Ruth chapter 3 verse 8"; "verse 8 of Ruth 3" → "Ruth 3 verse 8"
  s = s.replace(/\bchapter (\d+|[a-z]+(?:[ -][a-z]+)?) (?:of|in|from) (?:the book of )?((?:[1-3] |first |second |third |1st |2nd |3rd )?(?:song of (?:solomon|songs)|[a-z]+))/, '$2 chapter $1');
  return s.replace(/\bverses? (\d+(?:-\d+)?) (?:of|in|from) ((?:[1-3] |first |second |third )?(?:song of (?:solomon|songs)|[a-z]+)(?: chapter)? \d+)\b/, '$2:$1');
};
const BOOKISH = /^(?:the )?(?:(?:st\.? |saint )?pauls )?(?:(first|second|third|1st|2nd|3rd|[1-3]) )?(?:book|gospel|letter|epistle)s? (?:of|to|according to|from|by) (?:(?:st\.? |saint )?paul(?: the apostle)? to )?(?:the |saint |st\.? )?/;
// words that ask for a verse without being part of it
const words = s => new Set(s.split(' '));
const LEAD = words('please hey hi ok okay so um uh well now and then can could would will you we i id like want need to lets let me us take go show find open read give get bring pull up turn jump look see also cf what does is whats in at on the a passage verse chapter scripture scriptures bible from for about hear listen check out where how of');
const TRAIL = words('please say says said mean means for me us now again out loud aloud in the esv niv kjv nkjv nlt csb nasb nrsv net amp msg bsb bible berean standard version like you know right yeah eh ok okay thanks thank whole entire chapter verse passage and following onward onwards');
const TAIL = /^[ ,.:]*(?:(?:chapters?|chap|ch|verses?|vv|vs|ver|v)\b\.? ?)*\d+(?:(?: ?[:.,;&-] ?| )(?:(?:and|through|thru|to|until|chapters?|chap|ch|verses?|vv|vs|v)\b\.? ?)*\d+)*(?:ff?|[a-c])?(?![a-z\d])/;

export function makeRefParser({ books, findBook, chapters, verses }) {
  const clean = q => {
    let s = plain(q).replace(/[()[\]]/g, '').trim().replace(/[.,;:!?/-]+$/, '');
    s = s.replace(BOOKISH, (m, n) => n ? n + ' ' : '');
    s = s.replace(/^(?:first|1st|one)(?= [a-z])/, '1').replace(/^(?:second|2nd|two)(?= [a-z])/, '2').replace(/^(?:third|3rd|three)(?= [a-z])/, '3');
    s = s.replace(/^iii(?= )/, '3').replace(/^ii(?= )/, '2').replace(/^i(?= )/, '1');
    return digits(s).replace(/, ?(?=(?:chapter|verse)s?\b)/g, ' ');
  };
  function strict(q) {
    const s = clean(q);
    const m = s.match(/^([1-3] ?)?([a-z][a-z .]*?)\.?(?: ?(\d.*))?$/);
    if (!m) return [];
    let name = m[2], rest = m[3] || '';
    if (/ (?:verses?|vv|vs|ver|v)\.?$/.test(name)) { name = name.replace(/ (?:verses?|vv|vs|ver|v)\.?$/, ''); rest = ':' + rest; }   // Jude verse 5
    name = name.replace(/ (?:chapters?|chap|ch)\.?$/, '');
    if (/ (?:chapters?|chap|ch)\.? /.test(' ' + rest)) rest = rest.replace(/\b(?:chapters?|chap|ch)\.? /g, '');
    const b = findBook((m[1] || '') + name); if (b < 0) return [];
    const nC = chapters(b), nV = c => verses(b, c), single = nC === 1, one = books[b] === 'Psalms' ? 'Psalm' : books[b];
    const ref = (c, v) => ({ b, c, v });
    const at = (c, v, c2, v2) => {
      const o = { b, c, v: v || 1, chapterOnly: !v, label: `${one} ${c}${v ? ':' + v : ''}` };
      if (v2) { const C2 = c2 || c; if (C2 >= c && C2 <= nC && (C2 > c || Math.min(v2, nV(c)) > (v || 1))) { o.end = ref(C2, Math.min(v2, nV(C2))); o.label = `${one} ${c}:${v}–${C2 > c ? C2 + ':' : ''}${o.end.v}`; } }
      return o;
    };
    if (!rest) return [at(1)];
    const both = /\band\b|&/.test(rest);
    let r = rest.replace(/(\d)ff?\b\.?/g, '$1').replace(/ ?\b(?:verses?|vv|vs|ver|v)\b\.? ?/g, ':').replace(/ ?\b(?:through|thru|until|to)\b ?/g, '-').replace(/ ?(?:\band\b|&|;) ?/g, ',')
      .replace(/ ?([:.,-]) ?/g, '$1').replace(/:+/g, ':').replace(/^:/, '1:').replace(/(\d)[a-c]\b/g, '$1').replace(/\.(?=\d)/g, ':').replace(/\.$/, '');
    if (!/^[\d :,-]+$/.test(r)) return [];
    // Psalm one nineteen, one twenty one, one fifty: "1 19" is 119 when Psalm 1 has no such verse
    if (nC > 100) r = r.replace(/^1 (\d\d)(?!\d)/, (m, d) => +d <= nV(1) ? m : 100 + +d <= nC ? String(100 + +d) : +d % 10 && 100 + +d - +d % 10 <= nC ? `${100 + +d - +d % 10}:${+d % 10}` : m);
    const miss = why => [{ b, none: why }], whole = nC > 100 ? `Psalms ends at Psalm ${nC}` : `${books[b]} has ${nC} chapter${nC > 1 ? 's' : ''}`;
    const good = (c, v) => c >= 1 && c <= nC && v >= 1 && v <= nV(c);
    let x;
    // John 3:16 · John 3 16 · John 3:16-18 · John 3:16-4:2 · with ", 21" or ", 4:1" after it
    if ((x = r.match(/^(\d+)[: ](\d+)(?:-(?:(\d+)[: ])?(\d+))?((?:,[\d:-]+)*)$/))) {
      const c = +x[1], v = +x[2];
      if (c < 1 || c > nC) return miss(whole);
      if (!good(c, v)) return [{ ...at(c), note: `chapter ${c} has ${nV(c)} verses` }];
      const out = [at(c, v, +x[3] || 0, +x[4] || 0)]; let cc = x[3] ? +x[3] : c;
      for (const part of x[5].split(',').filter(Boolean)) {
        const y = part.match(/^(?:(\d+):)?(\d+)(?:-(?:(\d+):)?(\d+))?$/); if (!y) continue;
        if (y[1]) cc = +y[1]; if (good(cc, +y[2])) out.push(at(cc, +y[2], +y[3] || 0, +y[4] || 0));
      }
      return out;
    }
    // John 3 · John 3-4 · Jude 5 · John 316 said or typed with no gap
    if ((x = r.match(/^(\d+)(?:-(\d+))?$/))) {
      const n = +x[1], n2 = +x[2] || 0;
      if (single && n > 1) return good(1, n) ? [at(1, n, 0, n2)] : [{ ...at(1), note: `${books[b]} has ${nV(1)} verses` }];
      if (n >= 1 && n <= nC) {
        if (n2 > nC && good(n, n2)) return [at(n, n2)];   // Nehemiah 12-35, where there is no chapter 35
        const o = at(n); if (n2 > n && n2 <= nC) { o.end = ref(n2, nV(n2)); o.label = `${books[b]} ${n}–${n2}`; } return [o];
      }
      const out = []; for (let k = x[1].length - 1; k > 0; k--) { const c = +x[1].slice(0, k), v = x[1].slice(k); if (v[0] !== '0' && good(c, +v)) out.push(at(c, +v, 0, n2)); }
      if (out.length && n <= nC + 50) for (const o of out) o.note = whole;      // typed as a chapter: say there is no such one
      return out.length ? out : miss(whole);
    }
    // John 3 and 4 · Rom 8,9 · 1 Cor 13, 4-7
    if ((x = r.match(/^(\d+)((?:,\d+(?:-\d+)?)+)$/))) {
      const c = +x[1], list = x[2].slice(1).split(',').map(p => p.split('-').map(Number));
      if (single || c < 1 || c > nC) return single ? strict(`${books[b]} 1:${r}`) : miss(whole);
      let last = c; const up = list.every(([a, z]) => { const y = a > last && (z || a) <= nC; last = z || a; return y; });
      const vs = list.filter(([a]) => good(c, a)).map(([a, z]) => at(c, a, 0, z));
      if (!up) return vs.length === list.length ? vs : [at(c)];
      return [at(c), ...list.map(([a, z]) => { const o = at(a); if (z > a) { o.end = ref(z, nV(z)); o.label = `${books[b]} ${a}–${z}`; } return o; }), ...(both ? [] : vs)];
    }
    return [];
  }
  // the same, with other words around it: "show me Zechariah 7:2, I forgot what it says"
  function inside(q) {
    const s = digits(plain(q).replace(/[()[\]]|\/+/g, ' , ').replace(/([,;:.!?])(?=[ ]|$)/g, ' $1 ').replace(/ +/g, ' ').trim());
    const w = s.split(' '), out = []; let from = 0;
    for (let i = 0; i < w.length && out.length < 8; i++) {
      if (i < from || !/^[a-z1-3]/.test(w[i])) continue;
      for (let k = Math.min(4, w.length - i); k > 0; k--) {
        const name = w.slice(i, i + k).join(' ').replace(/^(?:first|1st)(?= )/, '1').replace(/^(?:second|2nd)(?= )/, '2').replace(/^(?:third|3rd)(?= )/, '3');
        if (!/^(?:[1-3] )?[a-z][a-z ]*$/.test(name) || / (?:chapters?|chap|ch|verses?|v)$/.test(name) || findBook(name) < 0) continue;
        const after = ' ' + w.slice(i + k).join(' ').replace(/ ([,;:.!?])/g, '$1'), m = after.match(TAIL); if (!m) continue;
        let tail = m[0]; const own = tail.match(/[ ,;]+([1-3])$/), next = after.slice(tail.length).match(/^ ([a-z]+)/);
        if (own && next && findBook(`${own[1]} ${next[1]}`) >= 0) tail = tail.slice(0, -own[0].length);      // "Romans 8:28 1 John 4:8"
        const left = after.slice(tail.length), typed = /\d ?: ?\d/.test(tail);
        const askedBefore = w.slice(from, i).every(x => LEAD.has(x) || !/[a-z\d]/.test(x));
        const askedAfter = !left.trim() || /^ ?[,;:.!?-]/.test(left) || left.split(/[,;:.!?]/)[0].trim().split(' ').every(x => TRAIL.has(x));
        if (!typed && !(askedBefore && askedAfter && name.length > 2)) continue;
        if (out.length && !typed) continue;
        const got = strict(`${name} ${tail}`); if (!got.length || (out.length && got[0].none)) continue;
        out.push(...got); from = i + k + tail.trim().split(' ').length; break;
      }
    }
    return out;
  }
  return q => { const a = strict(q); return a.length ? a : inside(q); };
}
