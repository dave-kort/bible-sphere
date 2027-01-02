// Vibration: a light buzz under the finger when a press on the sphere does something, on phones that let a website do it.
// All of it is here, apart from the switch in Settings and the lines elsewhere that say what was pressed: 'tapVerse', 'land',
// 'held' and 'spreadStop'. Turning the globe, zooming, reading, listening and tours never buzz, so hours of use stay quiet.
// What is asked for is the browser's own navigator.vibrate, looked for afresh each time and never the make of the phone. Safari
// has no such thing yet (December 2026). Once it does, this starts to work there with nothing to change.
// A website sets only how long a buzz is, not how hard: on a phone's small motor longer feels firmer.
const MS = { tick: 12, verse: 18, book: 30 };                 // tick: a held verse shows, or the slider reaches a stop. book: the verse is in another book
const GAP = 90;                                               // never two buzzes closer than this, in milliseconds
const SAME = 600;                                             // an arrival this soon after the press belongs to that press

export const can = () => typeof navigator.vibrate === 'function';
// what the switch says about itself on this device
export const says = () => can() ? 'A light buzz when you tap a verse, firmer in a new book. Only on phones that can vibrate'
  : /iPhone/.test(navigator.userAgent) ? 'Apple doesn’t let websites vibrate an iPhone yet. This is ready for the day it does'
    : 'For phones that let a website vibrate them. This browser doesn’t';

export function initFeel(App, on) {
  let last = -1e9, press = -1e9, tour = false, trip = null;
  function play(kind) {
    const now = performance.now(); if (!on() || !can() || document.hidden || now - last < GAP) return;
    last = now; try { navigator.vibrate(MS[kind]); } catch (e) {}
  }
  const kind = (from, to) => from >= 0 && App.vb[from] !== App.vb[to] ? 'book' : 'verse';
  App.on('journey', v => { tour = v; });
  // a verse pressed on the sphere, or a link to one: felt at once, before anything is drawn. A link's own arrival comes later
  App.on('tapVerse', ({ i, link }) => { press = performance.now(); play(link ? 'verse' : kind(App.sel, i)); });
  App.on('ride', r => { trip = { ...r, tour }; });
  App.on('land', i => { const r = trip; trip = null; if (r ? r.tour : tour || performance.now() - press < SAME) return; play(kind(r ? r.from : -1, i)); });
  App.on('held', () => play('tick'));
  App.on('spreadStop', () => play('tick'));
  return { play };
}
