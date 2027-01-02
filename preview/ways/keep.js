// The Home Screen, the site saved on this device for reading with no signal (sw.js makes and keeps it), and the copy for a computer (download.js).

export function initKeep(App, { S, save }) {
  const { esc } = App, F = window.BS_FILE, can = !F && 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext && window.top === window;
  const onHome = () => !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  const computer = !apple && !matchMedia('(pointer: coarse)').matches, name = F ? 'This copy and recordings' : computer ? 'Use it with no internet' : 'Home Screen and no signal';
  let st = can ? 'wait' : 'no', bytes = 0, ask = null;
  const again = () => { if (App.sideName === 'home') App.renderSide({ keepScroll: true }); };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; again(); });
  // the version this page came with, asked for as it opens
  const list = can && !App.solo ? fetch('files.json', { cache: 'no-cache' }).then(r => r.json()).then(j => j?.v ? j : null).catch(saved) : Promise.resolve(null);

  // the lists of the copies kept here. With no signal, the newest one's is used
  async function copies() { const at = new URL('./', location.href).href, all = []; for (const n of await caches.keys()) if (n.startsWith('bs-set-' + at)) { const j = await (await (await caches.open(n)).match(at + '_whole'))?.json(); if (j) all.push(j); } return all; }
  async function saved() { try { return (await copies()).sort((a, b) => b.t - a.t)[0] || null; } catch (e) { return null; } }

  // ---------- the Hebrew and Greek, only for those who ask ----------
  // Each file is saved under its fingerprint, and only once it matches it. sw.js hands them out.
  const WANT = 'bsb-more', here = F ? '' : new URL('./', location.href).href, STORE = 'bs-more-' + here, slot = sum => here + '_sum/' + sum, mb = n => `${Math.max(1, Math.round(n / 1048576))} MB`;
  const more = { st: 'none', n: 0, of: 0, size: null }, wants = () => { try { return localStorage.getItem(WANT) === '1'; } catch (e) { return false; } };
  const tell = () => { const p = document.querySelector('[data-more]'); if (p) p.innerHTML = moreWords(); };
  const noRoom = e => /Quota|NO_DEVICE_SPACE/i.test(`${e?.name} ${e?.message}`);      // Firefox has a name of its own for a full disk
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
        } catch (e) { stop = noRoom(e) ? 'full' : 'off'; }
      }
    }));
    if (!wants()) { await caches.delete(STORE); return 'none'; } if (stop) return stop; await tidy(c, all); return 'ok';
  }
  // files of an older version go, unless a copy that may still be open names them
  async function tidy(c, all) {
    const used = new Set(all.map(([, sum]) => slot(sum)));
    for (const w of await copies()) for (const sum of Object.values(w.more?.orig || {})) used.add(slot(sum));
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
  // ---------- recordings, a reader at a time ----------
  // recordings/list.json names every chapter with its fingerprint. With no list there is no storage behind the site, and nothing of this shows.
  // A reader's verse times (voices/<reader>) are saved along, under their fingerprints, and sw.js hands them out. Without them a saved
  // chapter could only play from its top.
  const SND = 'bs-sound-' + here, PICK = 'bsb-sound', snd = { list: undefined, st: '', times: [] }; let kept = new Map();
  const picks = () => { try { return JSON.parse(localStorage.getItem(PICK)) || {}; } catch (e) { return {}; } }, setPick = (k, w) => { const p = picks(); if (w) p[k] = w; else delete p[k]; try { localStorage.setItem(PICK, JSON.stringify(p)); } catch (e) {} };
  const NT = n => +n.slice(4, 6) > 39, wanted = k => Object.entries(snd.list?.readers[k]?.files || {}).filter(([n]) => picks()[k] === 'all' || (picks()[k] === 'nt' && NT(n))), url = (k, n, sum) => `recordings/${k}/${n}?s=${sum}`;
  if (can) globalThis.BS_KEPT = { sound: (k, n) => kept.get(k + '/' + n) || null };
  // what is here, by name. It is read as the site opens, so that a saved chapter plays from the very first tap, and it is swapped in whole.
  async function seen() { const m = new Map(); if (await caches.has(SND)) for (const r of await (await caches.open(SND)).keys()) { const u = r.url.slice(here.length); m.set(u.startsWith('recordings/') ? u.slice(11).split('?')[0] : u, u); } kept = m; }
  if (can) seen().catch(() => {});
  const soundList = () => snd.asked ||= fetch('recordings/list.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null).then(async j => {
    const was = await caches.has(SND) && await (await (await caches.open(SND)).match(here + '_list'))?.json(); if (!j?.readers) j = was;
    for (const x of Object.keys(picks())) if (j && !j.readers[x] && was?.readers?.[x]) j.readers[x] = was.readers[x];          // a reader who drops out of the list is never taken off a device by it
    snd.list = j?.readers ? j : null; if (!snd.list) snd.asked = null; });
  let run = null, turn = 0; const sounds = () => { turn++; return run ||= (async () => { let t; do { t = turn; await soundFill().catch(() => { snd.st = 'off'; }); } while (t !== turn); run = null; again(); })(); };
  async function soundFill() {
    await soundList(); if (!snd.list) { snd.st = Object.keys(picks()).length ? 'off' : ''; return; }
    const c = await caches.open(SND), t = turn, j = await list, mine = m => Object.entries(m?.more?.times || {}).filter(([f]) => picks()[f.split('/')[1]]); snd.times = mine(j);
    const all = Object.keys(picks()).flatMap(k => wanted(k).map(([n, [sum, size]]) => ({ k, n, sum, size, u: url(k, n, sum) }))), use = new Set([here + '_list', ...all.map(x => here + x.u), ...[j, ...await copies()].flatMap(mine).map(([, sum]) => slot(sum))]);
    for (const r of await c.keys()) if (!use.has(r.url) && (j || !r.url.startsWith(slot('')))) await c.delete(r); await seen(); if (!all.length) { await caches.delete(SND); snd.st = ''; return; }
    await c.put(here + '_list', new Response(JSON.stringify(snd.list)));
    const todo = [...new Map(snd.times.map(([f, sum]) => ['_sum/' + sum, { n: '_sum/' + sum, sum, size: 0, u: '_sum/' + sum, from: `${f}?new=${sum}`, type: 'application/json' }])).values(), ...all.map(x => ({ ...x, n: x.k + '/' + x.n, from: x.u + '&new=1', type: 'audio/mpeg' }))].filter(x => kept.get(x.n) !== x.u); if (!todo.length) { snd.st = ''; return; }
    snd.st = 'busy'; again(); navigator.storage?.persist?.().catch(() => {}); const lock = await navigator.wakeLock?.request('screen').catch(() => null);
    const room = await navigator.storage?.estimate?.().catch(() => null); let stop = room?.quota && room.quota - room.usage < todo.reduce((a, x) => a + x.size, 0) * 1.05 ? 'full' : null;
    await Promise.all(Array.from({ length: 3 }, async () => {
      while (todo.length && !stop && t === turn) {
        const x = todo.shift(); try {
          const r = await fetch(x.from); if (!r.ok) throw new Error(x.n); const b = await r.arrayBuffer(); if (hex(await crypto.subtle.digest('SHA-256', b)).slice(0, 32) !== x.sum) throw new Error('Not the same: ' + x.n);
          await c.put(here + x.u, new Response(b, { headers: { 'content-type': x.type } })); kept.set(x.n, x.u); const e = x.k && document.querySelector(`[data-snd="${x.k}"]`); if (e) e.textContent = soundWords(x.k);
        } catch (e) { stop = noRoom(e) ? 'full' : 'off'; }
      }
    })); lock?.release?.().catch(() => {}); snd.st = stop || '';
  }
  const soundWords = k => {
    const w = picks()[k], what = w === 'all' ? 'The whole Bible' : 'The New Testament', all = wanted(k), n = all.filter(([x, [sum]]) => kept.get(k + '/' + x) === url(k, x, sum)).length, size = mb(all.reduce((a, [, x]) => a + x[1], 0));
    if (!w) return 'Not on this device'; if (all.length && n === all.length) return `${what} is on this device, ${size}${snd.times.some(([f, sum]) => f.startsWith(`voices/${k}/`) && !kept.has('_sum/' + sum)) ? '. Where each verse starts comes the next time you open the site with a signal' : ''}`; if (!all.length) return `${what}, picked to be saved`; const p = `${Math.floor(n / all.length * 100)}% of ${size}`;
    return { busy: `Saving: ${p}`, full: `Stopped at ${p}. This device has no more room`, off: `Stopped at ${p}. The rest comes the next time you open the site with a signal` }[snd.st] || `${p} is on this device`;
  };
  const noSig = () => navigator.onLine === false, ask4 = () => { if (can && snd.list === undefined) soundList().then(() => { if (!snd.list) return; again(); if (App.sideName === 'listen') App.renderSide({ keepScroll: true }); }); };
  if (can) addEventListener('online', () => { if (!snd.list) { snd.list = undefined; again(); } if (snd.st === 'off') sounds(); });      // the signal is back: what couldn't be asked or brought before
  // for the player's note and the Listening panel: how much of a reader is here, and the same in words, reader by reader
  const has = k => { const w = picks()[k] || '', of = wanted(k).length || (w === 'all' ? 1189 : 260); return { w, whole: !!w && [...kept.keys()].filter(n => n.startsWith(k + '/')).length >= of }; };
  const sayAll = () => { ask4(); if (!can || (!snd.list && !noSig())) return ''; const a = Object.keys(picks()).filter(k => App.voices.READERS[k]);
    return a.length ? a.map(k => `${App.voices.READERS[k].n}: ${snd.list ? soundWords(k) : 'picked to be saved'}.`).join('<br>') : 'No recordings are saved on this device yet, so listening needs a signal. Save a reader here once, and it plays in airplane mode too.'; };
  const soundBox = () => { if (!can) return ''; ask4(); return !snd.list ? (noSig() ? '<div class="sec" data-at="sound"><span><b>Listening with no signal</b></span></div><p class="px">Saving a reader’s recordings takes a signal. Open this again when you have one.</p>' : '') : `<div class="sec" data-at="sound"><span><b>Listening with no signal</b></span></div>
        <p class="px">Pick a reader. While it’s saving, leave the site open${computer ? '' : ', with the phone on its charger and on Wi-Fi'}.</p>${apple && !onHome() ? '<p class="px">Put Bible Sphere on your Home Screen first, and save the recordings from there. An iPhone may clear what a website has saved when you haven’t opened it for a week.</p>' : ''}
        ${Object.entries(snd.list.readers).map(([k, r]) => { const w = picks()[k]; return `<div class="opt"><span>${esc(r.n)}<small data-snd="${k}" role="status">${soundWords(k)}</small></span></div><div class="plc">${w ? '' : `<button class="chip gold" data-h="snd" data-k="${k}" data-w="nt">New Testament, ${mb(r.nt)}</button>`}${w === 'all' ? '' : `<button class="chip" data-h="snd" data-k="${k}" data-w="all">Whole Bible, ${mb(r.all)}</button>`}${w ? `${/off|full/.test(snd.st) ? `<button class="chip gold" data-h="snd" data-k="${k}" data-w="${w}">Try again</button>` : ''}<button class="chip" data-h="snd" data-k="${k}" data-w="">Take it off</button>` : ''}</div>`; }).join('')}`; };
  async function start() {
    if (!can) return; if (Object.keys(picks()).length) seen().then(() => list).then(sounds).catch(() => {}); list.then(j => { if (j?.bytes) bytes ||= j.bytes; if (j?.more?.orig && j.size) { more.size = j.size.orig; again(); } });
    try {
      navigator.serviceWorker.addEventListener('message', async e => {
        if (!e.data || !('kept' in e.data)) return; const k = e.data.kept; st = k ? 'ok' : e.data.full ? 'full' : 'off'; bytes = k?.bytes || bytes; again();
        const j = await list; if (k?.v && k.v === j?.v) e.source?.postMessage({ use: k.v });          // the page may lean on the copy at once, if it is the very same version
        if (more.st === 'none' && wants()) bring();
      });
      await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready; st = 'busy'; again(); reg.active.postMessage('keep');
      if (onHome()) navigator.storage?.persist?.().catch(() => {});       // an app on the Home Screen may ask to be left alone when space runs low
    } catch (e) { st = 'off'; again(); }
  }
  // ---------- a copy for this computer ----------
  let dl = { st: '', all: true }; const DAY = () => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  async function make() {
    if (dl.st === 'busy') return; dl = { ...dl, st: 'busy', n: 0 }; again();
    try {
      const j = await list, D = await import('./download.js'); if (!D.canMake()) { dl.st = 'old'; again(); return; } if (!j?.more) throw new Error('no list');
      const sums = Object.assign({}, j.files, ...Object.values(j.more)), got = new Map();
      const sum = async b => hex(await crypto.subtle.digest('SHA-256', b)).slice(0, 32);
      const get = f => { if (!got.has(f)) got.set(f, (async () => { for (const u of [f, `${f}?new=${sums[f]}`]) { const r = await fetch(u).catch(() => null); if (!r?.ok) continue; const b = await r.arrayBuffer(); if (await sum(b) === sums[f]) return new Uint8Array(b); } throw new Error('Not the same: ' + f); })()); return got.get(f); };
      // a few files are fetched ahead of the one being packed
      const todo = [...Object.keys(j.files), ...Object.keys(j.more.times), ...(dl.all ? Object.keys(j.more.orig) : [])]; let bad = null; const ahead = Promise.all(Array.from({ length: 6 }, async () => { while (todo.length && !bad) await get(todo.shift()).catch(e => { bad = e; }); }));
      const { zip } = await D.makeZip({ list: j, get, home: new URL('./', location.href).href, words: dl.all, day: DAY(), step: n => { dl.n = n; const e = document.querySelector('[data-dl]'); if (e) e.textContent = dlWords(); } }); await ahead;
      const a = document.createElement('a'), u = URL.createObjectURL(zip); a.href = u; a.download = 'Bible Sphere.zip'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 300000); dl.st = 'ok';
    } catch (e) { console.error('copy', e); dl.st = 'off'; }
    again();
  }
  const dlWords = () => ({ busy: `Putting it together: ${Math.floor((dl.n || 0) * 100)}%`, ok: '“Bible Sphere.zip” is in your downloads. Unzip it, open the folder, and double-click “Bible Sphere”.', off: navigator.onLine === false ? 'It takes a signal to put it together. Try again when you have one.' : 'It couldn’t be put together just now. Reload the site and try again.', old: 'This browser is too old to make it. Update it, or use another one.' })[dl.st] || '';
  const dlBox = () => { const z = more.size && sizes, big = z && mb((z.files[1] + z.times[1]) * 1.05 + z.orig[1] * 1.01), small = z && mb((z.files[1] + z.times[1]) * 1.05); return !can || !computer || !z ? '' : `<div class="sec"><span><b>A copy to keep on a computer</b></span></div>
        <p class="px">All of Bible Sphere in one download. Unzip it, double-click it, and it opens in your browser with no internet at all, on Linux, Mac and Windows. It fits on a USB stick, and you’re free to share it.</p>
        <div class="opt"><span>With the Hebrew and Greek<small>${big}, or ${small} without</small></span><button class="sw" role="switch" aria-checked="${dl.all}" data-h="words" aria-label="With the Hebrew and Greek"></button></div>
        <div class="plc"><button class="chip gold" data-h="copy"${dl.st === 'busy' ? ' disabled' : ''}>Download the copy</button></div><p class="px" data-dl role="status">${dlWords()}</p>`; };
  let sizes = null; list.then(j => { sizes = j?.size || null; });

  // ---------- inside that copy ----------
  const RD = { souer: 'Bob Souer', hays: 'Barry Hays', gilbert: 'Jordan Gilbert' }; 
  const hasOf = k => { const d = F.found[k] || {}; return d.ot && d.nt ? 'The whole Bible is here' : d.nt ? 'The New Testament is here' : d.ot ? 'The Old Testament is here' : k === 'gilbert' ? 'Plays over the internet. The publisher has no single download of his' : 'Not here. Plays over the internet'; };
  const copyBox = () => `<div class="sec"><span><b>This copy</b></span></div><p class="px">Everything on these pages is inside this one file and works with no internet: the Bible, the sphere${F.words ? ', plans, and the Hebrew and Greek' : ' and plans'}. Made ${esc(F.day)}.</p>
        <p class="px">Your notes and check marks belong to this copy, in this browser. Backup brings them over from the website, or takes them with you.</p><div class="plc"><button class="chip" data-h="backup">Backup</button></div>
        <div class="sec"><span><b>Recordings on this computer</b></span></div>${Object.keys(RD).map(k => `<div class="opt"><span>${RD[k]}<small>${hasOf(k)}</small></span></div>`).join('')}
        <p class="px">To listen with no internet, download the readers you want, and unzip them into the Recordings folder beside this copy. These are the Berean Bible’s own files, free from its publisher.</p>
        <div class="plc">${F.zips.map(([a, b, c]) => `<a class="chip" href="${c}" target="_blank" rel="noopener">${a}: ${b}</a>`).join('')}<button class="chip gold" data-h="look">Look again</button></div>`;

  const words = () => ({
    ok: `<b>Ready.</b> The whole Bible, the reading page and the sphere are kept on this device${bytes ? `, ${(bytes / 1048576).toFixed(0)} MB` : ''}. They open with no signal, and every file was checked when it was saved.`,
    busy: 'Saving a copy on this device. It carries on while you read.', wait: 'A copy is saved on this device a few seconds after the site opens.',
    full: 'There isn’t enough free room on this device for the copy. Make some room, and it tries again the next time you open the site.',
    off: 'The copy couldn’t be finished just now. It tries again the next time you open the site with a signal.', no: 'This browser can’t keep a copy.' })[st];
  App.SIDES.home = {
    render() {
      if (F) return { grp: 'Settings', title: name, back: () => App.openSide('settings'), html: copyBox() };
      const steps = onHome() ? '<p class="px">You’re using it from the Home Screen now.</p>'
        : apple ? '<ol class="steps"><li>In Safari, tap the <b>Share</b> button.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol><p class="px">The Home Screen keeps its own check marks and notes. If you’ve already started here, save a backup first, then bring it back there.</p><div class="plc"><button class="chip" data-h="backup">Backup</button></div>'
        : ask ? '<div class="plc"><button class="chip gold" data-h="add">Add it to this device</button></div>' : '<p class="px">Look in your browser’s menu for “Install” or “Add to Home screen”.</p>';
      return { grp: 'Settings', title: name, back: () => App.openSide('settings'), html: `
        <div class="sec"><span><b>With no signal</b></span></div><p class="px" data-kept="${st}">${words()}</p>
        <p class="px">${snd.list ? 'Maps still need a signal, and so does listening, unless you save a reader below.' : 'Listening and maps still need a signal. A podcast app can save chapters to play without one: look under Listening.'}</p>
        ${moreBox()}
        ${soundBox()}
        ${dlBox()}
        <div class="sec"><span><b>${computer ? 'As an app of its own' : 'On your Home Screen'}</b></span></div>${steps}` };
    },
    click(e) {
      const d = e.target.closest('[data-h]')?.dataset, h = d?.h;
      if (h === 'snd') { setPick(d.k, d.w); snd.st = 'busy'; again(); sounds(); }
      if (h === 'backup') App.backup.open();
      if (h === 'copy') make(); if (h === 'words') { dl.all = !dl.all; again(); } if (h === 'look') F.look().then(again);
      if (h === 'more') keepMore(); if (h === 'less') dropMore();
      if (h === 'add' && ask) { ask.prompt(); ask.userChoice.finally(() => { ask = null; again(); }); }
    }
  };
  const openSound = () => { App.openSide('home'); let n = 0; const go = () => { const e = document.querySelector('[data-at=sound]'); if (e) e.scrollIntoView({ block: 'start' }); else if (n++ < 20) setTimeout(go, 150); }; go(); };      // the choices may still be on their way
  return { start, name, offer: apple && !onHome(), open: () => App.openSide('home'), openSound, has, sayAll };
}
