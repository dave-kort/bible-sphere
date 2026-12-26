// A copy for a computer: the whole site in one web page that opens from a folder with no internet at all.
// It is put together here, in the browser, from the very files the site is made of. Each one is checked against its
// fingerprint in files.json first, so the copy can't differ from the site, and nothing has to be made again when the site changes.
// A page opened from a folder may not load anything beside itself, only play sound. So everything goes inside the one page:
// code as addresses that carry their own text, and the data packed small in blocks that boot() below hands to the site.

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u8 => { if (u8.toBase64) return u8.toBase64(); let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
const squeeze = async (u8, how) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream(how))).arrayBuffer());
const data = (type, u8) => `data:${type};base64,${b64(u8)}`;
export const canMake = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

// This runs first inside the copy. It is written out as text, so it leans on nothing outside itself.
function boot(info) {
  const block = f => document.querySelector(`script[data-f="${f}"]`), un = Uint8Array.fromBase64 ? s => Uint8Array.fromBase64(s) : s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const read = async f => new Uint8Array(await new Response(new Blob([un(block(f).textContent)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const net = window.fetch.bind(window), known = /^(?:\.\/)?([\w./-]+)$/;
  window.fetch = async (u, o) => { const f = typeof u === 'string' && u.match(known)?.[1]; return f && block(f) ? new Response(await read(f), { headers: { 'content-type': 'application/json' } }) : net(u, o); };
  // the recordings, if they lie in the Recordings folder beside this page: which folder holds each reader, Old and New Testament
  const found = {}, dirs = { souer: ['BSB_00_Souer_OT', 'BSB_00_Souer_NT', 'Bob Souer', 'souer'], hays: ['BSB_00_Chapters_Hays', 'Barry Hays', 'hays'], gilbert: ['Jordan Gilbert', 'gilbert'] }, end = { souer: '', hays: '_H', gilbert: '_G' };
  const plays = src => new Promise(r => { const a = new Audio(), done = x => { clearTimeout(t); a.removeAttribute('src'); r(x); }, t = setTimeout(done, 5000, false); a.preload = 'metadata'; a.onloadedmetadata = () => done(true); a.onerror = () => done(false); a.src = src; });
  async function look() {
    await Promise.all(Object.keys(dirs).flatMap(k => [['ot', 'BSB_01_Gen_001'], ['nt', 'BSB_57_Phm_001']].map(async ([part, one]) => {
      const at = ['Recordings/', ...dirs[k].flatMap(d => [`Recordings/${d}/`, `Recordings/${d}/${d}/`])].map(encodeURI), has = await Promise.all(at.map(d => plays(d + one + end[k] + '.mp3')));
      const i = has.indexOf(true); (found[k] ||= {})[part] = i < 0 ? '' : at[i];
    })));
    return found;
  }
  window.BS_FILE = { ...info, found, look, sound: (k, name) => { const d = found[k]?.[+name.slice(4, 6) < 40 ? 'ot' : 'nt']; return d ? d + name : ''; } };
  look();
  // two windows opened from a folder count as strangers to each other, so the sphere's own window is spoken to directly
  if (location.protocol === 'file:') {
    const wins = new Set(), open = window.open; if (window.opener) wins.add(window.opener);
    window.open = (...a) => { const w = open.apply(window, a); if (w) wins.add(w); return w; };
    window.BroadcastChannel = class {
      constructor(n) { this.n = n; addEventListener('message', e => { if (e.data?.room !== n || !e.source) return; wins.add(e.source); this.onmessage?.({ data: e.data.say }); }); }
      postMessage(say) { for (const w of wins) if (!w.closed) w.postMessage({ room: this.n, say }, '*'); }
      close() {}
    };
  }
}

// list: files.json. get(f): the bytes of a file of the site. home: the site's address. words: with the Hebrew and Greek.
export async function makeCopy({ list, get, home, words = true, day, step = () => {} }) {
  const files = Object.keys(list.files), SELF = 'download.js', js = files.filter(f => /\.m?js$/.test(f) && f !== SELF), blocks = [...files.filter(f => f.endsWith('.json')), ...Object.keys(list.more.times), ...(words ? Object.keys(list.more.orig) : [])];
  let done = 0; const all = files.length + blocks.length, took = f => { step(Math.min(0.9, ++done / all)); return f; };
  const text = async f => dec.decode(await get(f)), must = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('The page has changed: ' + a); return s.replace(a, () => b); };

  // ----- the code: every piece gets a name of its own, because pieces that carry their own text can't point beside themselves
  const name = p => p === 'three/three.module.min.js' ? 'three' : p.startsWith('three/jsm/') ? 'three/addons/' + p.slice(10) : 'site/' + p, map = {};
  for (const f of js) {
    let s = await text(f); took(f);
    if (!f.startsWith('pdf/') && f !== 'three/three.module.min.js') {
      s = s.replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.\.?\/[^'"]+)\2/g, (m, a, q, p) => { const to = new URL(p, 'https://x/' + f).pathname.slice(1); if (to !== SELF && !js.includes(to)) throw new Error(f + ' asks for ' + p); return a + q + name(to) + q; });
      s = s.replaceAll('import.meta.url', "'https://copy.invalid/'");      // a piece inside the page has no address of its own
    }
    map[name(f)] = data('text/javascript;charset=utf-8', enc.encode(s));
  }
  // the PDF reader looks for its other half in a file; here it is handed over beforehand
  if (map['site/pdf/pdf.min.mjs']) { map['site/pdf/reader'] = map['site/pdf/pdf.min.mjs']; map['site/pdf/pdf.min.mjs'] = data('text/javascript;charset=utf-8', enc.encode("import*as W from'site/pdf/pdf.worker.min.mjs';globalThis.pdfjsWorker=W;export*from'site/pdf/reader';")); }

  // ----- the page and its looks
  let h = await text('./'), fonts = await text('fonts/fonts.css');
  for (const [u, f] of [...fonts.matchAll(/url\(([\w.-]+\.woff2)\)/g)]) fonts = fonts.replaceAll(u, `url(${data('font/woff2', await get('fonts/' + f))})`);
  const css = s => `<style>\n${s.replace(/<\/style/gi, '<\\/style')}\n</style>`;
  h = must(h, '<link rel="stylesheet" href="fonts/fonts.css">', css(fonts));
  for (const f of ['read.css', 'sphere.css']) h = must(h, `<link rel="stylesheet" href="${f}">`, css(await text(f)));
  h = must(h, '<link rel="manifest" href="manifest.webmanifest">\n', ''); h = must(h, '<link rel="apple-touch-icon" href="icons/icon-180.png">\n', '');
  h = must(h, 'href="icons/icon-192.png"', `href="${data('image/png', await get('icons/icon-192.png'))}"`);
  h = h.replace(/<link rel="canonical"[^>]*>\n/, '').replace(/<meta (?:property="og:|name="twitter:)[^>]*>\n/g, '');
  const info = { v: list.v, day, home, words, zips: ZIPS };
  h = must(h, '<head>', `<head>\n<!-- Bible Sphere in one page, made ${day} from ${home}, version ${list.v} -->`);
  h = must(h, '</title>', `</title>\n<script>(${boot})(${JSON.stringify(info).replace(/</g, '\\u003c')})</script>`);
  const im = h.match(/<script type="importmap">.*?<\/script>/)?.[0]; if (!im) throw new Error('The page has changed: importmap');
  const out = [];
  for (const f of blocks) { out.push(`<script type="text/plain" data-f="${f}">${b64(await squeeze(await get(f), 'gzip'))}</script>\n`); took(f); }
  h = must(h, im, `<script type="importmap">${JSON.stringify({ imports: map })}</script>`);
  h = must(h, '<script type="module" src="app.js"></script>', out.join('') + '<script type="module">import "site/app.js";</script>');
  return enc.encode(h);
}

// ---------- the zip it comes in ----------
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = u8 => { let c = -1; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export async function zip(entries, now = new Date()) {
  const parts = [], dir = []; let at = 0; const t = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, d = Math.max(0, now.getFullYear() - 1980) << 9 | now.getMonth() + 1 << 5 | now.getDate();
  for (const [name, u8] of entries) {
    let body = u8, how = 0; try { const z = await squeeze(u8, 'deflate-raw'); if (z.length < u8.length) { body = z; how = 8; } } catch (e) {}      // an older browser leaves it as it is
    const n = enc.encode(name), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), sum = crc(u8);
    h.setUint32(0, 0x04034b50, true); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 0x0314, true);
    for (const [v, o] of [[h, 4], [c, 6]]) { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 4, how, true); v.setUint16(o + 6, t, true); v.setUint16(o + 8, d, true); v.setUint32(o + 10, sum, true); v.setUint32(o + 14, body.length, true); v.setUint32(o + 18, u8.length, true); v.setUint16(o + 22, n.length, true); }
    c.setUint32(38, 0o100644 << 16 >>> 0, true); c.setUint32(42, at, true);
    parts.push(h, n, body); dir.push(c, n); at += 30 + n.length + body.length;
  }
  const size = dir.reduce((a, x) => a + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, entries.length, true); e.setUint16(10, entries.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e], { type: 'application/zip' });
}

export const ZIPS = [['Bob Souer', 'New Testament, 0.9 GB', 'https://openbible.com/audio/souer/BSB_00_Souer_NT.zip'], ['Bob Souer', 'Old Testament, 4.2 GB', 'https://openbible.com/audio/souer/BSB_00_Souer_OT.zip'], ['Barry Hays', 'whole Bible, 3.7 GB', 'https://openbible.com/audio/hays/BSB_00_Chapters_Hays.zip']];
const lines = a => enc.encode(a.join('\r\n') + '\r\n');
export async function makeZip(o) {
  const page = await makeCopy(o), top = 'Bible Sphere/'; o.step?.(0.95);
  const paper = await Promise.all([['fonts/LICENSE.txt', 'Letters (fonts).txt'], ['three/LICENSE', 'Sphere drawing (three.js).txt'], ['pdf/LICENSE', 'PDF reader (pdf.js).txt']].map(async ([f, n]) => [`${top}Licenses/${n}`, await o.get(f)]));
  return { page, zip: await zip([
    [top + 'Bible Sphere.html', page],
    [top + 'Read me first.txt', lines(['Bible Sphere, a copy for this computer', '', 'Double-click the file called "Bible Sphere". It opens in your web browser and needs no internet.', '', 'Keep the file where it is once you start using it. Your notes and check marks stay in the', 'browser and belong to this copy. To carry them over from the website, open Settings, then', 'Backup there, save the file, and open it under Backup here.', '', 'If the page stays empty, update your web browser and open it again.', '', 'To listen with no internet, see the Recordings folder.', '', `Made ${o.day} from ${o.home}`, `Version ${o.list.v}`])],
    [top + 'Recordings/Where the recordings go.txt', lines(['The recordings are large, so they come separately, straight from the Berean Bible\'s publisher.', 'Take only the readers you want:', '', ...ZIPS.map(([a, b, c]) => `${a}, ${b}\r\n  ${c}\r\n`), 'Unzip what you downloaded into this Recordings folder. Then open Bible Sphere again.', 'Settings, then "This copy and recordings", shows which readers it found.'])],
    ...paper]) };
}
