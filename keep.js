// The Home Screen, and the site saved on this device for reading with no signal (sw.js makes and keeps it).

export function initKeep(App, { S, save }) {
  const { esc } = App, can = 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext && window.top === window;
  const onHome = () => !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  let st = can ? 'wait' : 'no', bytes = 0, ask = null;
  const again = () => { if (App.sideName === 'home') App.renderSide({ keepScroll: true }); };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; again(); });
  // the version this page came with, asked for as it opens
  const list = can && !App.solo ? fetch('files.json', { cache: 'no-cache' }).then(r => r.json()).then(j => j?.v ? j : null).catch(saved) : Promise.resolve(null);

  // with no signal, the list that was saved with the newest copy
  async function saved() {
    let best = null; try { for (const n of await caches.keys()) if (n.startsWith('bs-set-' + new URL('./', location.href).href)) { const w = await (await caches.open(n)).match(new URL('_whole', location.href).href), j = await w?.json(); if (j && (!best || j.t > best.t)) best = j; } } catch (e) {}
    return best;
  }

  // ---------- the Hebrew and Greek, only for those who ask ----------
  // Each file is saved under its fingerprint, and only once it matches it. sw.js hands them out.
  const WANT = 'bsb-more', here = new URL('./', location.href).href, STORE = 'bs-more-' + here, slot = sum => here + '_sum/' + sum, mb = n => `${Math.max(1, Math.round(n / 1048576))} MB`;
  const more = { st: 'none', n: 0, of: 0, size: null }, wants = () => { try { return localStorage.getItem(WANT) === '1'; } catch (e) { return false; } };
  const tell = () => { const p = document.querySelector('[data-more]'); if (p) p.innerHTML = moreWords(); };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  let going = null; const bring = () => going ||= fill().catch(() => 'off').then(x => { more.st = x; going = null; again(); });
  async function fill() {
    const j = await list, all = Object.entries(j?.more?.orig || {}); if (!all.length) return 'none';
    const c = await caches.open(STORE), had = new Set((await c.keys()).map(r => r.url)), todo = all.filter(([, sum]) => !had.has(slot(sum)));
    more.of = all.length; more.n = all.length - todo.length; if (!todo.length) { await tidy(c, all); return 'ok'; }
    more.st = 'busy'; again();
    const room = await navigator.storage?.estimate?.().catch(() => null); if (room?.quota && room.quota - room.usage < j.size.orig[0] * todo.length / all.length * 1.1) return 'full';
    let stop = null;
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (todo.length && !stop && wants()) {
        const [f, sum] = todo.shift();
        try {
          const r = await fetch(`${f}?new=${sum}`); if (!r.ok) throw new Error(f); const b = await r.arrayBuffer();
          if (hex(await crypto.subtle.digest('SHA-256', b)).slice(0, 32) !== sum) throw new Error('Not the same: ' + f);
          await c.put(slot(sum), new Response(b, { headers: { 'content-type': 'application/json' } })); more.n++; tell();
        } catch (e) { stop = e?.name === 'QuotaExceededError' ? 'full' : 'off'; }
      }
    }));
    if (!wants()) { await caches.delete(STORE); return 'none'; } if (stop) return stop; await tidy(c, all); return 'ok';
  }
  // files of an older version go, unless a copy that may still be open names them
  async function tidy(c, all) {
    const used = new Set(all.map(([, sum]) => slot(sum)));
    for (const n of await caches.keys()) if (n.startsWith('bs-set-' + here)) { const w = await (await caches.open(n)).match(here + '_whole'); for (const sum of Object.values((await w?.json())?.more?.orig || {})) used.add(slot(sum)); }
    for (const k of await c.keys()) if (!used.has(k.url)) await c.delete(k);
  }
  async function keepMore() { if (going) await going; try { localStorage.setItem(WANT, '1'); } catch (e) {} navigator.storage?.persist?.().catch(() => {}); more.st = 'busy'; again(); await bring(); }
  async function dropMore() { try { localStorage.removeItem(WANT); } catch (e) {} if (going) await going; else { await caches.delete(STORE); more.st = 'none'; } again(); }
  const moreWords = () => ({
    none: `It takes about ${mb(more.size?.[1] || 0)} to download and ${mb(more.size?.[0] || 0)} of room on this device.`,
    busy: `Saving: ${more.of ? Math.floor(more.n / more.of * 100) : 0}%. Leave the site open until it’s done.`,
    ok: `<b>Kept on this device</b>, ${mb(more.size?.[0] || 0)}. Every file was checked when it was saved.`,
    off: `Stopped at ${more.of ? Math.floor(more.n / more.of * 100) : 0}%. What came is kept, and the rest comes the next time you open the site with a signal.`,
    full: 'There isn’t enough free room on this device for it.' })[more.st];
  const moreBox = () => !more.size ? '' : `<div class="sec"><span><b>Hebrew and Greek with no signal</b></span></div>
        <p class="px">For looking at the word behind a word, its meaning, and everywhere it’s used.</p><p class="px" data-more>${moreWords()}</p>
        <div class="plc">${more.st === 'none' ? '<button class="chip gold" data-h="more">Keep it on this device</button>' : more.st === 'ok' ? '<button class="chip" data-h="less">Take it off</button>' : more.st === 'busy' ? '<button class="chip" data-h="less">Stop</button>' : '<button class="chip gold" data-h="more">Try again</button><button class="chip" data-h="less">Take it off</button>'}</div>`;
  async function start() {
    if (!can) return; list.then(j => { if (j?.more?.orig && j.size) { more.size = j.size.orig; again(); } });
    try {
      navigator.serviceWorker.addEventListener('message', async e => {
        if (!e.data || !('kept' in e.data)) return; const k = e.data.kept; st = k ? 'ok' : 'off'; bytes = k?.bytes || bytes; again();
        const j = await list; if (k?.v && k.v === j?.v) e.source?.postMessage({ use: k.v });          // the page may lean on the copy at once, if it is the very same version
        if (k && more.st === 'none' && wants()) bring();
      });
      await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready; st = 'busy'; again(); reg.active.postMessage('keep');
      if (onHome()) navigator.storage?.persist?.().catch(() => {});       // an app on the Home Screen may ask to be left alone when space runs low
    } catch (e) { st = 'off'; again(); }
  }
  const words = () => ({
    ok: `<b>Ready.</b> The whole Bible, the reading page and the sphere are kept on this device${bytes ? `, ${(bytes / 1048576).toFixed(0)} MB` : ''}. They open with no signal, and every file was checked when it was saved.`,
    busy: 'Saving a copy on this device. It carries on while you read.', wait: 'A copy is saved on this device a few seconds after the site opens.',
    off: 'The copy couldn’t be finished just now. It tries again the next time you open the site with a signal.', no: 'This browser can’t keep a copy.' })[st];
  App.SIDES.home = {
    render() {
      const steps = onHome() ? '<p class="px">You’re using it from the Home Screen now.</p>'
        : apple ? '<ol class="steps"><li>In Safari, tap the <b>Share</b> button.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol><p class="px">The Home Screen keeps its own check marks and notes. If you’ve already started here, save a backup first, then bring it back there.</p><div class="plc"><button class="chip" data-h="backup">Backup</button></div>'
        : ask ? '<div class="plc"><button class="chip gold" data-h="add">Add it to this device</button></div>' : '<p class="px">Look in your browser’s menu for “Install” or “Add to Home screen”.</p>';
      return { grp: 'Settings', title: 'Home Screen and no signal', back: () => App.openSide('settings'), html: `
        <div class="sec"><span><b>With no signal</b></span></div><p class="px" data-kept="${st}">${words()}</p>
        <p class="px">Listening and maps still need a signal. A podcast app can save chapters to play without one: look under Listening.</p>
        ${moreBox()}
        <div class="sec"><span><b>On your Home Screen</b></span></div>${steps}` };
    },
    click(e) {
      const h = e.target.closest('[data-h]')?.dataset.h;
      if (h === 'backup') App.backup.open();
      if (h === 'more') keepMore(); if (h === 'less') dropMore();
      if (h === 'add' && ask) { ask.prompt(); ask.userChoice.finally(() => { ask = null; again(); }); }
    }
  };
  return { start, offer: apple && !onHome(), open: () => App.openSide('home') };
}
