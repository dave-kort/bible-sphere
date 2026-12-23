// BSB Sphere: the Wonders panel. A hub for the larger instruments, each in its own small module.
import * as music from './w-music.js';
import * as time from './w-time.js';
import * as family from './w-family.js';
import * as daily from './w-daily.js';
import * as night from './w-night.js';
const $ = s => document.querySelector(s);
export function init(App) {
const { N, T, vb, ref, esc, clip, bColor, toast } = App;
const css = document.createElement('style');
css.textContent = `
.wg{display:grid;gap:8px;margin-top:12px}
.wc{display:grid;grid-template-columns:38px 1fr;gap:2px 10px;text-align:left;padding:12px;border-radius:14px;border:1px solid var(--line);background:rgba(255,255,255,.025);transition:background .2s,border-color .2s}
.wc:hover{background:rgba(242,153,74,.08);border-color:rgba(242,153,74,.4)}
.wc i{grid-row:1/3;font:normal 22px/38px var(--serif);height:38px;text-align:center;border-radius:10px;background:rgba(242,153,74,.1);color:var(--gold)}
.wc b{font:600 20px/1.15 var(--serif);color:var(--ink)}
.wc span{font-size:13.5px;line-height:1.4;color:var(--mute)}
.wrow{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
.wrange{width:100%;accent-color:var(--gold);height:32px;margin:0}
.wcap{font:500 18px/1.45 var(--serif);color:#ddd6c4;margin:10px 0}
#wmode{position:fixed;left:50%;top:calc(18px + var(--sat));transform:translateX(-50%);z-index:4;display:none;align-items:center;gap:4px;padding:4px 4px 4px 16px;border-radius:999px;font-size:14px;white-space:nowrap}
#wmode.on{display:flex}
#wmode button:first-child{height:36px;font-weight:600}
body.side #wmode,body.riding #wmode{display:none}
@media (min-width:701px){body.side #caption{left:calc(50vw + var(--sw)/2 + 8px);width:min(700px,calc(100vw - var(--sw) - 80px))}}
.echo{padding:10px 0;border-bottom:1px solid var(--line)}
.echo>button{display:block;width:100%;text-align:left;border-radius:10px;padding:6px 8px;margin:0 -8px;width:calc(100% + 16px)}
.echo>button:hover,.echo.on>button{background:rgba(255,255,255,.06)}
.echo em{font:500 16px/1.4 var(--serif);color:#ddd6c4;display:block;margin:2px 0 6px}
.echo b{font-size:13px}
.echo .wd{display:flex;flex-wrap:wrap;gap:6px;font-size:12.5px;color:var(--gold);margin-top:2px}
.echo .wd span{font-family:var(--orig);font-size:15px}
.pprev{display:block;max-width:100%;max-height:380px;margin:12px auto;border-radius:12px;border:1px solid var(--line)}
@media (max-width:700px){#wmode{top:auto;bottom:calc(164px + var(--sab))}body.reading #wmode{display:none}body.wmode #caption{bottom:calc(214px + var(--sab))}}
`;
document.head.appendChild(css);

// one mode at a time holds the sphere's light; a small pill keeps it in reach when the panel is closed
const pill = document.createElement('div'); pill.id = 'wmode'; pill.className = 'glass'; pill.setAttribute('role', 'status');
pill.innerHTML = '<button></button><button class="ib" aria-label="Stop">×</button>'; document.body.appendChild(pill);
let mode = null, view = 'home';
const hub = App.wonders = {
  views: {},
  start(m) { if (mode && mode !== m) hub.stop(); mode = m; pill.classList.add('on'); document.body.classList.add('wmode'); hub.label(m.label); },
  label(t) { pill.firstChild.textContent = t; },
  stop() { const m = mode; mode = null; pill.classList.remove('on'); document.body.classList.remove('wmode'); if (m) m.stop(); },
  get mode() { return mode; },
  open(v, o = {}) { view = v; App.openSide('wonders', o); },
  is: v => App.sideName === 'wonders' && view === v,
  render(o = { keepScroll: true }) { if (App.sideName === 'wonders') App.renderSide(o); }
};
pill.firstChild.onclick = () => hub.open(mode.view);
pill.lastChild.onclick = () => { hub.stop(); hub.render(); };
App.onEscape = () => { if (document.body.classList.contains('compline')) { hub.views.night.end(); return true; } if (mode && !App.sideName) { hub.stop(); return true; } return false; };

// =============== gravity ===============
const top = Array.from({ length: N }, (_, i) => i).sort((a, b) => App.degree[b] - App.degree[a]).slice(0, 25);
const grav = { view: 'gravity', label: 'Gravity', stop() { App.gravity = false; } };
const turnOn = () => { hub.start(grav); App.gravity = true; App.stopJourney(); App.clearFocus(); App.clearSel(); App.resetView(); };
hub.views.gravity = {
  title: 'Gravity', render: () => `<p class="empty" style="margin:6px 0">Each verse swells with the number of other verses it is linked to, so the ones that hold the web together outshine the rest.</p>
    <button class="chip gold" data-act="grav">${App.gravity ? 'Release gravity' : 'Turn on gravity'}</button>
    <div class="sec"><span><b>The most connected verses</b></span><span>links</span></div>
    ${top.map((i, n) => `<button class="li" data-i="${i}"><span><span style="color:${bColor(vb[i])};font-weight:600">${n + 1}. ${esc(ref(i))}</span><span class="sub">${esc(clip(T[i], 90))}</span></span><small>${App.degree[i]}</small></button>`).join('')}`,
  enter() { if (!App.gravity) turnOn(); },
  click(e, a) { if (a === 'grav') { if (App.gravity) hub.stop(); else turnOn(); hub.render(); } }
};

// =============== hidden echoes ===============
let E = null, eTab = 'words', eN = 25, eOn = -1;
hub.views.echoes = {
  title: 'Hidden echoes',
  render() {
    if (!E) { App.load('echoes.json').then(d => { E = d; hub.render(); }, () => toast('Could not load the echoes')); return '<div class="empty">Listening for echoes…</div>'; }
    const list = E[eTab];
    return `<p class="empty" style="margin:6px 0">Pairs of verses that sound alike, yet have <b>no cross-reference</b> between them in this sphere’s data. ${eTab === 'words' ? 'These share rare Hebrew, Aramaic or Greek words.' : 'These say something similar across the two Testaments, matched by meaning.'}</p>
      <div class="wrow"><button class="chip${eTab === 'words' ? ' on' : ''}" data-act="words">Rare shared words</button><button class="chip${eTab === 'sense' ? ' on' : ''}" data-act="sense">Same thought, OT to NT</button><button class="chip" data-act="any">Surprise me</button></div>
      ${list.slice(0, eN).map((p, k) => this.card(p, k)).join('')}
      ${eN < list.length ? `<button class="xmore" data-act="more">Show more of ${list.length}</button>` : ''}
      <p class="credit">Found by computer, using the original-language word lists and open AI models run offline. They have not been checked by a scholar. Some will be coincidence; treat each as a question to explore.</p>`;
  },
  card([a, b, w], k) {
    return `<div class="echo${k === eOn ? ' on' : ''}"><button data-echo="${k}">${[a, b].map(i => `<b style="color:${bColor(vb[i])}">${esc(ref(i))}</b><em>${esc(clip(T[i], 220))}</em>`).join('')}
      ${w ? `<div class="wd">${w.map(x => { const L = E.lex[x]; return `<div><span dir="auto">${esc(L[0])}</span> ${esc(L[1])} “${esc(L[2])}”</div>`; }).join('')}</div>` : ''}</button></div>`;
  },
  show(k) { eOn = k; const [a, b] = E[eTab][k]; hub.render(); App.showStrand([a, b], `Echo · <b>${esc(ref(a))}</b> and <b>${esc(ref(b))}</b>`); },
  click(e, a) {
    const c = e.target.closest('[data-echo]'); if (c) { this.show(+c.dataset.echo); return; }
    if (a === 'words' || a === 'sense') { eTab = a; eN = 25; eOn = -1; hub.render({}); }
    if (a === 'more') { eN += 25; hub.render(); }
    if (a === 'any') { const k = Math.floor(Math.random() * E[eTab].length); eN = Math.max(eN, k + 1); this.show(k); $('.echo.on')?.scrollIntoView({ block: 'center' }); }
  }
};

// =============== posters ===============
const SIZES = { phone: ['Phone wallpaper', 1290, 2796], square: ['Square', 1600, 1600], print: ['Print, 3:4', 2400, 3200] };
let pSize = 'phone', pFit = true, pUrl = '', pName = '';
function wrap(x, t, w) { const out = []; let l = ''; for (const s of t.split(/\s+/)) { if (l && x.measureText(l + ' ' + s).width > w) { out.push(l); l = s; } else l = l ? l + ' ' + s : s; } if (l) out.push(l); return out; }
async function poster() {
  const [, w, h] = SIZES[pSize], st = App.focus?.strand, i = App.sel >= 0 ? App.sel : st ? -1 : App.verseOfDay();
  try { await Promise.all([document.fonts.load('italic 500 60px "Cormorant Garamond"'), document.fonts.load('600 40px Inter')]); } catch (e) {}
  const c = App.snapshot(w, h, { fit: pFit, lift: h > w * 1.2 ? 0.13 : 0.08 }), x = c.getContext('2d'), u = Math.min(w, h * 0.75) / 100, m = u * 9;
  const names = App.focus?.names, nm = k => names?.get(k) || ref(k);
  const text = i >= 0 ? `“${T[i] || ''}”` : `${nm(st[0])} to ${nm(st[st.length - 1])}`;
  const sub = i >= 0 ? `${ref(i)}  ·  BSB` : st.length > 12 ? `${st.length} stops` : st.map(nm).join('  →  ');
  let fs = u * (i >= 0 ? 6.4 : 8.4), lines; do { x.font = `italic 500 ${fs}px "Cormorant Garamond", Georgia, serif`; lines = wrap(x, text, w - m * 2); fs *= 0.94; } while (lines.length * fs * 1.35 > h * 0.26 && fs > u * 2);
  fs /= 0.94; x.font = `600 ${u * 2.5}px Inter, system-ui, sans-serif`; const subs = wrap(x, sub, w - m * 2);
  const bot = pSize === 'phone' ? h * 0.115 : h * 0.055, H = lines.length * fs * 1.25 + subs.length * u * 4 + u * 9, y0 = h - bot - H;
  const g = x.createLinearGradient(0, y0 - h * 0.12, 0, y0 + H * 0.3); g.addColorStop(0, 'rgba(10,7,5,0)'); g.addColorStop(1, 'rgba(10,7,5,.86)'); x.fillStyle = g; x.fillRect(0, y0 - h * 0.12, w, h);
  x.textAlign = 'center'; x.fillStyle = '#f6eedd'; x.font = `italic 500 ${fs}px "Cormorant Garamond", Georgia, serif`;
  let y = y0 + fs; for (const l of lines) { x.fillText(l, w / 2, y); y += fs * 1.25; }
  x.font = `600 ${u * 2.5}px Inter, system-ui, sans-serif`; x.fillStyle = i >= 0 ? bColor(vb[i]) : '#f2994a'; y += u * 0.6; for (const l of subs) { x.fillText(l, w / 2, y); y += u * 4; }
  x.font = `500 ${u * 1.7}px Inter, system-ui, sans-serif`; x.fillStyle = 'rgba(239,232,216,.5)'; x.fillText('bible-sphere.davekort.com', w / 2, h - bot);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); if (pUrl) URL.revokeObjectURL(pUrl);
  pUrl = URL.createObjectURL(blob); pName = `bible-sphere-${i >= 0 ? App.slug(i) : 'thread'}-${pSize}.png`;
  hub.render();
}
hub.views.poster = {
  title: 'Verse posters',
  render: () => `<p class="empty" style="margin:6px 0">Turn what is on the sphere now, a verse or a whole thread, into an image to keep. Open a verse or find a thread first, or start with the verse of the day.</p>
    <div class="wrow">${Object.entries(SIZES).map(([k, s]) => `<button class="chip${k === pSize ? ' on' : ''}" data-size="${k}">${s[0]}</button>`).join('')}</div>
    <div class="wrow"><button class="chip${pFit ? ' on' : ''}" data-act="fit">Whole globe</button><button class="chip${pFit ? '' : ' on'}" data-act="asis">Zoomed as you see it</button></div>
    <button class="chip gold" data-act="make">Make the poster</button>
    ${pUrl ? `<img class="pprev" src="${pUrl}" alt="Your poster"><div class="wrow" style="justify-content:center"><a class="chip gold" href="${pUrl}" download="${esc(pName)}" style="text-decoration:none">Save image</a></div>` : ''}`,
  click(e, a) {
    const z = e.target.closest('[data-size]'); if (z) { pSize = z.dataset.size; poster(); return; }
    if (a === 'fit' || a === 'asis') { pFit = a === 'fit'; poster(); } if (a === 'make') poster();
  }
};

for (const m of [music, time, family, daily, night]) m.init(App, hub);

// =============== the hub ===============
const CARDS = [
  ['daily', '◎', 'Daily Thread', () => hub.views.daily.teaser()], ['thread', '⟡', 'Threads', 'How any two verses connect'],
  ['music', '♪', 'The Bible as music', 'Every verse sounds one note, Genesis to Revelation'], ['time', '◷', 'Time machine', 'Watch the story light up, from Creation on'],
  ['family', '♆', 'Family stars', 'Adam to Jesus, or how any two people are related'], ['echoes', '≈', 'Hidden echoes', 'Verses that sound alike but were never linked'],
  ['gravity', '◉', 'Gravity', 'See which verses hold the web together'], ['poster', '▣', 'Verse posters', 'Wallpapers and prints of your sphere'], ['night', '☾', 'Compline', 'A psalm for the end of the day, as the stars go out']];
App.SIDES.wonders = {
  render(o) {
    const v = hub.views[view];
    if (view === 'home' || !v) return { grp: 'Instruments of the sphere', title: 'Wonders', html: `<div class="wg">${CARDS.map(([k, ic, t, d]) => `<button class="wc" data-view="${k}"><i>${ic}</i><b>${t}</b><span>${typeof d === 'function' ? d() : d}</span></button>`).join('')}</div>` };
    return { grp: 'Wonders', title: v.title, back: () => { view = 'home'; App.renderSide({}); }, html: v.render(o), after: b => v.after && v.after(b) };
  },
  click(e) {
    const c = e.target.closest('[data-view]');
    if (c) { const k = c.dataset.view; if (k === 'thread') { App.openSide('thread'); return; } view = k; hub.views[k].enter?.(); App.renderSide({}); return; }
    const a = e.target.closest('[data-act]')?.dataset.act, vi = e.target.closest('[data-i]');
    if (hub.views[view]?.click?.(e, a)) return;
    if (vi) { App.emit('userSelect'); App.select(+vi.dataset.i); }
  },
  input(e) { hub.views[view]?.input?.(e); }, change(e) { hub.views[view]?.change?.(e); }, submit(e) { hub.views[view]?.submit?.(e); }
};
App.on('hash', h => { if (h === 'daily') { hub.open('daily'); hub.views.daily.enter(); } });
}
