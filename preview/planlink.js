// A whole reading plan inside a link. The part of an address after # is never sent to a website, so the plan goes only
// to whoever gets the link. It holds the plan and nothing of the reader's: no check marks, no notes.
// Readings are written as chapter and verse numbers, and a sum at the end catches a link that was cut short or changed.

const sum = b => { let h = 0x811c9dc5; for (const x of b) h = Math.imul(h ^ x, 0x01000193) >>> 0; return h; };
const zig = n => n < 0 ? -2 * n - 1 : 2 * n, zag = n => n % 2 ? -(n + 1) / 2 : n / 2;
const MOST = 5000, BIG = 4e5;

// CH: every chapter's first verse and number of verses; chOf: the chapter of each verse
export function pack(p, { CH, chOf }) {
  const out = [], num = n => { while (n > 127) { out.push(n % 128 + 128); n = Math.floor(n / 128); } out.push(n); }, int = n => num(zig(n));
  const str = s => { const b = new TextEncoder().encode(s); num(b.length); out.push(...b); };
  const next = [], days = p.days || [], dated = days[0]?.at != null;           // next[c]: where column c would carry on
  const span = (r, col) => { num(r.length / 2); for (let j = 0; j < r.length; j += 2) {
    const a = r[j], z = r[j + 1], ca = chOf[a], cz = chOf[z], full = z === CH[cz].s + CH[cz].n - 1, on = next[col] ?? 0, same = a === on;
    num((cz - ca) * 4 + (full ? 2 : 0) + (same ? 1 : 0)); if (!same) { int(ca - (chOf[on] ?? 0)); num(a - CH[ca].s); } if (!full) num(z - CH[cz].s); next[col] = z + 1;
  } };
  num(1); str(p.src || ''); str(p.name || ''); num((p.unit === 'week' ? 1 : 0) + (dated ? 2 : 0)); int(p.day0); num(p.wk ?? 127); num(days.length);
  let at = 0, w = 0, n = 0, m = '';
  for (const d of days) {
    const mine = d.m ? d.m.join() : '', f = (mine ? 1 : 0) + (mine && mine === m ? 2 : 0) + (d.w != null ? 4 : 0) + (d.n != null ? 8 : 0) + (d.x ? 16 : 0) + (d.t ? 32 : 0);
    num(d.r.length * 64 + f); if (dated) { int(d.at - at - 1); at = d.at; }
    d.r.forEach((r, k) => span(r, k)); if (mine && mine !== m) span(d.m, 'm'); if (mine) m = mine;
    if (d.w != null) { int(d.w - w); w = d.w; } if (d.n != null) { int(d.n - n - 1); n = d.n; } if (d.x) str(d.x); if (d.t) str(d.t);
  }
  const s = sum(out); out.push(s >>> 24, s >>> 16 & 255, s >>> 8 & 255, s & 255);
  return new Uint8Array(out);
}

// null when anything at all doesn't add up
export function unpack(b, { CH, chOf }) {
  try {
    const end = b.length - 4; if (end < 6 || sum(b.subarray(0, end)) !== ((b[end] << 24 | b[end + 1] << 16 | b[end + 2] << 8 | b[end + 3]) >>> 0)) return null;
    let i = 0; const stop = () => { throw 0; }, N = chOf.length;
    const num = () => { let n = 0, k = 1, x; do { if (i >= end || k > 2 ** 42) stop(); x = b[i++]; n += (x & 127) * k; k *= 128; } while (x > 127); return n; }, int = () => zag(num());
    const str = most => { const l = num(); if (i + l > end) stop(); const s = new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(i, i + l)); i += l; return s.slice(0, most); };
    const next = [], span = col => { const l = num(), r = []; if (l < 1 || l > 30) stop(); for (let j = 0; j < l; j++) {
      const t = num(), on = next[col] ?? 0; let a = on; if (!(t & 1)) { const c = CH[(chOf[on] ?? 0) + int()], v = num(); if (!c || v >= c.n) stop(); a = c.s + v; }
      const c = CH[chOf[a] + Math.floor(t / 4)]; if (!c) stop(); let z = c.s + c.n - 1; if (!(t & 2)) { const v = num(); if (v >= c.n) stop(); z = c.s + v; }
      if (a >= N || z < a) stop(); r.push(a, z); next[col] = z + 1;
    } return r; };
    if (num() !== 1) stop();
    const src = str(20), p = { name: str(60) }, k = num(), dated = !!(k & 2), okDay = n => Number.isInteger(n) && Math.abs(n) < 2e5 ? n : stop(); if (k & 1) p.unit = 'week';
    p.day0 = okDay(int()); p.wk = num(); if (p.wk < 1 || p.wk > 127) stop();
    const n = num(); if (n > MOST || !n === !src) stop(); if (src) p.src = src; else p.days = []; let at = 0, w = 0, no = 0, m = null;
    for (let d = 0; d < n; d++) {
      const f = num(), o = { r: [] }, l = Math.floor(f / 64); if (l > 60) stop(); if (dated) o.at = at = okDay(at + 1 + int());
      for (let j = 0; j < l; j++) o.r.push(span(j)); if (f & 1) o.m = m = f & 2 ? m ?? stop() : span('m');
      if (f & 4) o.w = w += int(); if (f & 8) o.n = no += 1 + int(); if (f & 16) o.x = str(300); if (f & 32) o.t = str(300);
      p.days.push(o);
    }
    return i === end ? p : null;
  } catch (e) { return null; }
}

const through = async (bytes, stream) => {
  const r = new Blob([bytes]).stream().pipeThrough(stream).getReader(), all = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > BIG) throw 0; all.push(value); }
  const o = new Uint8Array(n); n = 0; for (const x of all) { o.set(x, n); n += x.length; } return o;
};
const to64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export async function toCode(p, B) {
  const b = pack(p, B); let best = 'a' + to64(b);
  try { const z = 'b' + to64(await through(b, new CompressionStream('deflate-raw'))); if (z.length < best.length) best = z; } catch (e) {}      // an older browser: a longer link
  return 'plan-' + best;
}
export const findCode = text => (String(text).match(/plan-[ab][A-Za-z0-9_-]{8,}/) || [])[0] || '';
export async function fromCode(code, B) {
  const m = /^plan-([ab])([A-Za-z0-9_-]+)$/.exec(code); if (!m || code.length > BIG) return null;
  try { const b = from64(m[2]); return unpack(m[1] === 'a' ? b : await through(b, new DecompressionStream('deflate-raw')), B); } catch (e) { return null; }
}
