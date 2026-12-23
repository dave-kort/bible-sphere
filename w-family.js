// Family stars: a line of descent, or the kinship between any two people, drawn as a thread of the verses that name them.
export function init(App, hub) {
const { T, vb, ref, esc, clip, bColor, fmtYear } = App, $ = s => document.querySelector(s);
let W = null, A = '', B = '', chain = null, err = '', title = '';
const nm = k => W.PEOPLE[k].n.replace(/\s*\(.*?\)/g, '');
const GOD = () => W.PEOPLE.findIndex(p => p.n === 'God');
function find(s) {
  const q = s.trim().toLowerCase(); if (!q) return -1; let best = -1, sc = -1;
  W.PEOPLE.forEach((p, k) => { const base = p.lc.replace(/\s*\(.*?\)/g, ''), m = p.lc === q ? 3 : base === q ? 2 : p.lc.startsWith(q) || p.aka.some(a => a.toLowerCase() === q) ? 1 : 0; const v = m ? (m >= 2 ? 2 : 1) * 1e5 + p.v.length : -1; if (v > sc) { sc = v; best = k; } }); return sc < 0 ? -1 : best;
}
const links = k => { const p = W.PEOPLE[k]; return [...(p.fa || []).map(j => [j, 'pa']), ...(p.mo || []).map(j => [j, 'pa']), ...(p.ch || []).map(j => [j, 'ch']), ...(p.pa || []).map(j => [j, 'sp']), ...(p.sib || []).map(j => [j, 'si'])]; };
function path(a, b, kinds) {
  const god = GOD(), from = new Map([[a, null]]), q = [a];
  for (const u of q) { if (u === b) break; for (const [v, r] of links(u)) if (v !== god && !from.has(v) && (!kinds || kinds.includes(r))) { from.set(v, [u, r]); q.push(v); } }
  if (!from.has(b)) return null; const out = []; for (let x = b; x != null;) { const f = from.get(x); out.unshift({ k: x, r: f && f[1] }); x = f ? f[0] : null; } return out;
}
// how this person relates to the one before them
const word = (o, prev) => { const f = W.PEOPLE[o.k].g === 'Female', w = { pa: f ? 'mother' : 'father', ch: f ? 'daughter' : 'son', sp: f ? 'wife' : 'husband', si: f ? 'sister' : 'brother' }[o.r]; return `${w} of ${nm(prev.k)}`; };
function place(c) {
  c.forEach((o, n) => { const v = W.PEOPLE[o.k].v, by = n ? new Set(W.PEOPLE[c[n - 1].k].v) : null; o.v = (by && v.find(i => by.has(i))) ?? v[0]; });
  if (c.length > 1) { const nx = new Set(W.PEOPLE[c[1].k].v); c[0].v = W.PEOPLE[c[0].k].v.find(i => nx.has(i)) ?? c[0].v; }
  return c.filter(o => o.v != null);
}
function light() {
  const v = [], names = new Map(); for (const o of chain) { if (v[v.length - 1] !== o.v) v.push(o.v); const has = names.get(o.v) || []; if (!has.includes(nm(o.k))) has.push(nm(o.k)); names.set(o.v, has); }
  for (const [k, a] of names) names.set(k, a.length > 2 ? `${a[0]} to ${a[a.length - 1]}` : a.join(', ')); chain.stops = v; chain.names = names;
  App.showStrand(v.length > 1 ? v : [v[0], v[0]], title, names);
}
function relate(a, b, label, kinds) {
  err = ''; chain = null; A = nm(a); B = nm(b); const c = a === b ? null : kinds ? path(a, b, kinds) : path(a, b, ['ch']) || path(a, b, ['pa']) || path(a, b);
  if (!c) err = a === b ? 'Choose two different people.' : `No family connection between ${nm(a)} and ${nm(b)} is recorded in this data.`;
  else { chain = place(c); title = label || `<b>${esc(nm(a))}</b> to <b>${esc(nm(b))}</b> · ${c.length - 1} link${c.length === 2 ? '' : 's'}`; }
  hub.render({}); if (chain) light(); else App.clearFocus('thread');
}
const line = () => relate(W.PEOPLE.findIndex(p => p.n === 'Adam'), W.PEOPLE.findIndex(p => p.n === 'Jesus Christ'), '<b>Adam to Jesus</b> · the family line', ['ch']);
hub.views.family = {
  title: 'Family stars',
  render() {
    if (!W) { App.world.then(w => { W = w; hub.render(); }); return '<div class="empty">Gathering the families…</div>'; }
    const TRY = [['Ruth', 'David'], ['Moses', 'David'], ['Esau', 'Solomon'], ['Noah', 'Jesus Christ'], ['Jonathan', 'Bathsheba']];
    return `<p class="empty" style="margin:6px 0">Trace the line from Adam to Jesus, or see how any two people are related.</p>
      <button class="chip gold" data-act="line">Adam to Jesus</button>
      <form style="margin-top:10px"><label class="thf"><span>Who</span><input class="fin" id="faA" value="${esc(A)}" placeholder="Ruth" autocomplete="off"></label><label class="thf"><span>And</span><input class="fin" id="faB" value="${esc(B)}" placeholder="David" autocomplete="off"></label><button class="chip">How are they related?</button></form>
      <div class="wrow">${TRY.map(([a, b]) => `<button class="chip" data-pair="${a}|${b}">${a} and ${b.replace(' Christ', '')}</button>`).join('')}</div>
      ${err ? `<p class="therr" role="alert">${esc(err)}</p>` : ''}
      ${chain ? `<div class="thn"><span class="big">${chain.length - 1}</span><span>${chain.slice(1).every(o => o.r === 'ch') ? 'generations' : 'family links'}</span></div><div class="thb"><button class="chip gold" data-act="ride">Ride the line</button></div>
        <ol class="thc">${chain.map((o, n) => { const p = W.PEOPLE[o.k]; return `<li style="--c:${bColor(vb[o.v])}"><button data-i="${o.v}"><b>${esc(nm(o.k))}${n ? ` <span style="font:400 13px var(--sans);color:var(--mute)">${esc(word(o, chain[n - 1]))}</span>` : ''}</b><span style="font-size:15px">${esc(ref(o.v))} · ${esc(clip(T[o.v], 84))}</span></button></li>`; }).join('')}</ol>` : ''}
      <p class="credit">Family links: Theographic Bible Metadata (CC BY-SA 4.0). From David on, the line to Jesus follows Joseph’s family as Matthew 1 gives it; Luke 3 gives a different list. Biblical genealogies can skip generations.</p>`;
  },
  submit() { A = $('#faA').value; B = $('#faB').value; const a = find(A), b = find(B); if (a < 0 || b < 0) { err = `I can’t find anyone called “${a < 0 ? A : B}”.`; chain = null; App.clearFocus('thread'); hub.render({}); return; } relate(a, b); },
  click(e, a) {
    const p = e.target.closest('[data-pair]'); if (p) { const [x, y] = p.dataset.pair.split('|'); relate(find(x), find(y)); return true; }
    if (a === 'line') line();
    if (a === 'ride' && chain) { const c = chain, plain = title.replace(/<.*?>/g, '').replace(/ · .*/, ''); App.closeSide(); App.rideStrand(c.stops, plain, () => { if (chain === c) { hub.open('family'); light(); } }); }
  }
};
}
