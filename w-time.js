// Time machine: drag from Creation to the last letters; verses kindle as their chapter's year arrives.
export function init(App, hub) {
const { N, T, vb, CH, CHRON, fmtYear, esc, ref } = App;
const $ = s => document.querySelector(s), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let W = null, p = 0, playing = false, evs = [], shown = '';
// half by the calendar, half by how much happens: quiet centuries pass quickly, crowded ones slow down
const ys = [...CHRON.year].sort((a, b) => a - b), Y0 = ys[0], Y1 = ys[ys.length - 1];
const rank = y => { let a = 0, b = ys.length; while (a < b) { const m = (a + b) >> 1; if (ys[m] <= y) a = m + 1; else b = m; } return a / ys.length; };
const TAB = Array.from({ length: Y1 - Y0 + 1 }, (_, k) => 0.5 * k / (Y1 - Y0) + 0.5 * (rank(Y0 + k) - rank(Y0)) / (1 - rank(Y0) || 1));
const pos = y => TAB[Math.max(0, Math.min(TAB.length - 1, y - Y0))];
const yearAt = q => { let a = 0, b = TAB.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (TAB[m] <= q + 1e-9) a = m; else b = m - 1; } return Y0 + a; };
const cp = CHRON.year.map(pos);
function paint() {
  const a = App.fx.a;
  for (let c = 0; c < CH.length; c++) { const d = p - cp[c], v = d < -1e-9 ? 0.03 : 0.42 + 2.1 * Math.exp(-d / 0.012); a.fill(v, CH[c].s, CH[c].s + CH[c].n); }
  App.fx.touch();
}
const mode = { view: 'time', label: 'Time machine', stop() { playing = false; App.fx.on = false; } };
const chips = (ks, attr) => ks.map(k => `<button class="tag" data-${attr}="${k}">${esc((attr === 'person' ? W.PEOPLE : W.PLACES)[k].n)}</button>`).join('');
function update() {
  const y = yearAt(p); paint(); hub.label(`◷ ${fmtYear(y)}`);
  const yEl = $('#tmY'); if (!yEl || !W) return;
  yEl.textContent = (y > -4003 && y < 90 ? 'c. ' : '') + fmtYear(y); const sl = $('#tmS'); if (document.activeElement !== sl || playing) sl.value = p * 1000; sl.setAttribute('aria-valuetext', fmtYear(y));
  let k = evs.length - 1; while (k > 0 && evs[k].y > y) k--;
  const now = evs.slice(Math.max(0, k - 3), k + 1).reverse(), key = now.map(e => e.t + e.v).join('|'); if (key === shown) return; shown = key;
  $('#tmE').innerHTML = now.map((e, n) => `<li><button${e.v != null ? ` data-i="${e.v}"` : ''}><small>${esc(fmtYear(e.y))}</small>${n ? esc(e.t) : `<b>${esc(e.t)}</b>`}</button></li>`).join('');
  const pp = [...new Set(now.flatMap(e => e.pp || []))].filter(q => W.PEOPLE[q] && W.PEOPLE[q].n !== 'God');
  const alive = W.PEOPLE.map((q, j) => j).filter(j => { const q = W.PEOPLE[j]; return q.by != null && q.dy != null && q.by <= y && q.dy >= y; });
  const all = [...new Set([...pp, ...alive])].slice(0, 14); $('#tmP').innerHTML = all.length ? chips(all, 'person') : '<span class="credit" style="margin:0">No one is named at this point in the record.</span>';
  const pl = [...new Set(now.flatMap(e => e.pl || []))].filter(q => W.PLACES[q]?.lat != null).slice(0, 8);
  $('#tmL').innerHTML = chips(pl, 'place'); W.drawMap($('#tmM'), pl, false);
}
hub.views.time = {
  title: 'Time machine',
  render() {
    if (!W) { App.world.then(w => { W = w; evs = w.EVENTS.filter(e => e.y != null && !/^Lifetime of/.test(e.t)).sort((a, b) => a.y - b.y); hub.render(); }); return '<div class="empty">Winding back the years…</div>'; }
    shown = '';
    return `<div class="thn" style="margin-top:12px"><span class="big" id="tmY"></span></div>
      <input class="wrange" id="tmS" type="range" min="0" max="1000" step="0.5" aria-label="Year" value="${p * 1000}">
      <div class="wrow"><button class="chip gold" data-act="play">${playing ? 'Pause' : p >= 1 ? 'Play again' : '▶ Let time run'}</button><button class="chip" data-act="stop">Light everything</button></div>
      <ul class="tl" id="tmE"></ul><div class="map"><canvas id="tmM"></canvas><span>Where it is happening</span></div><div class="tags" id="tmL"></div>
      <div class="sec"><span><b>In the story now</b></span></div><div class="tags" id="tmP"></div>
      <p class="credit">Years follow Ussher’s traditional dating and are estimates. Verses light by the year their chapter is set in. Events and people: Theographic Bible Metadata (CC BY-SA 4.0).</p>`;
  },
  after() { if (W) { this.enter(); update(); } },
  enter() { if (hub.mode !== mode) { hub.start(mode); App.clearFocus(); App.fx.on = true; paint(); } },
  input(e) { if (e.target.id === 'tmS') { if (playing) { playing = false; $('[data-act=play]').textContent = '▶ Let time run'; } p = e.target.value / 1000; update(); } },
  click(e, a) {
    const pe = e.target.closest('[data-person]'), pl = e.target.closest('[data-place]');
    if (pe || pl) { hub.stop(); App.emit(pe ? 'openPerson' : 'openPlace', +(pe || pl).dataset[pe ? 'person' : 'place']); return true; }
    if (a === 'play') { if (!playing && p >= 1) p = 0; playing = !playing; this.enter(); hub.render(); }
    if (a === 'stop') { hub.stop(); App.openSide('wonders', {}); App.closeSide(); }
  }
};
App.on('frame', dt => { if (!playing) return; p = Math.min(1, p + dt / (RM ? 180 : 110)); if (p >= 1) { playing = false; hub.render(); } else update(); });
}
