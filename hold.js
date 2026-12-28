// On trial since December 24, 2026: press and hold a verse on the sphere to see it, let go and it is gone.
// All of it is in this file and the one line in app.js that starts it. Undo that one change and it is gone.
const HOLD_MS = 450;   // longer than a tap, and just before a phone would start selecting text
const STILL = { mouse: 5, touch: 10 };   // how far it may shift before that: a fingertip rolls a few pixels as it settles, and a phone's own long press allows 10
const SLIP = 16;       // how far a resting finger may drift, in pixels

const CSS = `
#stage,#stage canvas,#labels{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
body.peeking,body.peeking *{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important}
body.peeking #tip,body.peeking #hint{opacity:0!important}
#peek{position:fixed;left:0;top:0;z-index:9;box-sizing:border-box;width:max-content;max-width:min(420px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:hidden;padding:14px 17px 16px;border-radius:16px;pointer-events:none;visibility:hidden;opacity:0;transition:opacity .14s;background:var(--pop,rgba(26,19,13,.96));border:1px solid var(--line);box-shadow:0 14px 44px rgba(0,0,0,.55)}
#peek.on{visibility:visible;opacity:1}
#peek b{display:block;margin-bottom:5px;font-size:14px;font-weight:600}
#peek span{display:block;font-family:var(--serif);font-size:21px;line-height:1.4;color:var(--soft,#f3ecda)}
#peek.long span{font-size:17px}
@media (prefers-reduced-motion:reduce){#peek{transition:none}}`;

export function init(App, { cv, pick, busy, noTap }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const el = document.createElement('div'); el.id = 'peek'; el.setAttribute('aria-hidden', 'true'); document.body.append(el);
  const name = document.createElement('b'), text = document.createElement('span'); el.append(name, text);
  const down = new Set(); let timer = 0, at = null, held = false;

  function show() {
    timer = 0; if (!at || down.size !== 1) return;
    if (busy()) { timer = setTimeout(show, 120); return; }            // the sphere is still travelling: wait for it
    const i = pick(at.x, at.y, at.type !== 'mouse'); if (i < 0) return;
    const words = App.T[i] || 'Verse omitted in the BSB.';            // the site's own Berean text, whole
    name.textContent = App.ref(i); name.style.color = App.bColor(App.vb[i]); text.textContent = words;
    el.classList.toggle('long', words.length > 260);
    // above the finger, where the hand does not cover it; or below it near the top edge
    const w = el.offsetWidth, h = el.offsetHeight, gap = at.type === 'mouse' ? 18 : 44, top = at.y - gap - h;
    const x = Math.max(12, Math.min(innerWidth - w - 12, at.x - w / 2)), y = top >= 12 ? top : Math.max(12, Math.min(innerHeight - h - 12, at.y + gap));
    el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    held = true; App.emit('held', i); noTap(); el.classList.add('on'); document.body.classList.add('peeking');
  }
  function hide() { clearTimeout(timer); timer = 0; at = null; if (!held) return; held = false; el.classList.remove('on'); document.body.classList.remove('peeking'); }

  // these run before the sphere's own handlers, on the way down to the canvas
  document.addEventListener('pointerdown', e => {
    hide(); if (e.target !== cv) return; down.add(e.pointerId);
    if (down.size === 1 && (e.pointerType !== 'mouse' || e.button === 0)) { at = { x: e.clientX, y: e.clientY, type: e.pointerType }; timer = setTimeout(show, HOLD_MS); }
  }, true);
  document.addEventListener('pointermove', e => {
    if (!at || !down.has(e.pointerId)) return;
    const far = Math.hypot(e.clientX - at.x, e.clientY - at.y);
    if (held) { if (far > SLIP) hide(); else e.stopPropagation(); }     // a small drift keeps the sphere still
    else if (far > (STILL[at.type] || STILL.touch)) hide();                                           // turning, so this is no hold
  }, true);
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, e => { if (down.delete(e.pointerId)) hide(); }, true);
  addEventListener('blur', () => { down.clear(); hide(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { down.clear(); hide(); } });
  // no text selection and no menu from a long press on the sphere; a mouse's right click is left alone
  document.addEventListener('selectstart', e => { if (at) e.preventDefault(); }, true);
  cv.addEventListener('contextmenu', e => { if (at) e.preventDefault(); });
}
