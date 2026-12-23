// Compline: the instruments fade, a psalm is read, and the stars go out one by one.
export function init(App, hub) {
const { N, T, vb, CH, bookCh, BOOKS, ref, esc } = App;
const PS = [4, 16, 23, 91, 121, 131, 134];
let night = null, psalm = PS[new Date().getDate() % PS.length], voice = true, lock = null;
const css = document.createElement('style');
css.textContent = `
#night{position:fixed;inset:0;z-index:15;display:none;align-items:flex-end;justify-content:center;padding:24px 24px calc(13vh + var(--sab));text-align:center;cursor:pointer}
body.compline #night{display:flex}
body.compline :is(#top,#dock,#side,#reader,#labels,#caption,#hint,#tip,#wmode,#player){opacity:0!important;pointer-events:none!important;transition:opacity 2.5s}
#night .t{font:italic 500 clamp(24px,3.4vw,38px)/1.4 var(--serif);max-width:24em;margin:0 auto;color:#efe3cb;text-wrap:balance;transition:opacity 1.4s;text-shadow:0 0 30px #000,0 0 12px #000}
#night .r{font:500 13px var(--sans);color:var(--mute);margin-bottom:12px;transition:opacity 1.4s}
#night .x{position:absolute;top:calc(16px + var(--sat));right:18px;font-size:13.5px;color:var(--faint);padding:12px}
#night.quiet .t,#night.quiet .r{opacity:0}
@media (prefers-reduced-motion:reduce){#night .t,#night .r,body.compline :is(#top,#dock,#side){transition:none}}`;
document.head.appendChild(css);
const el = document.createElement('div'); el.id = 'night'; el.innerHTML = '<div><div class="r"></div><div class="t" aria-live="polite"></div></div><button class="x">End compline</button>'; document.body.appendChild(el);
const t = el.querySelector('.t'), r = el.querySelector('.r'), order = Float32Array.from({ length: N }, () => Math.random());
const wait = ms => new Promise(f => setTimeout(f, ms));
const synth = window.speechSynthesis;
// speak the line if the device can; never move on before there has been time to read it
async function say(text) {
  const least = wait(1800 + text.length * 62); if (!voice || !synth) return least;
  const done = new Promise(res => { const u = new SpeechSynthesisUtterance(text), vs = synth.getVoices(), pref = App.extra.S.prefs.bvoice; u.voice = vs.find(v => v.voiceURI === pref || v.name === pref) || vs.find(v => /^en/i.test(v.lang)) || null; u.rate = 0.82; u.pitch = 0.95; u.volume = 0.8; u.onend = u.onerror = res; synth.speak(u); });
  await Promise.all([least, Promise.race([done, wait(8000 + text.length * 160)])]); return wait(900);
}
async function begin() {
  const me = night = { p: 0, to: 0, keep: new Set() }, C = CH[bookCh[BOOKS.indexOf('Psalms')][psalm - 1]], vs = [];
  for (let i = C.s; i < C.s + C.n; i++) if (T[i]) vs.push(i);
  App.emit('stopListen'); App.stopJourney(); hub.stop(); App.closeSide(); App.clearFocus(); App.clearSel(); document.querySelector('#rClose').click();
  vs.forEach(i => me.keep.add(i)); App.fx.a.fill(0.8); App.fx.touch(); App.fx.on = true; document.body.classList.add('compline'); el.classList.add('quiet');
  App.flyVerse(vs[vs.length >> 1], 2.5, 7000); try { lock = await navigator.wakeLock?.request('screen'); } catch (e) {}
  await wait(3500);
  const last = App.parseRef('Psalm 4:8').i, lines = psalm === 4 ? vs : [...vs, last];
  for (let k = 0; k < lines.length; k++) {
    if (night !== me) return; const i = lines[k]; me.at = i; me.keep.add(i); me.to = (k + 1) / lines.length;
    r.textContent = ref(i); t.textContent = T[i]; el.classList.remove('quiet'); await say(T[i]); if (night !== me) return; el.classList.add('quiet'); await wait(1500);
  }
  if (night !== me) return; me.at = -1; r.textContent = ''; t.textContent = 'Good night.'; el.classList.remove('quiet'); await wait(6000); if (night === me) { el.classList.add('quiet'); lock?.release?.(); lock = null; }
}
function end() { if (!night) return; night = null; synth?.cancel(); lock?.release?.(); lock = null; document.body.classList.remove('compline'); App.fx.on = false; }
let acc = 0;
App.on('frame', dt => {
  if (!night) return; night.p += (night.to - night.p) * Math.min(1, dt * 0.12); acc += dt; if (acc < 0.05) return; acc = 0;
  const a = App.fx.a, q = night.p * 1.08; for (let i = 0; i < N; i++) a[i] = Math.max(0, Math.min(0.8, (order[i] - q) * 14 + 0.4)); for (const i of night.keep) a[i] = i === night.at ? 3.2 : 1.1; App.fx.touch();
});
el.addEventListener('click', end);
hub.views.night = {
  title: 'Compline', end,
  render: () => `<p class="empty" style="margin:6px 0">Everything else fades. A psalm is read slowly while the stars go out, until only its own remain. Tap anywhere to end.</p>
    <div class="sec"><span><b>Tonight’s psalm</b></span></div><div class="wrow">${PS.map(n => `<button class="chip${n === psalm ? ' on' : ''}" data-ps="${n}">Psalm ${n}</button>`).join('')}</div>
    <div class="opt"><span>Read aloud<small>With your device’s own voice</small></span><button class="sw" role="switch" aria-checked="${voice}" aria-label="Read aloud" data-act="voice"></button></div>
    <button class="chip gold" data-act="begin" style="margin-top:14px">Begin</button>`,
  click(e, a) { const p = e.target.closest('[data-ps]'); if (p) { psalm = +p.dataset.ps; hub.render(); } if (a === 'voice') { voice = !voice; hub.render(); } if (a === 'begin') begin(); }
};
}
