// A short welcome for someone who has never been here: three plain sentences, one at a time, once the globe has settled. Skip puts
// all of it away. It is shown once on a device, and Settings can bring it back. Someone who followed a link sees their verse first.
const SEEN = 'bsb-welcome';
// asked before anything is saved: no trace of an earlier visit, and a browser that can remember this one
export function isNew() {
  try {
    const was = localStorage.getItem(SEEN), used = Object.keys(localStorage).some(k => k.startsWith('bsb-') && k !== SEEN);
    if (used || was === '1' || (was === null && navigator.serviceWorker?.controller)) return false;
    localStorage.setItem(SEEN, '0'); return localStorage.getItem(SEEN) === '0';      // 0: here, but not shown yet, for someone who left at once
  } catch (e) { return false; }
}
export function initWelcome(App, fresh) {
  const body = document.body, $ = s => document.querySelector(s), no = { waiting: () => false, show() {}, can: false };
  if (App.no3d || App.solo) return no;
  const press = matchMedia('(pointer: coarse)').matches ? 'tap' : 'click';
  const STEPS = [[`Every dot is a verse, and a ${press} opens it.`], ['Read takes you to any book, chapter and verse.', '#toRead'], ['Listen reads the Bible aloud, and keeps going until you stop it.', '#bListen']];
  const el = document.createElement('section'); el.id = 'welcome'; el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'wlT'); el.setAttribute('aria-describedby', 'wlS');
  el.innerHTML = `<h2 id="wlT">Welcome to Bible Sphere</h2><p id="wlS" aria-live="polite"></p><div class="wb"><button class="chip" data-w="skip">Skip</button><span class="wd" role="img"><i></i><i></i><i></i></span><button class="chip gold" data-w="next"></button></div>`;
  body.append(el);
  let at = -1, due = fresh, calm = 0, timer = 0; const after = [];
  const seen = () => { due = false; clearInterval(timer); try { localStorage.setItem(SEEN, '1'); } catch (e) {} };
  const light = q => { document.querySelectorAll('.wlit').forEach(e => e.classList.remove('wlit')); if (q) $(q)?.classList.add('wlit'); };
  function step(k) {
    at = k; $('#wlS').textContent = STEPS[k][0]; light(STEPS[k][1]);
    el.querySelector('[data-w=next]').textContent = k < STEPS.length - 1 ? 'Next' : 'Start'; el.querySelector('[data-w=skip]').style.visibility = k < STEPS.length - 1 ? '' : 'hidden';
    const d = el.querySelector('.wd'); d.setAttribute('aria-label', `${k + 1} of ${STEPS.length}`); [...d.children].forEach((i, n) => i.classList.toggle('on', n === k));
  }
  function show() { if (at >= 0) return; seen(); el.hidden = false; body.classList.add('welcome'); step(0); App.wake?.(); el.focus({ preventScroll: true }); }
  function end() { if (at < 0) return; at = -1; light(); const had = el.contains(document.activeElement); el.hidden = true; body.classList.remove('welcome'); if (had) document.activeElement?.blur?.(); App.wake?.(); for (const f of after.splice(0)) f(); }
  el.addEventListener('click', e => { const w = e.target.closest('[data-w]')?.dataset.w; if (w === 'skip' || (w && at === STEPS.length - 1)) end(); else if (w) step(at + 1); });
  addEventListener('keydown', e => { if (at >= 0 && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(); } }, true);
  // whoever starts using the site has what they need: it steps aside
  const using = () => body.classList.contains('reading') || body.classList.contains('card') || body.classList.contains('side') || body.classList.contains('riding') || body.classList.contains('intro') || !$('#picker').hidden;
  new window.MutationObserver(() => { if (at >= 0 && using()) end(); }).observe(body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('click', e => { if (at >= 0 && e.target.closest('#top,#dock')) end(); }, true);
  for (const ev of ['userSelect', 'hearing', 'journey']) App.on(ev, () => end());
  // the first quiet moment with the whole globe in sight; but someone who found the page or the reader alone needs no telling
  if (due) timer = setInterval(() => {
    if (body.classList.contains('reading') || App.speaking) { seen(); after.length = 0; return; }
    const quiet = App.ready && !using() && App.sel < 0 && !document.hidden && App.motion().reveal >= 2 && !$('#results').classList.contains('on');
    calm = quiet ? calm + 1 : 0; if (calm >= 4) show();
  }, 250);
  return { can: true, show: () => { at = -1; show(); }, waiting: () => due || at >= 0, then: f => after.push(f) };
}
