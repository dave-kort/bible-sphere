// Opens the file a reading plan came in and hands back its words as plain lines, a tab between two columns.
// Everything happens in this browser: a file is never sent anywhere. The words are copied, never changed.
// Reads text, CSV, PDF (with Mozilla's pdf.js, fetched only when a PDF is opened), Excel, Word and OpenDocument files.

const MAX = 25e6, BIG = 40e6, WIDE = 1000, ROOM = 5e6;
const stop = m => { throw Object.assign(new Error(m), { say: m }); };
const LOCKED = 'That file is locked with a password. Save a copy without one, then open it here.';
const OLD = { doc: 'an older Word file. Save it as .docx', xls: 'an older Excel file. Save it as .xlsx or CSV', numbers: 'an Apple Numbers file. Export it as Excel or CSV', pages: 'an Apple Pages file. Export it as Word or PDF', rtf: 'a rich text file. Save it as .docx or plain text', ppt: 'a slide show. Save it as a PDF', pptx: 'a slide show. Save it as a PDF' };

export const isPhoto = f => /^image\//.test(f.type) || /\.(?:jpe?g|png|heic|heif|webp|gif|avif|tiff?|bmp)$/i.test(f.name);

// score: how many readings a piece of text holds, so the right sheet of a workbook can be picked
export async function readPlanFile(file, score = t => t.length) {
  if (file.size > MAX) stop('That file is too big for a reading plan.');
  if (!file.size) stop('That file is empty.');
  const ext = (file.name.match(/\.([a-z\d]+)$/i)?.[1] || '').toLowerCase(), u8 = new Uint8Array(await file.arrayBuffer()), is = (...b) => b.every((x, k) => u8[k] === x);
  if (Object.hasOwn(OLD, ext)) stop(`That’s ${OLD[ext]}, then open that here. You can also copy the list and paste it.`);
  if (/%PDF-/.test(String.fromCharCode(...u8.slice(0, 1024)))) return pdf(u8);
  if (is(0xd0, 0xcf, 0x11, 0xe0)) stop(/^(?:docx|xlsx)$/.test(ext) ? LOCKED : 'That’s an older Office file. Save it in the newer format, or copy the list and paste it.');
  if (is(0x50, 0x4b, 3, 4)) {
    const z = zip(u8);
    if (z.has('word/document.xml')) return word(z);
    if (z.has('xl/workbook.xml')) return excel(z, score);
    if (z.has('content.xml')) return open(z, score);
    stop('I can’t read that kind of file. Copy the list and paste it here instead.');
  }
  let t; try { t = new TextDecoder(is(0xff, 0xfe) ? 'utf-16le' : is(0xfe, 0xff) ? 'utf-16be' : 'utf-8', { fatal: true }).decode(u8); } catch (e) { t = plain(u8, is); }
  if (/[\0-\x08\x0e-\x1f]/.test(t.slice(0, 20000))) stop('I can’t read that kind of file. Copy the list and paste it here instead.');
  if (/^\s*(?:<!doctype html|<html)/i.test(t)) stop('That’s a web page. Open it, copy the list and paste it here.');
  return t;
}

// a text file with bytes that don't fit: a file that is nearly all sound keeps its accents, and only the broken byte shows as �
function plain(u8, is) {
  const t = new TextDecoder(is(0xff, 0xfe) ? 'utf-16le' : is(0xfe, 0xff) ? 'utf-16be' : 'utf-8').decode(u8), n = x => t.match(x)?.length || 0;
  return u8[0] >= 0xfe || n(/[\x80-\ufffc]/g) >= n(/\ufffd/g) ? t : new TextDecoder('windows-1252').decode(u8);
}

// ---------- weeks printed side by side: put each week's own readings under it ----------
// rows: [{ x, t }] in each, x growing from left to right
const MON = '(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\\.?', HEAD = new RegExp(`^(?:(?:week|wk)\\.? *#?\\d+\\b.*|${MON} *\\d+(?:st|nd|rd|th)? *(?:[-–—]+|to|through) *(?:${MON} *)?\\d+(?:st|nd|rd|th)?(?:,? *\\d{4})?)$`, 'i');
export function unfold(rows) {
  const out = []; let cols = null;
  const flush = () => { if (cols) for (const c of cols) out.push(...c.r); cols = null; };
  for (const row of rows) {
    const cs = row.filter(c => c.t.trim());
    if (cs.length > (cols ? 0 : 1) && cs.every(c => HEAD.test(c.t.trim()))) { flush(); cols = cs.map(c => ({ x: c.x, r: [c.t] })); continue; }
    if (cols && cs.length && cs.length <= cols.length) {
      const near = cs.map(c => cols.reduce((a, b) => Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a));
      if (new Set(near).size === cs.length) { cs.forEach((c, k) => near[k].r.push(c.t)); continue; }
    }
    if (cs.length || !cols) { flush(); out.push(row.map(c => c.t).join('\t').replace(/\s+$/, '')); }
  }
  flush(); return out.join('\n');
}

// ---------- PDF ----------
async function pdf(data) {
  let L; try { L = await import('./pdf/pdf.min.mjs'); } catch (e) { stop('The PDF reader couldn’t load. Check your connection and try again, or paste the list.'); }
  L.GlobalWorkerOptions.workerSrc = new URL('./pdf/pdf.worker.min.mjs', import.meta.url).href;
  const task = L.getDocument({ data, isEvalSupported: false, useWasm: false, enableXfa: false, disableFontFace: true, verbosity: 0 }); let d;
  try { d = await task.promise; } catch (e) { stop(e?.name === 'PasswordException' ? LOCKED : 'That PDF couldn’t be opened. It may be damaged. Try copying the list and pasting it.'); }
  try {
    if (d.numPages > 120) stop('That PDF runs past 120 pages. Save just the pages with the plan, then open those.');
    const parts = [], run = { cols: null };
    for (let p = 1; p <= d.numPages; p++) { const g = await d.getPage(p); parts.push(...tidyPage(lines((await g.getTextContent()).items), p, run), [[]]); g.cleanup(); }
    const t = unfold(parts.flat()); if (t.replace(/\s/g, '').length < 12) throw Object.assign(new Error('scan'), { scan: true, say: 'That PDF is a picture of a page, with no words in it to read. Take a photo or screenshot of each page and use the photo steps.' });
    return t;
  } finally { task.destroy(); }
}
const MONTHS = 'janfebmaraprmayjunjulaugsepoctnovdec', when = t => { const w = t.match(/^(?:week|wk)\D*(\d+)/i), m = t.match(/^([a-z]{3})[a-z]*\.? *(\d+)/i); return w ? +w[1] : (MONTHS.indexOf(m[1].toLowerCase()) / 3) * 31 + +m[2]; };
// one page: its number at the top or bottom goes, and weeks standing side by side come out by date
// hands back lists of rows; run.cols holds the weeks a table left open on the page before
function tidyPage(rows, p, run) {
  const num = r => r && r.length === 1 && new RegExp(`^(?:[-–—|] *)?${p}(?: *[-–—|])?$`).test(r[0].t); if (num(rows.at(-1))) rows.pop(); if (num(rows[0])) rows.shift();
  const all = rows.flatMap((r, k) => r.map(c => ({ ...c, k }))), hs = all.filter(c => HEAD.test(c.t)), xs = []; for (const x of hs.map(c => c.x).sort((a, b) => a - b)) if (!xs.length || x - xs.at(-1) > 40) xs.push(x);
  const top = hs.length ? Math.max(...hs.map(c => c.y)) : -1, was = run.cols; run.cols = null;
  if (was) rows = rows.filter(r => { if (r.some(c => c.y <= top + 2)) return true; const to = r.map(c => was.find(w => Math.abs(w.x - c.x) < 25)); if (to.every(Boolean)) { r.forEach((c, k) => to[k].r.push([c])); return false; } return true; });
  if (xs.length < 2) return [rows];
  const col = c => { let k = 0; for (let j = 1; j < xs.length; j++) if (c.x > xs[j] - 20) k = j; return k; }, head = rows.map(r => r.filter(c => c.y > top + 2)).filter(r => r.length), weeks = [], pre = [];
  for (let k = 0; k < xs.length; k++) { let w = null; pre.push({ after: weeks.length, r: [] }); const cs = all.filter(c => c.y <= top + 2 && col(c) === k).sort((a, b) => Math.abs(a.y - b.y) > 2 ? b.y - a.y : a.x - b.x); let y = null;
    for (const c of cs) { if (HEAD.test(c.t)) { w = { d: when(c.t), k, r: [] }; weeks.push(w); } const to = w ? w.r : pre[k].r; if (y != null && Math.abs(c.y - y) <= 2 && to.length && !HEAD.test(c.t)) to.at(-1).push(c); else to.push([c]); y = c.y; } }
  const jumps = weeks.filter((w, k) => k && (w.d - weeks[k - 1].d + 744) % 372 > 186).length; 
  if (jumps) { run.cols = xs.map((x, k) => ({ x, r: weeks.filter(w => w.k === k).at(-1)?.r })).filter(c => c.r); return [head, ...pre.map(q => q.r), ...weeks.sort((a, b) => a.d - b.d).map(w => w.r)]; }
  for (const q of pre.reverse()) if (q.after) weeks[q.after - 1].r.push(...q.r); else head.push(...q.r);       // a week that runs on into the next column
  return [head, ...weeks.map(w => w.r)];
}
// a page's bits of text, in their own order, put together into rows of cells
export function lines(items) {
  const rows = []; let row = null, last = null;
  for (const it of items) {
    if (it.str == null) continue;
    const x = it.transform[4], y = it.transform[5], h = it.height || Math.abs(it.transform[3]) || (last ? last.h : 10);
    if (it.str.trim()) {
      const same = row && last && Math.abs(y - last.y) < Math.max(h, last.h) * 0.45, gap = same ? x - last.z : 0;
      if (!same || gap < -h * 2) { row = [{ x, y, t: it.str }]; rows.push(row); }
      else if (gap > h * 1.6 || (gap > h * 0.3 && /^(?:[–—•·▪-]\s*[A-Z1-3]|memor)/i.test(it.str.trim())) || (gap > h * 0.3 && HEAD.test(it.str.trim()))) row.push({ x, y, t: it.str });
      else row.at(-1).t += ((gap > h * 0.12 || (gap > -h * 0.1 && /\d$/.test(row.at(-1).t) && /^[A-Za-z]/.test(it.str))) && !/\s$/.test(row.at(-1).t) && !/^\s/.test(it.str) ? ' ' : '') + it.str;
      last = { x, y, h, z: x + it.width };
    } else if (row && last && it.str && it.width < last.h * 1.6 && !/\s$/.test(row.at(-1).t)) row.at(-1).t += ' ';
  }
  return rows.map(r => r.map(c => ({ x: c.x, y: c.y, t: c.t.replace(/\s+/g, ' ').trim() })));
}

// ---------- a zip, which is what Word, Excel and OpenDocument files are ----------
function zip(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), dec = new TextDecoder(), at = new Map(); let e = u8.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) stop('That file is damaged, or only part of it arrived.');
  for (let k = v.getUint16(e + 10, true), i = v.getUint32(e + 16, true); k-- && i + 46 <= u8.length && v.getUint32(i, true) === 0x02014b50;) {
    const n = v.getUint16(i + 28, true), name = dec.decode(u8.subarray(i + 46, i + 46 + n));
    at.set(name, { how: v.getUint16(i + 10, true), size: v.getUint32(i + 20, true), full: v.getUint32(i + 24, true), off: v.getUint32(i + 42, true), locked: v.getUint16(i + 8, true) & 1 });
    i += 46 + n + v.getUint16(i + 30, true) + v.getUint16(i + 32, true);
  }
  return {
    has: n => at.has(n),
    async xml(n) {
      const f = at.get(n); if (!f) return null; if (f.locked) stop(LOCKED); if (f.full > BIG) stop('That file is too big for a reading plan.');
      const a = f.off + 30 + v.getUint16(f.off + 26, true) + v.getUint16(f.off + 28, true), raw = u8.subarray(a, a + f.size); let out = raw;
      if (f.how === 8) {
        if (!globalThis.DecompressionStream) stop('This browser is too old to open that file. Copy the list and paste it here instead.');
        const parts = []; let sum = 0; const r = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        try { for (let x; !(x = await r.read()).done;) { if ((sum += x.value.length) > BIG) { r.cancel(); stop('That file is too big for a reading plan.'); } parts.push(x.value); } } catch (err) { stop(err.say || 'That file is damaged, or only part of it arrived.'); }
        out = new Uint8Array(sum); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; }
      } else if (f.how) stop('I can’t read that kind of file. Copy the list and paste it here instead.');
      const d = new DOMParser().parseFromString(dec.decode(out), 'application/xml'); if (d.getElementsByTagName('parsererror').length) stop('That file is damaged, or only part of it arrived.'); return d;
    },
  };
}
const all = (n, tag) => [...n.getElementsByTagNameNS('*', tag)], kids = (n, tag) => [...n.children].filter(c => c.localName === tag), val = (n, a) => [...n.attributes].find(x => x.localName === a)?.value;
const walk = (n, tell) => { let s = ''; for (const c of n.childNodes) if (c.nodeType === 1) { const t = tell(c); s += t ?? walk(c, tell); } return s; };

// ---------- Word ----------
async function word(z) {
  const body = all(await z.xml('word/document.xml'), 'body')[0], out = [];
  const boxed = b => { for (let q = b.parentNode; q && q !== body; q = q.parentNode) if (/^(?:Fallback|del)$/.test(q.localName)) return true; return false; };       // a second copy kept for older programs
  const inner = (n, tag) => [...n.children].flatMap(c => c.localName === tag ? [c] : /^(?:sdt|sdtContent|ins|customXml)$/.test(c.localName) ? inner(c, tag) : []);
  const text = p => walk(p, c => c.localName === 't' ? c.textContent : c.localName === 'tab' ? '\t' : /^(?:br|cr)$/.test(c.localName) ? '\n' : c.localName === 'noBreakHyphen' ? '-' : /^(?:del|instrText|pPr|rPr|Fallback|txbxContent)$/.test(c.localName) ? '' : null);
  const blocks = n => { for (const c of n.children) {
    if (c.localName === 'p') { out.push(...text(c).split('\n')); for (const b of all(c, 'txbxContent')) if (!boxed(b) && !all(c, 'txbxContent').some(o => o !== b && o.contains(b))) blocks(b); }
    else if (c.localName === 'tbl') { out.push('', ...table(inner(c, 'tr').map(r => inner(r, 'tc').map(d => all(d, 'p').filter(p => !boxed(p)).map(text).join('\n')))), ''); }
    else if (/^(?:sdt|sdtContent|ins|customXml)$/.test(c.localName)) blocks(c);
  } };
  blocks(body); return out.join('\n');
}
// a table: cells that hold several lines keep them as one, parted by ";"
function table(rows) { return unfold(rows.map(r => r.map((t, x) => ({ x, t: t.split('\n').map(s => s.trim()).filter(Boolean).join('; ') })))).split('\n'); }

// ---------- Excel ----------
async function excel(z, score) {
  const book = await z.xml('xl/workbook.xml'), rels = await z.xml('xl/_rels/workbook.xml.rels'), sty = await z.xml('xl/styles.xml'), sst = await z.xml('xl/sharedStrings.xml');
  const words = n => all(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''), S = sst ? all(sst, 'si').map(words) : [];
  const fmt = new Map(sty ? all(sty, 'numFmt').map(f => [val(f, 'numFmtId'), val(f, 'formatCode')]) : []), xf = sty && all(sty, 'cellXfs')[0] ? kids(all(sty, 'cellXfs')[0], 'xf').map(x => val(x, 'numFmtId')) : [];
  const dated = s => { const id = xf[+s || 0], f = fmt.get(id); return f ? /[dy]|mmm/i.test(f.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) : /^(?:1[4-7]|22|2[7-9]|3[016]|5[0-8])$/.test(id || ''); };
  const zero = all(book, 'workbookPr').some(p => /^(?:1|true)$/.test(val(p, 'date1904') || '')) ? 24107 : 25569, day = v => +v >= 0 && +v < 2958466 ? new Date((Math.floor(+v) - zero) * 864e5).toISOString().slice(0, 10) : v;       // a date that can't be is left as it stands
  const target = new Map(all(rels, 'Relationship').map(r => [val(r, 'Id'), val(r, 'Target')])), sheets = [], hidden = [];
  for (const s of all(book, 'sheet')) {
    const id = [...s.attributes].find(a => a.localName === 'id')?.value, t = target.get(id), d = t && await z.xml(t.startsWith('/') ? t.slice(1) : 'xl/' + t); if (!d) continue;
    (/hidden/i.test(val(s, 'state') || '') ? hidden : sheets).push(all(d, 'row').map(r => { let x = -1; return kids(r, 'c').map(c => {
      const ref = (val(c, 'r') || '').match(/^[A-Z]+/)?.[0]; x = ref ? near([...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, x + 1) : x + 1;
      const kind = val(c, 't'), v = kids(c, 'v')[0]?.textContent ?? ''; return { x, t: kind === 's' ? S[+v] ?? '' : kind === 'inlineStr' ? words(c) : kind === 'e' || kind === 'b' ? '' : v && kind !== 'str' && kind !== 'd' && dated(val(c, 's')) ? day(v) : kind === 'd' ? v.slice(0, 10) : v };
    }); }));
  }
  return best(seen(sheets, hidden), score);
}
const near = (x, next) => x < WIDE ? x : Math.max(next, 0);                              // a cell said to stand past the last column goes beside the one before it
const seen = (shown, hidden) => shown.some(s => s.some(r => r.some(c => c.t.trim()))) ? shown : hidden;       // hidden sheets count only when nothing else has words
const full = row => { const r = []; for (const c of row) if (c.t) { while (r.length < c.x) r.push({ x: r.length, t: '' }); r[c.x] = { x: c.x, t: c.t.replace(/\s*[\r\n]+\s*/g, '; ').replace(/\t/g, ' ').trim() }; } return r; };
function best(sheets, score) { let top = ['', -1]; for (const s of sheets) { const t = unfold(s.map(full)), n = score(t); if (n > top[1]) top = [t, n]; } if (!top[0].trim()) stop('That file has no words in it.'); return top[0]; }

// ---------- OpenDocument, from LibreOffice ----------
async function open(z, score) {
  const d = await z.xml('content.xml'), sheet = all(d, 'spreadsheet')[0], body = all(d, 'text').find(n => n.parentNode.localName === 'body');
  const text = p => walk({ childNodes: [...p.childNodes].map(c => c.nodeType === 3 ? { nodeType: 1, str: c.data } : c) }, c => c.str ?? (c.localName === 'tab' ? '\t' : c.localName === 's' ? ' '.repeat(Math.min(+val(c, 'c') || 1, 20)) : c.localName === 'line-break' ? '\n' : /^(?:annotation|note|tracked-changes)$/.test(c.localName) ? '' : text(c)));
  const cells = r => { let x = 0; const out = []; for (const c of r.children) { if (!/^(?:covered-)?table-cell$/.test(c.localName)) continue; const n = Math.min(+val(c, 'number-columns-repeated') || 1, 200), date = val(c, 'date-value'), t = date ? date.slice(0, 10) : kids(c, 'p').map(text).join('\n'); if (t) for (let k = 0; k < Math.min(n, 40); k++) out.push({ x: near(x + k, (out.at(-1)?.x ?? -1) + 1), t }); x += n; } return out; };
  let room = ROOM;                                                                       // a few repeated rows and cells can stand for millions of words
  const rows = t => all(t, 'table-row').flatMap(r => { const c = cells(r), n = c.length ? Math.min(+val(r, 'number-rows-repeated') || 1, 400) : 1; if ((room -= n * c.reduce((a, k) => a + k.t.length, c.at(-1)?.x || 0)) < 0) stop('That file is too big for a reading plan.'); return Array(n).fill(c); });
  const off = new Set(all(d, 'style').filter(s => all(s, 'table-properties').some(p => val(p, 'display') === 'false')).map(s => val(s, 'name'))), away = t => off.has(val(t, 'style-name'));
  if (sheet) { const ts = kids(sheet, 'table'); return best(seen(ts.filter(t => !away(t)).map(rows), ts.filter(away).map(rows)), score); }
  if (!body) stop('I can’t read that kind of file. Copy the list and paste it here instead.');
  const out = [], blocks = n => { for (const c of n.children) { if (/^(?:p|h)$/.test(c.localName)) out.push(...text(c).split('\n')); else if (c.localName === 'table') out.push('', ...unfold(rows(c).map(full)).split('\n'), ''); else if (/^(?:list|list-item|section|index-body)$/.test(c.localName)) blocks(c); } };
  blocks(body); return out.join('\n');
}
