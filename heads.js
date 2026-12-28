// Famous passages in the search: the headings the Berean Standard Bible itself prints over its passages. Their words and places
// are in heads.json, made by script from the checked reading page (heads.py), never typed here.
const SMALL = new Set('the a an of and or in on at to for from by with is was about story passage chapter bible find show me'.split(' '));
const NUMBERS = { 2: 'two', 3: 'three', 7: 'seven', 10: 'ten', 12: 'twelve', 70: 'seventy', 72: 'seventy two', 4000: 'four thousand', 5000: 'five thousand' };
// lower case, no accents or apostrophes ("Lord’s", "Lord's" and "Lords" are one word), and small numbers as words
const wordsOf = s => s.normalize('NFD').replace(/[\u0300-\u036f'‘’`]/g, '').toLowerCase().replace(/(\d),(\d{3})\b/g, '$1$2').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').flatMap(w => (NUMBERS[w] || w).split(' ')).filter(w => w && !SMALL.has(w));
// "walking" and "walks" find each other, and so do "prayer" and "prayers"
const stem = w => w.length > 4 ? w.replace(/(?:ing|es|ed|s)$/, '') : w;

export function initHeads(App) {
  const { esc, ref } = App; let H = null, at = null;
  const get = () => at ||= App.load('heads.json').then(j => { H = j.map(([i, e, t]) => ({ i, e, t, w: wordsOf(t) })); }).catch(e => { at = null; throw e; });
  const label = (i, e) => { const a = ref(i), z = ref(e), cut = a.lastIndexOf(':'); return i === e ? a : z.startsWith(a.slice(0, cut + 1)) ? `${a}–${z.slice(cut + 1)}` : `${a}–${z.slice(z.lastIndexOf(' ') + 1)}`; };
  // lone: a single word that verses hold as well. Then only a heading of just that word is shown, so the verses keep their place.
  function find(q, lone) {
    const w = wordsOf(q).slice(0, 12), out = []; if (!w.length || w.join('').length < 3) return out;
    for (const h of H) {
      const s = w.map(x => h.w.findIndex(y => y.startsWith(stem(x)))); if (s.includes(-1)) continue;
      const whole = h.w.join(' ') === w.join(' '), more = h.w.length - w.length, row = s.every((k, n) => !n || k === s[n - 1] + 1);
      if (lone ? whole : w.length > 1 || w[0].length > 3) out.push([whole ? 0 : row ? 1 : 2, Math.max(0, more), h]);
    }
    return out.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2].i - b[2].i).slice(0, w.length > 1 ? 6 : 4).map(x => x[2]);
  }
  document.querySelector('#q').addEventListener('focus', () => { get().catch(() => {}); });       // here by the time the first word is typed
  App.headSearch = (q, lone) => {
    if (q.length < 3) return '';
    if (!H) { const box = document.querySelector('#q'), list = document.querySelector('#results'); get().then(() => { if (box.value.trim() === q && (list.classList.contains('on') || document.activeElement === box)) box.dispatchEvent(new Event('input', { bubbles: true })); }).catch(() => {}); return ''; }
    return find(q, lone).map(h => { const l = esc(label(h.i, h.e)); return `<button class="ri go" data-head data-i="${h.i}"${h.e > h.i ? ` data-e="${h.e}" data-l="${l}"` : ''}><span>Passage · ${l}</span>${esc(h.t)}</button>`; }).join('');
  };
}
